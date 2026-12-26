use crate::installed::load_cached_apps;
use crate::models::{
    default_rewards, ActiveSession, ActiveTrackerState, BlocklistConfig, DailyQuest,
    DashboardSnapshot, DayStats, InstalledAppInfo, PersistedData, ProgressionState, SessionPhase,
    ShieldPayload,
};
use chrono::{Datelike, Local, NaiveDate};
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

pub fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

pub fn today_key() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

pub fn current_week_key() -> String {
    let iso = Local::now().iso_week();
    format!("{}-W{:02}", iso.year(), iso.week())
}

pub fn level_from_xp(xp: u64) -> u32 {
    (((xp as f64) / 180.0).sqrt().floor() as u32) + 1
}

pub fn active_boost_mult(prog: &ProgressionState, now: i64) -> f32 {
    match prog.exp_boost_until_ms {
        Some(until) if now < until => prog.exp_boost_multiplier.max(1.25),
        _ => 1.0,
    }
}

pub fn data_path() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."));
    let dir = base.join("Kanso");
    let _ = fs::create_dir_all(&dir);
    dir.join("data.json")
}

pub fn load_persisted() -> PersistedData {
    let path = data_path();
    let mut data = if let Ok(raw) = fs::read_to_string(&path) {
        serde_json::from_str::<PersistedData>(&raw).unwrap_or_default()
    } else {
        PersistedData::default()
    };
    if data.progression.rewards.is_empty() {
        data.progression.rewards = default_rewards();
    }
    ensure_daily_quests(&mut data.progression, &today_key());
    data
}

pub fn save_persisted(data: &PersistedData) {
    let path = data_path();
    let tmp = path.with_extension("json.tmp");
    if let Ok(json) = serde_json::to_string_pretty(data) {
        if fs::write(&tmp, json).is_ok() {
            let _ = fs::rename(&tmp, &path);
        }
    }
}

pub fn ensure_daily_quests(prog: &mut ProgressionState, tkey: &str) {
    if prog.quests_date == tkey && !prog.daily_quests.is_empty() {
        return;
    }
    prog.quests_date = tkey.to_string();
    prog.daily_quests = vec![
        DailyQuest {
            id: "q-focus-25".into(),
            title: "Log 25 min of focused study".into(),
            kind: "focus_mins".into(),
            target: 25,
            progress: 0,
            xp_reward: 120,
            crystal_reward: 15,
            completed: false,
        },
        DailyQuest {
            id: "q-focus-90".into(),
            title: "Push to 90 min today".into(),
            kind: "focus_mins".into(),
            target: 90,
            progress: 0,
            xp_reward: 320,
            crystal_reward: 40,
            completed: false,
        },
        DailyQuest {
            id: "q-workout-1".into(),
            title: "Log 1 daily training session".into(),
            kind: "workouts".into(),
            target: 1,
            progress: 0,
            xp_reward: 110,
            crystal_reward: 15,
            completed: false,
        },
        DailyQuest {
            id: "q-chapter-1".into(),
            title: "Master 1 syllabus chapter".into(),
            kind: "chapters".into(),
            target: 1,
            progress: 0,
            xp_reward: 150,
            crystal_reward: 25,
            completed: false,
        },
    ];
}

pub fn award_quest_progress(prog: &mut ProgressionState, kind: &str, delta: u32) {
    for q in &mut prog.daily_quests {
        if q.completed || q.kind != kind {
            continue;
        }
        q.progress = (q.progress + delta).min(q.target);
        if q.progress >= q.target {
            q.completed = true;
            prog.xp += q.xp_reward;
            prog.crystals += q.crystal_reward;
        }
    }
}

pub fn award_weekly_progress(prog: &mut ProgressionState, kind: &str, delta: u32) {
    if let Some(w) = prog.weekly_goal.as_mut() {
        if !w.claimed && w.kind == kind && w.week_key == current_week_key() {
            w.progress = (w.progress + delta).min(w.target);
        }
    }
}

