export type FocusMode = "deep_block" | "open_flow" | "pomodoro";
export type SessionPhase = "running" | "paused" | "break";
export type NavTab = "focus" | "basecamp" | "training" | "schedules" | "stats" | "profile";

export interface PomodoroConfig {
  focus_minutes: number;
  break_minutes: number;
  long_break_minutes: number;
  rounds: number;
}

export interface StudyChannel {
  id: string;
  name: string;
  handle: string;
  subscribers: string;
  avatar_url: string;
}

export interface StudyWebsite {
  domain: string;
  name: string;
}

export interface YouTubeRules {
  block_all: boolean;
  block_shorts: boolean;
  block_homepage: boolean;
  study_mode: boolean;
  allowed_channels: StudyChannel[];
}

export interface BrowserRules {
  block_browsers: boolean;
  block_adult: boolean;
  study_mode: boolean;
  allowed_websites: StudyWebsite[];
}

export interface InstalledAppInfo {
  exe_name: string;
  display_name: string;
  category: string;
  icon_data_url: string;
}

export interface BlockPack {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  domains: string[];
  apps: string[];
}

export interface BlocklistConfig {
  allow_only: boolean;
  blocked_apps: string[];
  blocked_domains: string[];
  allowed_apps: string[];
  allowed_domains: string[];
  youtube: YouTubeRules;
  browsers: BrowserRules;
  packs: BlockPack[];
}

export interface ActiveSession {
  id: string;
  mode: FocusMode;
  phase: SessionPhase;
  started_at_ms: number;
  target_duration_secs: number | null;
  accumulated_focus_secs: number;
  phase_started_at_ms: number;
  break_duration_secs: number | null;
  pomodoro: PomodoroConfig;
  current_round: number;
  breaks_allowed: number;
  break_minutes: number;
  breaks_used: number;
  subject_id: string | null;
  note: string;
  strict: boolean;
  allow_only: boolean;
  schedule_id: string | null;
  blocked_attempts: number;
  context_switches: number;
  pass_until_ms: number | null;
}

export interface ScheduleRule {
  id: string;
  name: string;
  weekdays: number[];
  start_minute: number;
  end_minute: number;
  enabled: boolean;
  strict: boolean;
  allow_only: boolean;
  subject_id: string | null;
}

export interface SubjectGoal {
  id: string;
  name: string;
  color: string;
  weekly_target_hours: number;
  exam_date: string | null;
  chapters_done: number;
  chapters_total: number;
  chapter_names: string[];
}

export interface CompletedSession {
  id: string;
  mode: FocusMode;
  started_at_ms: number;
  ended_at_ms: number;
  focus_secs: number;
  subject_id: string | null;
  note: string;
  blocked_attempts: number;
  context_switches: number;
  quality_score: number;
  xp_earned: number;
}

export interface JournalEntry {
  id: string;
  session_id: string | null;
  subject_id: string | null;
  created_at_ms: number;
  text: string;
}

export interface DailyQuest {
  id: string;
  title: string;
  kind: string;
  target: number;
  progress: number;
  xp_reward: number;
  crystal_reward: number;
  completed: boolean;
}

export interface WeeklyGoal {
  id: string;
  week_key: string;
  title: string;
  kind: string; // "focus_mins" | "workouts" | "chapters"
  target: number;
  progress: number;
  reward_note: string;
  xp_reward: number;
  crystal_reward: number;
  boost_days: number;
  claimed: boolean;
}

export interface WorkoutEntry {
  id: string;
  date: string;
  category: string;
  name: string;
  duration_mins: number;
  sets: number;
  reps: number;
  xp_earned: number;
  created_at_ms: i64ish;
}
type i64ish = number;

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  cost: number;
  emoji: string;
}

export interface RedeemedReward {
  id: string;
  title: string;
  cost: number;
  redeemed_at_ms: number;
}

export interface ProgressionState {
  display_name: string;
  subtitle: string;
  xp: number;
  crystals: number;
  lifetime_focus_secs: number;
  lifetime_sessions: number;
  companion_id: string;
  rpg_enabled: boolean;
  quests_date: string;
  daily_quests: DailyQuest[];
  weekly_goal: WeeklyGoal | null;
  exp_boost_until_ms: number | null;
  exp_boost_multiplier: number;
  unlocked_achievements: string[];
  rewards: RewardItem[];
  redeemed_rewards: RedeemedReward[];
}

