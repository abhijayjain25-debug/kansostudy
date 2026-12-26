use crate::engine::finish_session_locked;
use crate::installed::scan_installed_apps;
use crate::models::{
    ActiveSession, BlocklistConfig, CelebrationEvent, DashboardSnapshot, FocusMode,
    InstalledAppInfo, JournalEntry, PomodoroConfig, RedeemedReward, RewardItem, RunningAppInfo,
    ScheduleRule, SessionPhase, ShieldPayload, StudyChannel, SubjectGoal, WeeklyGoal, WorkoutEntry,
};
use crate::platform::{
    list_running_apps, minimize_window, send_browser_shortcut, set_start_with_windows,
};
use crate::state::{
    active_boost_mult, award_quest_progress, award_weekly_progress, check_achievements,
    compute_session_clocks, compute_streak, current_week_key, ensure_daily_quests, level_from_xp,
    normalize_domain, normalize_exe, now_ms, save_persisted, today_key, AppState,
};
use crate::youtube::{search_youtube_channels as yt_search, suggested_channels};
use tauri::{AppHandle, Emitter, Manager, State};
use uuid::Uuid;

fn broadcast(app: &AppHandle, state: &AppState) -> DashboardSnapshot {
    let snap = state.snapshot();
    let _ = app.emit("kanso://snapshot", &snap);
    snap
}

#[tauri::command]
pub fn get_snapshot(state: State<'_, AppState>) -> DashboardSnapshot {
    state.snapshot()
}

#[tauri::command]
pub fn get_running_apps() -> Vec<RunningAppInfo> {
    list_running_apps(std::process::id())
}

#[tauri::command]
pub fn get_installed_apps(state: State<'_, AppState>) -> Vec<InstalledAppInfo> {
    let rt = state.0.lock().unwrap();
    rt.installed_apps.clone()
}

#[tauri::command]
pub fn refresh_installed_apps(app: AppHandle, state: State<'_, AppState>) -> Vec<InstalledAppInfo> {
    let apps = scan_installed_apps();
    {
        let mut rt = state.0.lock().unwrap();
        rt.installed_apps = apps.clone();
    }
    let _ = broadcast(&app, &state);
    apps
}

#[tauri::command]
pub fn search_youtube_channels(query: String) -> Vec<StudyChannel> {
    yt_search(&query)
}

#[tauri::command]
pub fn get_suggested_channels() -> Vec<StudyChannel> {
    suggested_channels()
}

