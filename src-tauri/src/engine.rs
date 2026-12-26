use crate::installed::scan_installed_apps;
use crate::models::{
    ActiveSession, CelebrationEvent, CompletedSession, FocusMode, SessionPhase, ShieldPayload,
};
use crate::platform::{
    friendly_app_name, get_browser_viewport_rect_px, get_foreground_info, get_idle_seconds,
    get_window_rect_px, hide_shield_hard, is_any_browser, is_readable_browser,
    is_window_alive_and_visible, pause_media_if_playing, position_shield_rect, BrowserUrlReader,
    WindowRectPx,
};
use crate::state::{
    active_boost_mult, award_quest_progress, award_weekly_progress, check_achievements,
    compute_quality_score, compute_session_clocks, compute_streak, domain_matches,
    effective_blocked_lists, ensure_daily_quests, ensure_day, is_adult_domain, level_from_xp,
    normalize_exe, now_ms, save_persisted, today_key, AppState,
};
use crate::youtube::{channel_matches_allowed, lookup_video_channel_async};
use chrono::{Local, Timelike};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};
use uuid::Uuid;

fn shield_rect_for(payload: &ShieldPayload) -> Option<WindowRectPx> {
    if payload.target_kind == "domain" || payload.target_kind == "youtube" {
        get_browser_viewport_rect_px(payload.target_hwnd)
    } else {
        get_window_rect_px(payload.target_hwnd)
    }
}

fn show_or_update_shield(app: &AppHandle, payload: &ShieldPayload, rect: Option<&WindowRectPx>) {
    if let Some(win) = app.get_webview_window("shield") {
        if let Some(r) = rect {
            if let Ok(hwnd) = win.hwnd() {
                position_shield_rect(hwnd.0 as isize, r);
            }
        }
        if !win.is_visible().unwrap_or(false) {
            let _ = win.show();
        }
    }
    let _ = app.emit("kanso://shield", payload);
}

pub fn hide_shield_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("shield") {
        if let Ok(hwnd) = win.hwnd() {
            hide_shield_hard(hwnd.0 as isize);
        }
        let _ = win.hide();
    }
    let _ = app.emit("kanso://shield", Option::<ShieldPayload>::None);
}

fn hide_shield(app: &AppHandle) {
    hide_shield_window(app);
}

fn is_youtube_host(domain: &str) -> bool {
    domain_matches(domain, "youtube.com") || domain_matches(domain, "youtu.be")
}

fn is_youtube_shorts(url: &str, title: &str) -> bool {
    let u = url.to_lowercase();
    let t = title.to_lowercase();
    u.contains("/shorts") || t.contains("#shorts")
}

fn is_youtube_homepage(url: &str) -> bool {
    let u = url.trim().to_lowercase();
    let stripped = u
        .trim_start_matches("https://")
        .trim_start_matches("http://")
        .trim_start_matches("www.")
        .trim_start_matches("m.");
    let path = match stripped.find('/') {
        Some(i) => &stripped[i..],
        None => "/",
    };
    let clean = path.split('?').next().unwrap_or(path).trim_end_matches('/');
    clean.is_empty()
        || clean == "/feed/subscriptions"
        || clean == "/feed/explore"
        || clean == "/feed/trending"
}

fn is_youtube_video(url: &str) -> bool {
    let u = url.to_lowercase();
    u.contains("/watch") || u.contains("youtu.be/") || u.contains("/live/")
}