pub fn check_achievements(data: &mut PersistedData, streak: u32) {
    let mut unlock = |id: &str| {
        if !data.progression.unlocked_achievements.iter().any(|x| x == id) {
            data.progression.unlocked_achievements.push(id.to_string());
        }
    };
    if data.progression.lifetime_sessions >= 1 {
        unlock("first_step");
    }
    if data.progression.lifetime_focus_secs >= 3600 {
        unlock("first_hour");
    }
    if data.progression.lifetime_focus_secs >= 3600 * 10 {
        unlock("ten_hours");
    }
    if data.progression.lifetime_focus_secs >= 3600 * 50 {
        unlock("fifty_hours");
    }
    if data.progression.lifetime_focus_secs >= 3600 * 100 {
        unlock("hundred_hours");
    }
    if streak >= 3 {
        unlock("streak_3");
    }
    if streak >= 7 {
        unlock("streak_7");
    }
    let total_chapters: u32 = data.subjects.iter().map(|s| s.chapters_done).sum();
    if total_chapters >= 5 {
        unlock("chapters_5");
    }
    if data.history.iter().any(|h| h.quality_score >= 92 && h.focus_secs >= 1200) {
        unlock("iron_focus");
    }
    if !data.workouts.is_empty() {
        unlock("first_workout");
    }
    let mut w_days: Vec<&str> = data.workouts.iter().map(|w| w.date.as_str()).collect();
    w_days.sort_unstable();
    w_days.dedup();
    if w_days.len() >= 3 {
        unlock("warm_winter");
    }
    if data.workouts.len() >= 10 {
        unlock("iron_body");
    }
    if data
        .progression
        .weekly_goal
        .as_ref()
        .map(|w| w.claimed)
        .unwrap_or(false)
    {
        unlock("promise_kept");
    }
}

pub fn normalize_domain(raw: &str) -> Option<String> {
    let mut s = raw.trim().to_lowercase();
    if s.is_empty() {
        return None;
    }
    if let Some(pos) = s.find("://") {
        s = s[pos + 3..].to_string();
    }
    if let Some(pos) = s.find('/') {
        s = s[..pos].to_string();
    }
    if let Some(pos) = s.find('?') {
        s = s[..pos].to_string();
    }
    if let Some(pos) = s.find('#') {
        s = s[..pos].to_string();
    }
    if let Some(pos) = s.find(':') {
        s = s[..pos].to_string();
    }
    s = s.trim_start_matches("www.").trim_end_matches('.').to_string();
    if s.is_empty() || !s.contains('.') || s.contains(' ') {
        return None;
    }
    Some(s)
}

pub fn normalize_exe(raw: &str) -> String {
    let s = raw.trim().to_lowercase();
    if s.is_empty() {
        return s;
    }
    let file = s
        .rsplit(|c| c == '\\' || c == '/')
        .next()
        .unwrap_or(&s)
        .to_string();
    if file.ends_with(".exe") {
        file
    } else {
        format!("{file}.exe")
    }
}

pub fn domain_matches(host: &str, rule: &str) -> bool {
    let h = host.trim_start_matches("www.").to_lowercase();
    let r = rule.trim_start_matches("www.").to_lowercase();
    h == r || h.ends_with(&format!(".{r}"))
}

pub fn is_adult_domain(host: &str) -> bool {
    const LIST: &[&str] = &[
        "pornhub.com",
        "xvideos.com",
        "xnxx.com",
        "xhamster.com",
        "redtube.com",
        "youporn.com",
        "onlyfans.com",
        "chaturbate.com",
        "stripchat.com",
        "rule34.xxx",
        "nhentai.net",
        "hanime.tv",
    ];
    LIST.iter().any(|r| domain_matches(host, r))
}

pub fn effective_blocked_lists(cfg: &BlocklistConfig) -> (Vec<String>, Vec<String>) {
    let mut apps: Vec<String> = cfg.blocked_apps.iter().map(|a| normalize_exe(a)).collect();
    let mut domains: Vec<String> = cfg
        .blocked_domains
        .iter()
        .filter_map(|d| normalize_domain(d))
        .collect();
    for p in &cfg.packs {
        if p.enabled {
            for a in &p.apps {
                let n = normalize_exe(a);
                if !apps.contains(&n) {
                    apps.push(n);
                }
            }
            for d in &p.domains {
                if let Some(n) = normalize_domain(d) {
                    if !domains.contains(&n) {
                        domains.push(n);
                    }
                }
            }
        }
    }
    (apps, domains)
}