#[tauri::command]
pub fn start_session(
    app: AppHandle,
    state: State<'_, AppState>,
    mode: FocusMode,
    duration_minutes: Option<u32>,
    pomodoro: Option<PomodoroConfig>,
    breaks_allowed: Option<u32>,
    break_minutes: Option<u32>,
    subject_id: Option<String>,
    note: String,
    strict: bool,
    allow_only: bool,
) -> DashboardSnapshot {
    let now = now_ms();
    let pomo = pomodoro.unwrap_or_default();
    let target = match mode {
        FocusMode::DeepBlock => duration_minutes.map(|m| (m.max(1) as u64) * 60),
        FocusMode::OpenFlow => None,
        FocusMode::Pomodoro => Some((pomo.focus_minutes.max(1) as u64) * 60),
    };
    {
        let mut rt = state.0.lock().unwrap();
        rt.data.active_session = Some(ActiveSession {
            id: Uuid::new_v4().to_string(),
            mode,
            phase: SessionPhase::Running,
            started_at_ms: now,
            target_duration_secs: target,
            accumulated_focus_secs: 0,
            phase_started_at_ms: now,
            break_duration_secs: None,
            pomodoro: pomo,
            current_round: 1,
            breaks_allowed: breaks_allowed.unwrap_or(5),
            break_minutes: break_minutes.unwrap_or(15),
            breaks_used: 0,
            subject_id,
            note,
            strict,
            allow_only,
            schedule_id: None,
            blocked_attempts: 0,
            context_switches: 0,
            pass_until_ms: None,
        });
        rt.dirty = false;
        rt.last_saved_ms = now;
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn pause_session(app: AppHandle, state: State<'_, AppState>) -> DashboardSnapshot {
    let now = now_ms();
    {
        let mut rt = state.0.lock().unwrap();
        if let Some(s) = rt.data.active_session.as_mut() {
            if !s.strict && s.phase == SessionPhase::Running {
                let (elapsed, _, _) = compute_session_clocks(s, now);
                s.accumulated_focus_secs = elapsed;
                s.phase = SessionPhase::Paused;
                s.phase_started_at_ms = now;
                rt.last_saved_ms = now;
                save_persisted(&rt.data);
            }
        }
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn resume_session(app: AppHandle, state: State<'_, AppState>) -> DashboardSnapshot {
    let now = now_ms();
    {
        let mut rt = state.0.lock().unwrap();
        if let Some(s) = rt.data.active_session.as_mut() {
            if s.phase == SessionPhase::Paused || s.phase == SessionPhase::Break {
                s.phase = SessionPhase::Running;
                s.phase_started_at_ms = now;
                s.break_duration_secs = None;
                rt.last_saved_ms = now;
                save_persisted(&rt.data);
            }
        }
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn take_break(
    app: AppHandle,
    state: State<'_, AppState>,
    minutes: Option<u32>,
) -> DashboardSnapshot {
    let now = now_ms();
    {
        let mut rt = state.0.lock().unwrap();
        if let Some(s) = rt.data.active_session.as_mut() {
            if s.phase == SessionPhase::Running && s.breaks_used < s.breaks_allowed {
                let mins = minutes.unwrap_or(s.break_minutes).clamp(1, 30);
                let (elapsed, _, _) = compute_session_clocks(s, now);
                s.accumulated_focus_secs = elapsed;
                s.breaks_used += 1;
                s.phase = SessionPhase::Break;
                s.phase_started_at_ms = now;
                s.break_duration_secs = Some((mins as u64) * 60);
                rt.last_saved_ms = now;
                save_persisted(&rt.data);
            }
        }
    }
    if let Some(win) = app.get_webview_window("shield") {
        let _ = win.hide();
    }
    let _ = app.emit("kanso://shield", Option::<ShieldPayload>::None);
    broadcast(&app, &state)
}

#[tauri::command]
pub fn end_session(
    app: AppHandle,
    state: State<'_, AppState>,
    force: Option<bool>,
) -> DashboardSnapshot {
    let now = now_ms();
    let force_end = force.unwrap_or(false);
    let mut celebration: Option<CelebrationEvent> = None;
    {
        let mut rt = state.0.lock().unwrap();
        if let Some(s) = rt.data.active_session.clone() {
            if !s.strict || force_end {
                celebration = finish_session_locked(&mut rt.data, s, now);
                rt.shield = None;
                rt.last_blocked_episode_key = None;
                rt.last_saved_ms = now;
                save_persisted(&rt.data);
            }
        }
    }
    if let Some(win) = app.get_webview_window("shield") {
        let _ = win.hide();
    }
    let _ = app.emit("kanso://shield", Option::<ShieldPayload>::None);
    if let Some(c) = celebration {
        let _ = app.emit("kanso://celebrate", &c);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn save_blocklist(
    app: AppHandle,
    state: State<'_, AppState>,
    blocklist: BlocklistConfig,
) -> DashboardSnapshot {
    {
        let mut rt = state.0.lock().unwrap();
        let mut cleaned = blocklist;
        cleaned.blocked_apps = cleaned
            .blocked_apps
            .into_iter()
            .map(|a| normalize_exe(&a))
            .filter(|a| !a.is_empty())
            .collect();
        cleaned.blocked_domains = cleaned
            .blocked_domains
            .into_iter()
            .filter_map(|d| normalize_domain(&d))
            .collect();
        cleaned.allowed_apps = cleaned
            .allowed_apps
            .into_iter()
            .map(|a| normalize_exe(&a))
            .filter(|a| !a.is_empty())
            .collect();
        cleaned.allowed_domains = cleaned
            .allowed_domains
            .into_iter()
            .filter_map(|d| normalize_domain(&d))
            .collect();
        cleaned.browsers.allowed_websites = cleaned
            .browsers
            .allowed_websites
            .into_iter()
            .filter_map(|mut w| {
                let d = normalize_domain(&w.domain)?;
                w.domain = d.clone();
                if w.name.trim().is_empty() {
                    w.name = d;
                }
                Some(w)
            })
            .collect();
        rt.data.blocklist = cleaned;
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn save_schedule(
    app: AppHandle,
    state: State<'_, AppState>,
    schedule: ScheduleRule,
) -> DashboardSnapshot {
    {
        let mut rt = state.0.lock().unwrap();
        if let Some(pos) = rt.data.schedules.iter().position(|s| s.id == schedule.id) {
            rt.data.schedules[pos] = schedule;
        } else {
            rt.data.schedules.push(schedule);
        }
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn delete_schedule(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> DashboardSnapshot {
    {
        let mut rt = state.0.lock().unwrap();
        rt.data.schedules.retain(|s| s.id != id);
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn save_subject(
    app: AppHandle,
    state: State<'_, AppState>,
    subject: SubjectGoal,
) -> DashboardSnapshot {
    let mut celebration: Option<CelebrationEvent> = None;
    {
        let mut rt = state.0.lock().unwrap();
        let mut gained_chapter = false;
        if let Some(pos) = rt.data.subjects.iter().position(|s| s.id == subject.id) {
            if subject.chapters_done > rt.data.subjects[pos].chapters_done {
                gained_chapter = true;
            }
            rt.data.subjects[pos] = subject;
        } else {
            rt.data.subjects.push(subject);
        }
        if gained_chapter {
            let now = now_ms();
            let old_lvl = level_from_xp(rt.data.progression.xp);
            let boost = active_boost_mult(&rt.data.progression, now);
            let xp_gain = ((60.0 * boost).round()) as u64;
            ensure_daily_quests(&mut rt.data.progression, &today_key());
            rt.data.progression.xp += xp_gain;
            rt.data.progression.crystals += 10;
            award_quest_progress(&mut rt.data.progression, "chapters", 1);
            award_weekly_progress(&mut rt.data.progression, "chapters", 1);
            let new_lvl = level_from_xp(rt.data.progression.xp);
            let streak = compute_streak(&rt.data);
            check_achievements(&mut rt.data, streak);
            if new_lvl > old_lvl {
                celebration = Some(CelebrationEvent {
                    kind: "chapter".into(),
                    title: "LEVEL UP".into(),
                    subtitle: "Chapter mastered".into(),
                    xp_earned: xp_gain,
                    crystals_earned: 10,
                    boost_applied: boost > 1.01,
                    old_level: old_lvl,
                    new_level: new_lvl,
                    old_goal_pct: 100,
                    new_goal_pct: 100,
                });
            }
        }
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    if let Some(c) = celebration {
        let _ = app.emit("kanso://celebrate", &c);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn delete_subject(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> DashboardSnapshot {
    {
        let mut rt = state.0.lock().unwrap();
        rt.data.subjects.retain(|s| s.id != id);
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn import_syllabus(
    app: AppHandle,
    state: State<'_, AppState>,
    subject_name: String,
    color: String,
    raw_lines: String,
) -> DashboardSnapshot {
    let chapters: Vec<String> = raw_lines
        .lines()
        .map(|l| {
            l.trim()
                .trim_start_matches(|c: char| {
                    c == '-' || c == '*' || c == '•' || c.is_ascii_digit() || c == '.'
                })
                .trim()
                .to_string()
        })
        .filter(|l| !l.is_empty())
        .collect();
    if !subject_name.trim().is_empty() {
        let total = chapters.len().max(1) as u32;
        let mut rt = state.0.lock().unwrap();
        rt.data.subjects.push(SubjectGoal {
            id: format!("subj-{}", Uuid::new_v4()),
            name: subject_name.trim().to_string(),
            color,
            weekly_target_hours: 6.0,
            exam_date: None,
            chapters_done: 0,
            chapters_total: total,
            chapter_names: chapters,
        });
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn log_workout(
    app: AppHandle,
    state: State<'_, AppState>,
    category: String,
    name: String,
    duration_mins: u32,
    sets: u32,
    reps: u32,
) -> DashboardSnapshot {
    let now = now_ms();
    let tkey = today_key();
    let dur = duration_mins.max(1);
    let celebration = {
        let mut rt = state.0.lock().unwrap();
        let old_lvl = level_from_xp(rt.data.progression.xp);
        let boost = active_boost_mult(&rt.data.progression, now);
        let base_xp = 45 + (dur as u64) * 3;
        let xp_earned = ((base_xp as f32) * boost).round() as u64;
        let crystals_earned = 10 + (dur as u64 / 15);

        rt.data.workouts.insert(
            0,
            WorkoutEntry {
                id: Uuid::new_v4().to_string(),
                date: tkey.clone(),
                category: category.clone(),
                name: name.trim().to_string(),
                duration_mins: dur,
                sets,
                reps,
                xp_earned,
                created_at_ms: now,
            },
        );
        ensure_daily_quests(&mut rt.data.progression, &tkey);
        rt.data.progression.xp += xp_earned;
        rt.data.progression.crystals += crystals_earned;
        award_quest_progress(&mut rt.data.progression, "workouts", 1);
        award_weekly_progress(&mut rt.data.progression, "workouts", 1);
        let new_lvl = level_from_xp(rt.data.progression.xp);
        let streak = compute_streak(&rt.data);
        check_achievements(&mut rt.data, streak);
        rt.last_saved_ms = now;
        save_persisted(&rt.data);

        CelebrationEvent {
            kind: "workout".into(),
            title: if new_lvl > old_lvl {
                "LEVEL UP".into()
            } else {
                "Training Complete".into()
            },
            subtitle: format!("{name} · {dur} min"),
            xp_earned,
            crystals_earned,
            boost_applied: boost > 1.01,
            old_level: old_lvl,
            new_level: new_lvl,
            old_goal_pct: 60,
            new_goal_pct: 100,
        }
    };
    let _ = app.emit("kanso://celebrate", &celebration);
    broadcast(&app, &state)
}

#[tauri::command]
pub fn delete_workout(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> DashboardSnapshot {
    {
        let mut rt = state.0.lock().unwrap();
        rt.data.workouts.retain(|w| w.id != id);
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn set_weekly_goal(
    app: AppHandle,
    state: State<'_, AppState>,
    title: String,
    kind: String,
    target: u32,
    reward_note: String,
) -> DashboardSnapshot {
    {
        let mut rt = state.0.lock().unwrap();
        rt.data.progression.weekly_goal = Some(WeeklyGoal {
            id: Uuid::new_v4().to_string(),
            week_key: current_week_key(),
            title: title.trim().to_string(),
            kind,
            target: target.max(1),
            progress: 0,
            reward_note: reward_note.trim().to_string(),
            xp_reward: 250,
            crystal_reward: 35,
            boost_days: 7,
            claimed: false,
        });
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn claim_weekly_goal(app: AppHandle, state: State<'_, AppState>) -> DashboardSnapshot {
    let now = now_ms();
    let mut celebration: Option<CelebrationEvent> = None;
    {
        let mut rt = state.0.lock().unwrap();
        let old_lvl = level_from_xp(rt.data.progression.xp);
        let mut claimed_info: Option<(String, u64, u64, u32)> = None;
        if let Some(w) = rt.data.progression.weekly_goal.as_mut() {
            if !w.claimed && w.progress >= w.target {
                w.claimed = true;
                claimed_info = Some((w.title.clone(), w.xp_reward, w.crystal_reward, w.boost_days));
            }
        }
        if let Some((title, xp, crys, days)) = claimed_info {
            rt.data.progression.xp += xp;
            rt.data.progression.crystals += crys;
            rt.data.progression.exp_boost_multiplier = 1.5;
            rt.data.progression.exp_boost_until_ms = Some(now + (days as i64) * 86_400_000);
            let new_lvl = level_from_xp(rt.data.progression.xp);
            let streak = compute_streak(&rt.data);
            check_achievements(&mut rt.data, streak);
            celebration = Some(CelebrationEvent {
                kind: "weekly_goal".into(),
                title: "1.5× EXP Boost Unlocked!".into(),
                subtitle: title,
                xp_earned: xp,
                crystals_earned: crys,
                boost_applied: false,
                old_level: old_lvl,
                new_level: new_lvl,
                old_goal_pct: 90,
                new_goal_pct: 100,
            });
            rt.last_saved_ms = now;
            save_persisted(&rt.data);
        }
    }
    if let Some(c) = celebration {
        let _ = app.emit("kanso://celebrate", &c);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn add_reward(
    app: AppHandle,
    state: State<'_, AppState>,
    title: String,
    description: String,
    cost: u64,
    emoji: String,
) -> DashboardSnapshot {
    if !title.trim().is_empty() {
        let mut rt = state.0.lock().unwrap();
        rt.data.progression.rewards.push(RewardItem {
            id: format!("rew-{}", Uuid::new_v4()),
            title: title.trim().to_string(),
            description: description.trim().to_string(),
            cost: cost.max(5),
            emoji: if emoji.trim().is_empty() {
                "✦".into()
            } else {
                emoji.trim().to_string()
            },
        });
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn redeem_reward(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> DashboardSnapshot {
    let now = now_ms();
    {
        let mut rt = state.0.lock().unwrap();
        if let Some(item) = rt
            .data
            .progression
            .rewards
            .iter()
            .find(|r| r.id == id)
            .cloned()
        {
            if rt.data.progression.crystals >= item.cost {
                rt.data.progression.crystals -= item.cost;
                rt.data.progression.redeemed_rewards.insert(
                    0,
                    RedeemedReward {
                        id: Uuid::new_v4().to_string(),
                        title: item.title,
                        cost: item.cost,
                        redeemed_at_ms: now,
                    },
                );
                rt.last_saved_ms = now;
                save_persisted(&rt.data);
            }
        }
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn update_progression(
    app: AppHandle,
    state: State<'_, AppState>,
    display_name: Option<String>,
    subtitle: Option<String>,
    companion_id: Option<String>,
    rpg_enabled: Option<bool>,
) -> DashboardSnapshot {
    {
        let mut rt = state.0.lock().unwrap();
        if let Some(n) = display_name {
            rt.data.progression.display_name = n.trim().to_string();
        }
        if let Some(s) = subtitle {
            rt.data.progression.subtitle = s.trim().to_string();
        }
        if let Some(c) = companion_id {
            rt.data.progression.companion_id = c;
        }
        if let Some(r) = rpg_enabled {
            rt.data.progression.rpg_enabled = r;
        }
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn add_journal_note(
    app: AppHandle,
    state: State<'_, AppState>,
    text: String,
    subject_id: Option<String>,
    session_id: Option<String>,
) -> DashboardSnapshot {
    let trimmed = text.trim();
    if !trimmed.is_empty() {
        let mut rt = state.0.lock().unwrap();
        rt.data.journal.insert(
            0,
            JournalEntry {
                id: Uuid::new_v4().to_string(),
                session_id,
                subject_id,
                created_at_ms: now_ms(),
                text: trimmed.to_string(),
            },
        );
        if rt.data.journal.len() > 200 {
            rt.data.journal.truncate(200);
        }
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn save_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    settings: crate::models::AppSettings,
) -> DashboardSnapshot {
    set_start_with_windows(settings.start_with_windows);
    {
        let mut rt = state.0.lock().unwrap();
        rt.data.settings = settings;
        rt.last_saved_ms = now_ms();
        save_persisted(&rt.data);
    }
    broadcast(&app, &state)
}

#[tauri::command]
pub fn shield_close_tab(app: AppHandle, state: State<'_, AppState>) {
    let target_hwnd = {
        let mut rt = state.0.lock().unwrap();
        let h = rt.shield.as_ref().map(|s| s.target_hwnd).unwrap_or(0);
        rt.shield = None;
        rt.last_blocked_episode_key = None;
        h
    };
    if let Some(win) = app.get_webview_window("shield") {
        let _ = win.hide();
    }
    let _ = app.emit("kanso://shield", Option::<ShieldPayload>::None);
    if target_hwnd != 0 {
        send_browser_shortcut(target_hwnd, "close_tab");
    }
}

#[tauri::command]
pub fn shield_go_back(app: AppHandle, state: State<'_, AppState>) {
    let target_hwnd = {
        let mut rt = state.0.lock().unwrap();
        let h = rt.shield.as_ref().map(|s| s.target_hwnd).unwrap_or(0);
        rt.shield = None;
        rt.last_blocked_episode_key = None;
        h
    };
    if let Some(win) = app.get_webview_window("shield") {
        let _ = win.hide();
    }
    let _ = app.emit("kanso://shield", Option::<ShieldPayload>::None);
    if target_hwnd != 0 {
        send_browser_shortcut(target_hwnd, "go_back");
    }
}

#[tauri::command]
pub fn shield_return_to_work(app: AppHandle, state: State<'_, AppState>) {
    let target_hwnd = {
        let mut rt = state.0.lock().unwrap();
        let h = rt.shield.as_ref().map(|s| s.target_hwnd).unwrap_or(0);
        rt.shield = None;
        rt.last_blocked_episode_key = None;
        h
    };
    if target_hwnd != 0 {
        minimize_window(target_hwnd);
    }
    if let Some(win) = app.get_webview_window("shield") {
        let _ = win.hide();
    }
    let _ = app.emit("kanso://shield", Option::<ShieldPayload>::None);
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.unminimize();
        let _ = main.set_focus();
    }
}

#[tauri::command]
pub fn shield_grant_pass(app: AppHandle, state: State<'_, AppState>) {
    let now = now_ms();
    {
        let mut rt = state.0.lock().unwrap();
        let mins = rt.data.settings.break_pass_minutes.max(1) as i64;
        if let Some(s) = rt.data.active_session.as_mut() {
            if !s.strict {
                s.pass_until_ms = Some(now + mins * 60 * 1000);
                rt.shield = None;
                rt.last_saved_ms = now;
                save_persisted(&rt.data);
            }
        }
    }
    if let Some(win) = app.get_webview_window("shield") {
        let _ = win.hide();
    }
    let _ = app.emit("kanso://shield", Option::<ShieldPayload>::None);
    broadcast(&app, &state);
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
pub fn export_data_json(state: State<'_, AppState>) -> String {
    let rt = state.0.lock().unwrap();
    serde_json::to_string_pretty(&rt.data).unwrap_or_else(|_| "{}".into())
}