pub fn finish_session_locked(
    data: &mut crate::models::PersistedData,
    session: ActiveSession,
    now: i64,
) -> Option<CelebrationEvent> {
    let (elapsed, _, _) = compute_session_clocks(&session, now);
    let mut celebration = None;
    if elapsed >= 15 {
        let quality =
            compute_quality_score(elapsed, session.context_switches, session.blocked_attempts);
        let mins = (elapsed / 60) as u32;
        let bonus = if quality >= 88 { 40 } else if quality >= 70 { 15 } else { 0 };
        let boost = active_boost_mult(&data.progression, now);
        let base_xp = (mins as u64).max(1) * 10 + bonus;
        let xp_earned = ((base_xp as f32) * boost).round() as u64;
        let crystals_earned = (mins as u64 / 10).max(2);

        let key = today_key();
        let goal_secs = (data.settings.daily_goal_minutes as u64).max(1) * 60;
        let old_today_secs = data.days.get(&key).map(|d| d.focus_secs).unwrap_or(0);
        let old_goal_pct = ((old_today_secs * 100) / goal_secs).min(100) as u32;
        let old_level = level_from_xp(data.progression.xp);

        let day = ensure_day(data, &key);
        day.focus_secs += elapsed;
        day.sessions_count += 1;
        day.blocked_attempts += session.blocked_attempts;
        if let Some(subj) = &session.subject_id {
            *day.subject_secs.entry(subj.clone()).or_insert(0) += elapsed;
        }
        let new_today_secs = day.focus_secs;
        let new_goal_pct = ((new_today_secs * 100) / goal_secs).min(100) as u32;

        ensure_daily_quests(&mut data.progression, &key);
        data.progression.lifetime_focus_secs += elapsed;
        data.progression.lifetime_sessions += 1;
        data.progression.xp += xp_earned;
        data.progression.crystals += crystals_earned;
        award_quest_progress(&mut data.progression, "focus_mins", mins);
        award_quest_progress(&mut data.progression, "sessions", 1);
        award_weekly_progress(&mut data.progression, "focus_mins", mins);

        let new_level = level_from_xp(data.progression.xp);
        let streak = compute_streak(data);
        check_achievements(data, streak);

        celebration = Some(CelebrationEvent {
            kind: "session".into(),
            title: if new_level > old_level {
                "LEVEL UP".into()
            } else {
                "Session Complete".into()
            },
            subtitle: if session.note.is_empty() {
                format!("{mins} min focused · Quality {quality}/100")
            } else {
                format!("{} · {mins} min · Quality {quality}", session.note)
            },
            xp_earned,
            crystals_earned,
            boost_applied: boost > 1.01,
            old_level,
            new_level,
            old_goal_pct,
            new_goal_pct,
        });

        data.history.insert(
            0,
            CompletedSession {
                id: session.id,
                mode: session.mode,
                started_at_ms: session.started_at_ms,
                ended_at_ms: now,
                focus_secs: elapsed,
                subject_id: session.subject_id,
                note: session.note,
                blocked_attempts: session.blocked_attempts,
                context_switches: session.context_switches,
                quality_score: quality,
                xp_earned,
            },
        );
        if data.history.len() > 300 {
            data.history.truncate(300);
        }
    }
    data.active_session = None;
    celebration
}

fn schedule_active_now(weekdays: &[u8], start_min: u16, end_min: u16, wd: u8, min_now: u16) -> bool {
    if start_min == end_min {
        return false;
    }
    if start_min < end_min {
        weekdays.contains(&wd) && min_now >= start_min && min_now < end_min
    } else {
        let prev_wd = if wd == 0 { 6 } else { wd - 1 };
        (weekdays.contains(&wd) && min_now >= start_min)
            || (weekdays.contains(&prev_wd) && min_now < end_min)
    }
}