pub fn compute_quality_score(focus_secs: u64, context_switches: u32, blocked_attempts: u32) -> u8 {
    let minutes = (focus_secs as f64 / 60.0).max(1.0);
    let switches_per_10m = (context_switches as f64 / minutes) * 10.0;
    let switch_penalty = (switches_per_10m * 2.8).min(55.0);
    let block_penalty = (blocked_attempts as f64 * 4.5).min(30.0);
    (100.0 - switch_penalty - block_penalty).round().clamp(15.0, 100.0) as u8
}

pub fn compute_session_clocks(
    session: &ActiveSession,
    now: i64,
) -> (u64, Option<u64>, Option<u64>) {
    let phase_elapsed = ((now - session.phase_started_at_ms).max(0) / 1000) as u64;
    let elapsed_focus = match session.phase {
        SessionPhase::Running => session.accumulated_focus_secs + phase_elapsed,
        SessionPhase::Paused | SessionPhase::Break => session.accumulated_focus_secs,
    };
    let remaining = session
        .target_duration_secs
        .map(|target| target.saturating_sub(elapsed_focus));
    let break_remaining = if session.phase == SessionPhase::Break {
        session
            .break_duration_secs
            .map(|dur| dur.saturating_sub(phase_elapsed))
    } else {
        None
    };
    (elapsed_focus, remaining, break_remaining)
}

pub fn compute_streak(data: &PersistedData) -> u32 {
    let mut date: NaiveDate = Local::now().date_naive();
    let mut streak = 0u32;
    let goal_secs = 60u64 * 5;
    for offset in 0..365 {
        let key = date.format("%Y-%m-%d").to_string();
        let secs = data.days.get(&key).map(|d| d.focus_secs).unwrap_or(0);
        if secs >= goal_secs {
            streak += 1;
        } else if offset == 0 {
        } else {
            break;
        }
        date = match date.pred_opt() {
            Some(d) => d,
            None => break,
        };
    }
    streak
}

pub fn ensure_day<'a>(data: &'a mut PersistedData, key: &str) -> &'a mut DayStats {
    data.days.entry(key.to_string()).or_insert_with(|| DayStats {
        date: key.to_string(),
        ..Default::default()
    })
}

pub struct AppRuntime {
    pub data: PersistedData,
    pub tracker: ActiveTrackerState,
    pub shield: Option<ShieldPayload>,
    pub installed_apps: Vec<InstalledAppInfo>,
    pub dirty: bool,
    pub last_saved_ms: i64,
    pub last_blocked_episode_key: Option<String>,
    pub shield_suppress_until_ms: i64,
}

#[derive(Clone)]
pub struct AppState(pub Arc<Mutex<AppRuntime>>);

impl AppState {
    pub fn new() -> Self {
        let data = load_persisted();
        let cached_apps = load_cached_apps();
        Self(Arc::new(Mutex::new(AppRuntime {
            data,
            tracker: ActiveTrackerState {
                exe_name: String::new(),
                window_title: String::new(),
                browser_domain: None,
                browser_url: None,
                browser_readable: true,
                is_idle: false,
                current_quality_score: 100,
                shield_active: false,
                youtube_channel: None,
            },
            shield: None,
            installed_apps: cached_apps,
            dirty: false,
            last_saved_ms: now_ms(),
            last_blocked_episode_key: None,
            shield_suppress_until_ms: 0,
        })))
    }

    pub fn snapshot(&self) -> DashboardSnapshot {
        let rt = self.0.lock().unwrap();
        let now = now_ms();
        let (elapsed, remaining, break_rem) = match &rt.data.active_session {
            Some(s) => compute_session_clocks(s, now),
            None => (0, None, None),
        };
        DashboardSnapshot {
            active_boost_multiplier: active_boost_mult(&rt.data.progression, now),
            data: rt.data.clone(),
            tracker: rt.tracker.clone(),
            shield: rt.shield.clone(),
            session_elapsed_secs: elapsed,
            session_remaining_secs: remaining,
            break_remaining_secs: break_rem,
            streak_days: compute_streak(&rt.data),
            today_key: today_key(),
            server_now_ms: now,
            installed_apps_count: rt.installed_apps.len(),
        }
    }

    pub fn weekday_now() -> u8 {
        Local::now().weekday().num_days_from_sunday() as u8
    }
}