export interface DayStats {
  date: string;
  focus_secs: number;
  sessions_count: number;
  blocked_attempts: number;
  app_secs: Record<string, number>;
  domain_secs: Record<string, number>;
  subject_secs: Record<string, number>;
}

export interface AppSettings {
  idle_timeout_minutes: number;
  pause_media_on_block: boolean;
  close_to_tray: boolean;
  start_with_windows: boolean;
  snow_enabled: boolean;
  ui_sounds_enabled: boolean;
  show_focus_stats: boolean;
  focus_bg_id: string;
  focus_bg_dim: number;
  break_pass_minutes: number;
  daily_goal_minutes: number;
  license_key: string | null;
}

export interface PersistedData {
  version: number;
  active_session: ActiveSession | null;
  blocklist: BlocklistConfig;
  schedules: ScheduleRule[];
  subjects: SubjectGoal[];
  history: CompletedSession[];
  journal: JournalEntry[];
  workouts: WorkoutEntry[];
  days: Record<string, DayStats>;
  settings: AppSettings;
  progression: ProgressionState;
  last_schedule_trigger: Record<string, string>;
}

export interface RunningAppInfo {
  exe_name: string;
  display_name: string;
  title: string;
  pid: number;
}

export interface ShieldPayload {
  visible: boolean;
  target_kind: "app" | "domain" | "youtube";
  target_name: string;
  reason: string;
  session_note: string;
  remaining_secs: number | null;
  elapsed_secs: number;
  strict: boolean;
  pass_minutes: number;
  blocked_attempts: number;
  target_hwnd: number;
}

export interface ActiveTrackerState {
  exe_name: string;
  window_title: string;
  browser_domain: string | null;
  browser_url: string | null;
  browser_readable: boolean;
  is_idle: boolean;
  current_quality_score: number;
  shield_active: boolean;
  youtube_channel: string | null;
}

export interface CelebrationEvent {
  kind: string;
  title: string;
  subtitle: string;
  xp_earned: number;
  crystals_earned: number;
  boost_applied: boolean;
  old_level: number;
  new_level: number;
  old_goal_pct: number;
  new_goal_pct: number;
}

export interface DashboardSnapshot {
  data: PersistedData;
  tracker: ActiveTrackerState;
  shield: ShieldPayload | null;
  session_elapsed_secs: number;
  session_remaining_secs: number | null;
  break_remaining_secs: number | null;
  streak_days: number;
  today_key: string;
  server_now_ms: number;
  installed_apps_count: number;
  active_boost_multiplier: number;
}

export function formatClock(totalSecs: number): string {
  const s = Math.max(0, Math.floor(totalSecs));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatDurationShort(totalSecs: number): string {
  const s = Math.max(0, Math.floor(totalSecs));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0) return `${hrs} h ${String(mins).padStart(2, "0")} min`;
  if (mins > 0) return `${mins} min`;
  return `${s} s`;
}

export function formatMinuteOfDay(min: number): string {
  const h24 = Math.floor(min / 60) % 24;
  const m = min % 60;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

export function levelFromXp(xp: number): { level: number; into: number; next: number; title: string } {
  const level = Math.floor(Math.sqrt(xp / 180)) + 1;
  const curBase = (level - 1) * (level - 1) * 180;
  const nextBase = level * level * 180;
  const titles = [
    "E-Rank Initiate",
    "D-Rank Apprentice",
    "C-Rank Scholar",
    "B-Rank Tactician",
    "A-Rank Frostblade",
    "S-Rank Sentinel",
    "Monarch of Focus",
    "Winter Arc Legend",
  ];
  return {
    level,
    into: Math.max(0, xp - curBase),
    next: Math.max(180, nextBase - curBase),
    title: titles[Math.min(titles.length - 1, level - 1)],
  };
}

export function faviconUrl(domain: string, size = 64): string {
  return `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${encodeURIComponent(domain)}&size=${size}`;
}