pub fn spawn_monitor(app: AppHandle, state: AppState) {
    // Background scan of all installed Windows apps WITH real native icons!
    let scan_state = state.clone();
    let scan_app = app.clone();
    std::thread::spawn(move || {
        let apps = scan_installed_apps();
        if !apps.is_empty() {
            {
                let mut rt = scan_state.0.lock().unwrap();
                rt.installed_apps = apps;
            }
            let snap = scan_state.snapshot();
            let _ = scan_app.emit("kanso://snapshot", &snap);
        }
    });

    let self_pid = std::process::id();
    std::thread::spawn(move || {
        let mut reader = BrowserUrlReader::new();
        let mut last_tick = Instant::now();
        let mut usage_accum: f64 = 0.0;
        let mut last_switch_key = String::new();
        let mut last_emit = Instant::now() - Duration::from_secs(5);
        let mut shield_was_visible = false;
        let mut shield_target_hwnd: isize = 0;
        let mut shield_target_is_browser = false;
        let mut last_shield_rect: Option<(i32, i32, i32, i32)> = None;
        let mut last_shield_key = String::new();
        let mut last_idle_url_scan = Instant::now() - Duration::from_secs(10);

        loop {
            let session_running = {
                let rt = state.0.lock().unwrap();
                rt.data
                    .active_session
                    .as_ref()
                    .map(|s| s.phase == SessionPhase::Running)
                    .unwrap_or(false)
            };
            // Adaptive cadence: snappy 400ms during active blocking, near-0% CPU 1200ms when idle!
            std::thread::sleep(Duration::from_millis(if session_running { 400 } else { 1200 }));
            let dt = last_tick.elapsed().as_secs_f64().clamp(0.0, 5.0);
            last_tick = Instant::now();

            let shield_hwnd = app
                .get_webview_window("shield")
                .and_then(|w| w.hwnd().ok())
                .map(|h| h.0 as isize)
                .unwrap_or(0);
            let main_hwnd = app
                .get_webview_window("main")
                .and_then(|w| w.hwnd().ok())
                .map(|h| h.0 as isize)
                .unwrap_or(0);

            let fg = get_foreground_info();
            let idle_secs = get_idle_seconds();
            let now = now_ms();
            let tkey = today_key();
            let local_now = Local::now();
            let min_now = (local_now.hour() * 60 + local_now.minute()) as u16;
            let wd_now = AppState::weekday_now();

            let (exe_name, title, hwnd, pid) = match &fg {
                Some(info) => (
                    info.exe_name.clone(),
                    info.window_title.clone(),
                    info.hwnd,
                    info.pid,
                ),
                None => (String::new(), String::new(), 0, 0),
            };

            let is_shield_fg = (shield_hwnd != 0 && hwnd == shield_hwnd)
                || (pid == self_pid && title == "Kanso Shield");
            let is_main_fg = main_hwnd != 0 && hwnd == main_hwnd;

            // Check cooldown suppression set by Close tab / Go back / Return / Pause / Break / End!
            let is_suppressed = {
                let rt = state.0.lock().unwrap();
                now < rt.shield_suppress_until_ms
            };
            if is_suppressed {
                if shield_was_visible {
                    hide_shield(&app);
                    shield_was_visible = false;
                    shield_target_hwnd = 0;
                    shield_target_is_browser = false;
                    last_shield_rect = None;
                    last_shield_key.clear();
                } else if shield_hwnd != 0 {
                    // Self-heal: never allow an orphan Shield window to linger visible during cooldown!
                    let vis = app
                        .get_webview_window("shield")
                        .and_then(|w| w.is_visible().ok())
                        .unwrap_or(false);
                    if vis {
                        hide_shield(&app);
                    }
                }
                if last_emit.elapsed() >= Duration::from_secs(1) {
                    last_emit = Instant::now();
                    let snap = state.snapshot();
                    let _ = app.emit("kanso://snapshot", &snap);
                }
                continue;
            }

            // CRITICAL anti-flicker fix: when the user hovers/clicks on Kanso Shield itself,
            // do NOT hide it and re-show it in an infinite flicker loop! Keep it locked
            // over the blocked window until the user clicks an action, switches to a
            // different allowed app, takes a pass, or the session stops.
            if is_shield_fg && shield_was_visible {
                let keep_shield = {
                    let rt = state.0.lock().unwrap();
                    match &rt.data.active_session {
                        Some(s) => {
                            let pass_active = s.pass_until_ms.map(|u| now < u).unwrap_or(false);
                            s.phase == SessionPhase::Running
                                && !pass_active
                                && is_window_alive_and_visible(shield_target_hwnd)
                        }
                        None => false,
                    }
                };
                if keep_shield {
                    let rect_opt = if shield_target_is_browser {
                        get_browser_viewport_rect_px(shield_target_hwnd)
                    } else {
                        get_window_rect_px(shield_target_hwnd)
                    };
                    if let Some(r) = rect_opt {
                        let tuple = (r.x, r.y, r.width, r.height);
                        if last_shield_rect != Some(tuple) && shield_hwnd != 0 {
                            position_shield_rect(shield_hwnd, &r);
                            last_shield_rect = Some(tuple);
                        }
                    }
                    if last_emit.elapsed() >= Duration::from_secs(1) {
                        last_emit = Instant::now();
                        let snap = state.snapshot();
                        let _ = app.emit("kanso://snapshot", &snap);
                    }
                    continue;
                } else {
                    hide_shield(&app);
                    shield_was_visible = false;
                    shield_target_hwnd = 0;
                    shield_target_is_browser = false;
                    last_shield_rect = None;
                    last_shield_key.clear();
                }
            }

            let readable_browser = is_readable_browser(&exe_name);
            let any_browser = is_any_browser(&exe_name);
            let is_self = pid == self_pid || exe_name == "kanso.exe" || is_main_fg || is_shield_fg;

            // Skip heavy browser UIA inspection when idle (only sample every 3.5s for stats)!
            let url_pair = if any_browser && readable_browser && !is_self {
                if session_running || last_idle_url_scan.elapsed() >= Duration::from_millis(3500) {
                    if !session_running {
                        last_idle_url_scan = Instant::now();
                    }
                    reader.read_url(hwnd, &exe_name, &title)
                } else {
                    None
                }
            } else {
                None
            };
            let browser_domain = url_pair.as_ref().map(|(d, _)| d.clone());
            let browser_url = url_pair.as_ref().map(|(_, u)| u.clone());

            let yt_study_active = {
                let rt = state.0.lock().unwrap();
                rt.data.active_session.is_some() && rt.data.blocklist.youtube.study_mode
            };
            let yt_channel_pair = if yt_study_active {
                if let (Some(dom), Some(u)) = (&browser_domain, &browser_url) {
                    if is_youtube_host(dom) && is_youtube_video(u) {
                        // Non-blocking lookup so engine never freezes waiting on HTTP oEmbed
                        lookup_video_channel_async(u)
                    } else {
                        None
                    }
                } else {
                    None
                }
            } else {
                None
            };

            let mut shield_to_show: Option<ShieldPayload> = None;
            let mut should_hide_shield = false;
            let mut should_pause_media = false;
            let mut should_emit = false;
            let mut celebration_to_emit: Option<CelebrationEvent> = None;

            {
                let mut rt = state.0.lock().unwrap();
                let idle_limit = (rt.data.settings.idle_timeout_minutes as u64).max(1) * 60;
                let is_idle = idle_secs >= idle_limit;

                ensure_daily_quests(&mut rt.data.progression, &tkey);

                if rt.data.active_session.is_none() {
                    let trigger_stamp = format!("{tkey}");
                    let mut triggered_idx: Option<usize> = None;
                    for (idx, sch) in rt.data.schedules.iter().enumerate() {
                        if !sch.enabled {
                            continue;
                        }
                        if schedule_active_now(
                            &sch.weekdays,
                            sch.start_minute,
                            sch.end_minute,
                            wd_now,
                            min_now,
                        ) {
                            let last = rt.data.last_schedule_trigger.get(&sch.id);
                            if last.map(|s| s.as_str()) != Some(trigger_stamp.as_str()) {
                                triggered_idx = Some(idx);
                                break;
                            }
                        }
                    }
                    if let Some(idx) = triggered_idx {
                        let sch = rt.data.schedules[idx].clone();
                        let duration_mins = if sch.start_minute < sch.end_minute {
                            (sch.end_minute - sch.start_minute) as u64
                        } else {
                            ((24 * 60 - sch.start_minute) + sch.end_minute) as u64
                        };
                        rt.data
                            .last_schedule_trigger
                            .insert(sch.id.clone(), trigger_stamp);
                        rt.data.active_session = Some(ActiveSession {
                            id: Uuid::new_v4().to_string(),
                            mode: FocusMode::DeepBlock,
                            phase: SessionPhase::Running,
                            started_at_ms: now,
                            target_duration_secs: Some(duration_mins * 60),
                            accumulated_focus_secs: 0,
                            phase_started_at_ms: now,
                            break_duration_secs: None,
                            pomodoro: Default::default(),
                            current_round: 1,
                            breaks_allowed: 5,
                            break_minutes: 15,
                            breaks_used: 0,
                            subject_id: sch.subject_id,
                            note: sch.name,
                            strict: sch.strict,
                            allow_only: sch.allow_only,
                            schedule_id: Some(sch.id),
                            blocked_attempts: 0,
                            context_switches: 0,
                            pass_until_ms: None,
                        });
                        rt.dirty = true;
                        should_emit = true;
                    }
                }

                if !is_idle && !is_self && !exe_name.is_empty() && dt > 0.0 {
                    usage_accum += dt;
                    let secs = usage_accum.floor() as u64;
                    if secs > 0 {
                        usage_accum -= secs as f64;
                        let day = ensure_day(&mut rt.data, &tkey);
                        *day.app_secs.entry(exe_name.clone()).or_insert(0) += secs;
                        if let Some(dom) = &browser_domain {
                            *day.domain_secs.entry(dom.clone()).or_insert(0) += secs;
                        }
                        rt.dirty = true;
                    }
                }

                let mut completed_now = false;
                let mut session_dirty = false;
                if let Some(session) = rt.data.active_session.as_mut() {
                    let (elapsed, remaining, break_rem) = compute_session_clocks(session, now);

                    if session.phase == SessionPhase::Running
                        && !is_idle
                        && !is_self
                        && !exe_name.is_empty()
                    {
                        let switch_key = match &browser_domain {
                            Some(d) => format!("{exe_name}:{d}"),
                            None => exe_name.clone(),
                        };
                        if !last_switch_key.is_empty() && switch_key != last_switch_key {
                            session.context_switches += 1;
                            session_dirty = true;
                        }
                        last_switch_key = switch_key;
                    }

                    if let Some(until) = session.pass_until_ms {
                        if now >= until {
                            session.pass_until_ms = None;
                            session_dirty = true;
                        }
                    }

                    match session.phase {
                        SessionPhase::Running => {
                            if remaining == Some(0) {
                                if session.mode == FocusMode::Pomodoro
                                    && session.current_round < session.pomodoro.rounds
                                {
                                    session.accumulated_focus_secs = elapsed;
                                    session.phase = SessionPhase::Break;
                                    session.phase_started_at_ms = now;
                                    session.break_duration_secs =
                                        Some((session.pomodoro.break_minutes as u64) * 60);
                                    session_dirty = true;
                                    should_emit = true;
                                } else {
                                    completed_now = true;
                                }
                            }
                        }
                        SessionPhase::Break => {
                            if break_rem == Some(0) {
                                session.phase = SessionPhase::Running;
                                session.phase_started_at_ms = now;
                                session.break_duration_secs = None;
                                if session.mode == FocusMode::Pomodoro {
                                    session.current_round += 1;
                                    session.target_duration_secs = Some(
                                        session.accumulated_focus_secs
                                            + (session.pomodoro.focus_minutes as u64) * 60,
                                    );
                                }
                                session_dirty = true;
                                should_emit = true;
                            }
                        }
                        SessionPhase::Paused => {}
                    }
                } else {
                    last_switch_key.clear();
                }
                if session_dirty {
                    rt.dirty = true;
                }

                if completed_now {
                    if let Some(sess) = rt.data.active_session.take() {
                        celebration_to_emit = finish_session_locked(&mut rt.data, sess, now);
                        rt.dirty = true;
                        should_emit = true;
                    }
                }

                let mut active_block: Option<(String, String, String)> = None;
                if let Some(session) = &rt.data.active_session {
                    let pass_active = session.pass_until_ms.map(|u| now < u).unwrap_or(false);
                    if session.phase == SessionPhase::Running
                        && !pass_active
                        && !is_self
                        && !exe_name.is_empty()
                    {
                        let bl = &rt.data.blocklist;
                        let yt = &bl.youtube;
                        let br = &bl.browsers;
                        let (blocked_apps, blocked_domains) = effective_blocked_lists(bl);

                        let os_shell = matches!(
                            exe_name.as_str(),
                            "explorer.exe"
                                | "searchhost.exe"
                                | "shellexperiencehost.exe"
                                | "startmenuexperiencehost.exe"
                                | "lockapp.exe"
                                | "taskmgr.exe"
                        );

                        if !os_shell {
                            if active_block.is_none() && br.block_browsers && any_browser {
                                active_block = Some((
                                    "app".into(),
                                    friendly_app_name(&exe_name),
                                    "Browser apps are blocked during this session".into(),
                                ));
                            }

                            if active_block.is_none() && br.block_adult {
                                if let Some(dom) = &browser_domain {
                                    if is_adult_domain(dom) {
                                        active_block = Some((
                                            "domain".into(),
                                            dom.clone(),
                                            "Blocked by Adult Content filter".into(),
                                        ));
                                    }
                                }
                            }

                            if active_block.is_none() {
                                if let (Some(dom), Some(u)) = (&browser_domain, &browser_url) {
                                    if is_youtube_host(dom) {
                                        if yt.block_all {
                                            active_block = Some((
                                                "youtube".into(),
                                                "YouTube".into(),
                                                "YouTube is blocked for this focus block".into(),
                                            ));
                                        } else if yt.block_shorts && is_youtube_shorts(u, &title) {
                                            active_block = Some((
                                                "youtube".into(),
                                                "YouTube Shorts".into(),
                                                "Shorts are blocked during focus".into(),
                                            ));
                                        } else if yt.block_homepage && is_youtube_homepage(u) {
                                            active_block = Some((
                                                "youtube".into(),
                                                "YouTube Home".into(),
                                                "YouTube homepage is blocked during focus".into(),
                                            ));
                                        } else if yt.study_mode && is_youtube_video(u) {
                                            if let Some((author_name, author_url)) =
                                                &yt_channel_pair
                                            {
                                                if !channel_matches_allowed(
                                                    author_name,
                                                    author_url,
                                                    &yt.allowed_channels,
                                                ) {
                                                    active_block = Some((
                                                        "youtube".into(),
                                                        author_name.clone(),
                                                        "Not on your YouTube Study Mode list".into(),
                                                    ));
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            if active_block.is_none()
                                && (br.study_mode || session.allow_only || bl.allow_only)
                            {
                                if any_browser {
                                    if let Some(dom) = &browser_domain {
                                        let on_yt = is_youtube_host(dom);
                                        let yt_allowed_here = on_yt && yt.study_mode && !yt.block_all;
                                        if !yt_allowed_here {
                                            let ok_site = br
                                                .allowed_websites
                                                .iter()
                                                .any(|w| domain_matches(dom, &w.domain))
                                                || bl
                                                    .allowed_domains
                                                    .iter()
                                                    .any(|r| domain_matches(dom, r));
                                            if !ok_site {
                                                active_block = Some((
                                                    "domain".into(),
                                                    dom.clone(),
                                                    "Not on your Study Mode website list".into(),
                                                ));
                                            }
                                        }
                                    }
                                } else if (session.allow_only || bl.allow_only)
                                    && !bl
                                        .allowed_apps
                                        .iter()
                                        .any(|a| normalize_exe(a) == exe_name)
                                {
                                    active_block = Some((
                                        "app".into(),
                                        friendly_app_name(&exe_name),
                                        "Not on your Allow-Only study list".into(),
                                    ));
                                }
                            }

                            if active_block.is_none() {
                                if let Some(dom) = &browser_domain {
                                    if let Some(rule) =
                                        blocked_domains.iter().find(|r| domain_matches(dom, r))
                                    {
                                        if !is_youtube_host(dom) || yt.block_all {
                                            active_block = Some((
                                                "domain".into(),
                                                dom.clone(),
                                                format!("Blocked by rule: {rule}"),
                                            ));
                                        }
                                    }
                                }
                            }
                            if active_block.is_none() && blocked_apps.contains(&exe_name) {
                                active_block = Some((
                                    "app".into(),
                                    friendly_app_name(&exe_name),
                                    "App is blocked during this focus session".into(),
                                ));
                            }
                        }
                    }
                }

                if let Some((kind, target, reason)) = active_block {
                    let episode_key = format!("{hwnd}:{kind}:{target}");
                    let is_new_episode =
                        rt.last_blocked_episode_key.as_deref() != Some(episode_key.as_str());
                    if is_new_episode {
                        rt.last_blocked_episode_key = Some(episode_key);
                        if let Some(session) = rt.data.active_session.as_mut() {
                            session.blocked_attempts += 1;
                            rt.dirty = true;
                        }
                        if rt.data.settings.pause_media_on_block {
                            should_pause_media = true;
                        }
                    }
                    let pass_minutes = rt.data.settings.break_pass_minutes;
                    let payload = rt.data.active_session.as_ref().map(|session| {
                        let (elapsed, remaining, _) = compute_session_clocks(session, now);
                        ShieldPayload {
                            visible: true,
                            target_kind: kind,
                            target_name: target,
                            reason,
                            session_note: session.note.clone(),
                            remaining_secs: remaining,
                            elapsed_secs: elapsed,
                            strict: session.strict,
                            pass_minutes,
                            blocked_attempts: session.blocked_attempts,
                            target_hwnd: hwnd,
                        }
                    });
                    if let Some(p) = payload {
                        rt.shield = Some(p.clone());
                        shield_to_show = Some(p);
                        shield_was_visible = true;
                    }
                } else {
                    if shield_was_visible {
                        should_hide_shield = true;
                        shield_was_visible = false;
                    }
                    rt.last_blocked_episode_key = None;
                    rt.shield = None;
                }

                let quality = match &rt.data.active_session {
                    Some(s) => {
                        let (el, _, _) = compute_session_clocks(s, now);
                        compute_quality_score(el, s.context_switches, s.blocked_attempts)
                    }
                    None => 100,
                };

                rt.tracker.exe_name = exe_name;
                rt.tracker.window_title = title;
                rt.tracker.browser_domain = browser_domain;
                rt.tracker.browser_url = browser_url;
                rt.tracker.browser_readable = !any_browser || readable_browser;
                rt.tracker.is_idle = is_idle;
                rt.tracker.current_quality_score = quality;
                rt.tracker.shield_active = shield_to_show.is_some();
                rt.tracker.youtube_channel = yt_channel_pair.map(|(n, _)| n);

                if rt.dirty && (now - rt.last_saved_ms) >= 12_000 {
                    save_persisted(&rt.data);
                    rt.dirty = false;
                    rt.last_saved_ms = now;
                }
            }

            if should_pause_media {
                pause_media_if_playing();
            }
            if let Some(p) = shield_to_show {
                // Re-check suppression under the lock right before showing to eliminate ANY race!
                let still_allowed_to_show = {
                    let mut rt = state.0.lock().unwrap();
                    let ok = now_ms() >= rt.shield_suppress_until_ms && rt.shield.is_some();
                    if !ok {
                        rt.shield = None;
                        rt.last_blocked_episode_key = None;
                    }
                    ok
                };
                if still_allowed_to_show {
                    let is_browser = p.target_kind == "domain" || p.target_kind == "youtube";
                    let rect_opt = shield_rect_for(&p);
                    let rect_tuple = rect_opt.as_ref().map(|r| (r.x, r.y, r.width, r.height));
                    let skey = format!("{}:{}:{}", p.target_hwnd, p.target_kind, p.target_name);
                    let needs_pos = skey != last_shield_key
                        || (rect_tuple.is_some() && rect_tuple != last_shield_rect);
                    shield_target_hwnd = p.target_hwnd;
                    shield_target_is_browser = is_browser;
                    last_shield_key = skey;
                    last_shield_rect = rect_tuple;
                    shield_was_visible = true;
                    show_or_update_shield(&app, &p, if needs_pos { rect_opt.as_ref() } else { None });
                } else {
                    shield_target_hwnd = 0;
                    shield_target_is_browser = false;
                    last_shield_rect = None;
                    last_shield_key.clear();
                    shield_was_visible = false;
                    hide_shield(&app);
                }
            } else if should_hide_shield {
                shield_target_hwnd = 0;
                shield_target_is_browser = false;
                last_shield_rect = None;
                last_shield_key.clear();
                hide_shield(&app);
            } else if shield_hwnd != 0 {
                // Self-healing safety net: if no active block exists, ensure Shield is NEVER left visible
                let vis = app
                    .get_webview_window("shield")
                    .and_then(|w| w.is_visible().ok())
                    .unwrap_or(false);
                if vis {
                    shield_target_hwnd = 0;
                    shield_target_is_browser = false;
                    last_shield_rect = None;
                    last_shield_key.clear();
                    shield_was_visible = false;
                    hide_shield(&app);
                }
            }
            if let Some(c) = celebration_to_emit {
                let _ = app.emit("kanso://celebrate", &c);
            }
            let main_visible = app
                .get_webview_window("main")
                .and_then(|w| w.is_visible().ok())
                .unwrap_or(false);
            if should_emit || (main_visible && last_emit.elapsed() >= Duration::from_secs(3)) {
                last_emit = Instant::now();
                let snap = state.snapshot();
                let _ = app.emit("kanso://snapshot", &snap);
            }
        }
    });
}
