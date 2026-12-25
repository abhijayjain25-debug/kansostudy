use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum FocusMode {
    DeepBlock,
    OpenFlow,
    Pomodoro,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SessionPhase {
    Running,
    Paused,
    Break,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PomodoroConfig {
    pub focus_minutes: u32,
    pub break_minutes: u32,
    pub long_break_minutes: u32,
    pub rounds: u32,
}

impl Default for PomodoroConfig {
    fn default() -> Self {
        Self {
            focus_minutes: 25,
            break_minutes: 5,
            long_break_minutes: 15,
            rounds: 4,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StudyChannel {
    pub id: String,
    pub name: String,
    pub handle: String,
    pub subscribers: String,
    pub avatar_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StudyWebsite {
    pub domain: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct YouTubeRules {
    pub block_all: bool,
    pub block_shorts: bool,
    pub block_homepage: bool,
    pub study_mode: bool,
    pub allowed_channels: Vec<StudyChannel>,
}

impl Default for YouTubeRules {
    fn default() -> Self {
        Self {
            block_all: false,
            block_shorts: true,
            block_homepage: false,
            study_mode: false,
            allowed_channels: vec![
                StudyChannel {
                    id: "UCYO_jab_esuFRV4b17AJtAw".into(),
                    name: "3Blue1Brown".into(),
                    handle: "@3blue1brown".into(),
                    subscribers: "7M subscribers".into(),
                    avatar_url: String::new(),
                },
                StudyChannel {
                    id: "UCEBb1b_L6zDS3xTUrIALZOw".into(),
                    name: "MIT OpenCourseWare".into(),
                    handle: "@mitocw".into(),
                    subscribers: "5.5M subscribers".into(),
                    avatar_url: String::new(),
                },
                StudyChannel {
                    id: "UCiGyWN6DEbnj2alu7iapuKQ".into(),
                    name: "Physics Wallah - Alakh Pandey".into(),
                    handle: "@PhysicsWallah".into(),
                    subscribers: "12M subscribers".into(),
                    avatar_url: String::new(),
                },
            ],
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BrowserRules {
    pub block_browsers: bool,
    pub block_adult: bool,
    pub study_mode: bool,
    pub allowed_websites: Vec<StudyWebsite>,
}

impl Default for BrowserRules {
    fn default() -> Self {
        Self {
            block_browsers: false,
            block_adult: false,
            study_mode: false,
            allowed_websites: vec![
                StudyWebsite {
                    domain: "wikipedia.org".into(),
                    name: "Wikipedia".into(),
                },
                StudyWebsite {
                    domain: "khanacademy.org".into(),
                    name: "Khan Academy".into(),
                },
            ],
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InstalledAppInfo {
    pub exe_name: String,
    pub display_name: String,
    pub category: String,
    #[serde(default)]
    pub icon_data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BlockPack {
    pub id: String,
    pub name: String,
    pub description: String,
    pub enabled: bool,
    pub domains: Vec<String>,
    pub apps: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BlocklistConfig {
    pub allow_only: bool,
    pub blocked_apps: Vec<String>,
    pub blocked_domains: Vec<String>,
    pub allowed_apps: Vec<String>,
    pub allowed_domains: Vec<String>,
    #[serde(default)]
    pub youtube: YouTubeRules,
    #[serde(default)]
    pub browsers: BrowserRules,
    pub packs: Vec<BlockPack>,
}

impl Default for BlocklistConfig {
    fn default() -> Self {
        Self {
            allow_only: false,
            blocked_apps: vec![
                "discord.exe".into(),
                "steam.exe".into(),
                "epicgameslauncher.exe".into(),
            ],
            blocked_domains: vec![
                "reddit.com".into(),
                "instagram.com".into(),
                "x.com".into(),
                "netflix.com".into(),
            ],
            allowed_apps: vec![
                "code.exe".into(),
                "cursor.exe".into(),
                "notion.exe".into(),
                "obsidian.exe".into(),
                "windowsterminal.exe".into(),
                "acrobat.exe".into(),
                "onenote.exe".into(),
            ],
            allowed_domains: vec![
                "github.com".into(),
                "stackoverflow.com".into(),
                "developer.mozilla.org".into(),
                "wikipedia.org".into(),
                "docs.google.com".into(),
                "scholar.google.com".into(),
                "arxiv.org".into(),
                "khanacademy.org".into(),
                "coursera.org".into(),
            ],
            youtube: YouTubeRules::default(),
            browsers: BrowserRules::default(),
            packs: vec![],
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActiveSession {
    pub id: String,
    pub mode: FocusMode,
    pub phase: SessionPhase,
    pub started_at_ms: i64,
    pub target_duration_secs: Option<u64>,
    pub accumulated_focus_secs: u64,
    pub phase_started_at_ms: i64,
    pub break_duration_secs: Option<u64>,
    pub pomodoro: PomodoroConfig,
    pub current_round: u32,
    #[serde(default = "default_breaks_allowed")]
    pub breaks_allowed: u32,
    #[serde(default = "default_break_minutes")]
    pub break_minutes: u32,
    #[serde(default)]
    pub breaks_used: u32,
    pub subject_id: Option<String>,
    pub note: String,
    pub strict: bool,
    pub allow_only: bool,
    pub schedule_id: Option<String>,
    pub blocked_attempts: u32,
    pub context_switches: u32,
    pub pass_until_ms: Option<i64>,
}

fn default_breaks_allowed() -> u32 {
    5
}
fn default_break_minutes() -> u32 {
    15
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScheduleRule {
    pub id: String,
    pub name: String,
    pub weekdays: Vec<u8>,
    pub start_minute: u16,
    pub end_minute: u16,
    pub enabled: bool,
    pub strict: bool,
    pub allow_only: bool,
    pub subject_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SubjectGoal {
    pub id: String,
    pub name: String,
    pub color: String,
    pub weekly_target_hours: f32,
    pub exam_date: Option<String>,
    pub chapters_done: u32,
    pub chapters_total: u32,
    #[serde(default)]
    pub chapter_names: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompletedSession {
    pub id: String,
    pub mode: FocusMode,
    pub started_at_ms: i64,
    pub ended_at_ms: i64,
    pub focus_secs: u64,
    pub subject_id: Option<String>,
    pub note: String,
    pub blocked_attempts: u32,
    pub context_switches: u32,
    pub quality_score: u8,
    #[serde(default)]
    pub xp_earned: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JournalEntry {
    pub id: String,
    pub session_id: Option<String>,
    pub subject_id: Option<String>,
    pub created_at_ms: i64,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyQuest {
    pub id: String,
    pub title: String,
    pub kind: String, // "focus_mins" | "sessions" | "chapters" | "workouts"
    pub target: u32,
    pub progress: u32,
    pub xp_reward: u64,
    pub crystal_reward: u64,
    pub completed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WeeklyGoal {
    pub id: String,
    pub week_key: String,
    pub title: String,
    pub kind: String, // "focus_hours" | "workouts" | "chapters"
    pub target: u32,
    pub progress: u32,
    pub reward_note: String,
    pub xp_reward: u64,
    pub crystal_reward: u64,
    pub boost_days: u32,
    pub claimed: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorkoutEntry {
    pub id: String,
    pub date: String,
    pub category: String, // "Calisthenics" | "Weights" | "Cardio" | "Mobility" | "Core"
    pub name: String,
    pub duration_mins: u32,
    pub sets: u32,
    pub reps: u32,
    pub xp_earned: u64,
    pub created_at_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RewardItem {
    pub id: String,
    pub title: String,
    pub description: String,
    pub cost: u64,
    pub emoji: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RedeemedReward {
    pub id: String,
    pub title: String,
    pub cost: u64,
    pub redeemed_at_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProgressionState {
    pub display_name: String,
    pub subtitle: String,
    pub xp: u64,
    pub crystals: u64,
    pub lifetime_focus_secs: u64,
    pub lifetime_sessions: u64,
    pub companion_id: String, // "kuro" | "yuki" | "sora"
    pub rpg_enabled: bool,
    pub quests_date: String,
    pub daily_quests: Vec<DailyQuest>,
    #[serde(default)]
    pub weekly_goal: Option<WeeklyGoal>,
    #[serde(default)]
    pub exp_boost_until_ms: Option<i64>,
    #[serde(default = "default_boost_mult")]
    pub exp_boost_multiplier: f32,
    pub unlocked_achievements: Vec<String>,
    #[serde(default = "default_rewards")]
    pub rewards: Vec<RewardItem>,
    #[serde(default)]
    pub redeemed_rewards: Vec<RedeemedReward>,
}

fn default_boost_mult() -> f32 {
    1.0
}

pub fn default_rewards() -> Vec<RewardItem> {
    vec![
        RewardItem {
            id: "rew-break".into(),
            title: "Extra 10-min breather".into(),
            description: "Step outside or stretch past your normal break.".into(),
            cost: 20,
            emoji: "☕".into(),
        },
        RewardItem {
            id: "rew-snack".into(),
            title: "Comfort pick".into(),
            description: "Your favorite snack or drink as a deliberate reward.".into(),
            cost: 45,
            emoji: "🍵".into(),
        },
        RewardItem {
            id: "rew-episode".into(),
            title: "One episode, guilt-free".into(),
            description: "30–40 min of an anime or show with a clean stop time.".into(),
            cost: 60,
            emoji: "🎬".into(),
        },
        RewardItem {
            id: "rew-evening".into(),
            title: "Slow evening".into(),
            description: "One full hour of zero-guilt downtime after work.".into(),
            cost: 100,
            emoji: "🌙".into(),
        },
        RewardItem {
            id: "rew-sidequest".into(),
            title: "Weekend side quest".into(),
            description: "A movie, outing, or hobby session you actually planned.".into(),
            cost: 160,
            emoji: "✦".into(),
        },
    ]
}

impl Default for ProgressionState {
    fn default() -> Self {
        Self {
            display_name: "Hunter".into(),
            subtitle: "Winter Arc · Season 01".into(),
            xp: 0,
            crystals: 30,
            lifetime_focus_secs: 0,
            lifetime_sessions: 0,
            companion_id: "kuro".into(),
            rpg_enabled: true,
            quests_date: String::new(),
            daily_quests: vec![],
            weekly_goal: None,
            exp_boost_until_ms: None,
            exp_boost_multiplier: 1.0,
            unlocked_achievements: vec![],
            rewards: default_rewards(),
            redeemed_rewards: vec![],
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DayStats {
    pub date: String,
    pub focus_secs: u64,
    pub sessions_count: u32,
    pub blocked_attempts: u32,
    pub app_secs: HashMap<String, u64>,
    pub domain_secs: HashMap<String, u64>,
    pub subject_secs: HashMap<String, u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub idle_timeout_minutes: u32,
    pub pause_media_on_block: bool,
    pub close_to_tray: bool,
    #[serde(default)]
    pub start_with_windows: bool,
    #[serde(default = "default_true")]
    pub snow_enabled: bool,
    #[serde(default = "default_true")]
    pub ui_sounds_enabled: bool,
    #[serde(default = "default_true")]
    pub show_focus_stats: bool,
    #[serde(default = "default_bg_id")]
    pub focus_bg_id: String,
    #[serde(default = "default_bg_dim")]
    pub focus_bg_dim: u8,
    pub break_pass_minutes: u32,
    pub daily_goal_minutes: u32,
    pub license_key: Option<String>,
}

fn default_true() -> bool {
    true
}
fn default_bg_id() -> String {
    "aurora".into()
}
fn default_bg_dim() -> u8 {
    62
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            idle_timeout_minutes: 5,
            pause_media_on_block: true,
            close_to_tray: true,
            start_with_windows: false,
            snow_enabled: true,
            ui_sounds_enabled: true,
            show_focus_stats: true,
            focus_bg_id: "aurora".into(),
            focus_bg_dim: 62,
            break_pass_minutes: 5,
            daily_goal_minutes: 180,
            license_key: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PersistedData {
    pub version: u32,
    pub active_session: Option<ActiveSession>,
    pub blocklist: BlocklistConfig,
    pub schedules: Vec<ScheduleRule>,
    pub subjects: Vec<SubjectGoal>,
    pub history: Vec<CompletedSession>,
    pub journal: Vec<JournalEntry>,
    #[serde(default)]
    pub workouts: Vec<WorkoutEntry>,
    pub days: HashMap<String, DayStats>,
    pub settings: AppSettings,
    #[serde(default)]
    pub progression: ProgressionState,
    pub last_schedule_trigger: HashMap<String, String>,
}

impl Default for PersistedData {
    fn default() -> Self {
        Self {
            version: 3,
            active_session: None,
            blocklist: BlocklistConfig::default(),
            schedules: vec![
                ScheduleRule {
                    id: "sched-morning".into(),
                    name: "Morning Deep Work".into(),
                    weekdays: vec![1, 2, 3, 4, 5],
                    start_minute: 9 * 60,
                    end_minute: 11 * 60 + 30,
                    enabled: false,
                    strict: false,
                    allow_only: false,
                    subject_id: Some("subj-core".into()),
                },
                ScheduleRule {
                    id: "sched-evening".into(),
                    name: "Night Wind-Down".into(),
                    weekdays: vec![0, 1, 2, 3, 4, 5, 6],
                    start_minute: 22 * 60 + 30,
                    end_minute: 6 * 60,
                    enabled: false,
                    strict: false,
                    allow_only: false,
                    subject_id: None,
                },
            ],
            subjects: vec![
                SubjectGoal {
                    id: "subj-core".into(),
                    name: "Study".into(),
                    color: "#8CD2FF".into(),
                    weekly_target_hours: 12.0,
                    exam_date: None,
                    chapters_done: 0,
                    chapters_total: 12,
                    chapter_names: vec![],
                },
                SubjectGoal {
                    id: "subj-practice".into(),
                    name: "Practice".into(),
                    color: "#7CE0C3".into(),
                    weekly_target_hours: 8.0,
                    exam_date: None,
                    chapters_done: 0,
                    chapters_total: 10,
                    chapter_names: vec![],
                },
                SubjectGoal {
                    id: "subj-reading".into(),
                    name: "Reading".into(),
                    color: "#A7B8FF".into(),
                    weekly_target_hours: 4.0,
                    exam_date: None,
                    chapters_done: 0,
                    chapters_total: 8,
                    chapter_names: vec![],
                },
            ],
            history: vec![],
            journal: vec![],
            workouts: vec![],
            days: HashMap::new(),
            settings: AppSettings::default(),
            progression: ProgressionState::default(),
            last_schedule_trigger: HashMap::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RunningAppInfo {
    pub exe_name: String,
    pub display_name: String,
    pub title: String,
    pub pid: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShieldPayload {
    pub visible: bool,
    pub target_kind: String, // "app" | "domain" | "youtube"
    pub target_name: String,
    pub reason: String,
    pub session_note: String,
    pub remaining_secs: Option<u64>,
    pub elapsed_secs: u64,
    pub strict: bool,
    pub pass_minutes: u32,
    pub blocked_attempts: u32,
    pub target_hwnd: isize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActiveTrackerState {
    pub exe_name: String,
    pub window_title: String,
    pub browser_domain: Option<String>,
    pub browser_url: Option<String>,
    pub browser_readable: bool,
    pub is_idle: bool,
    pub current_quality_score: u8,
    pub shield_active: bool,
    pub youtube_channel: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CelebrationEvent {
    pub kind: String, // "session" | "workout" | "weekly_goal" | "chapter"
    pub title: String,
    pub subtitle: String,
    pub xp_earned: u64,
    pub crystals_earned: u64,
    pub boost_applied: bool,
    pub old_level: u32,
    pub new_level: u32,
    pub old_goal_pct: u32,
    pub new_goal_pct: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DashboardSnapshot {
    pub data: PersistedData,
    pub tracker: ActiveTrackerState,
    pub shield: Option<ShieldPayload>,
    pub session_elapsed_secs: u64,
    pub session_remaining_secs: Option<u64>,
    pub break_remaining_secs: Option<u64>,
    pub streak_days: u32,
    pub today_key: String,
    pub server_now_ms: i64,
    pub installed_apps_count: usize,
    pub active_boost_multiplier: f32,
}
