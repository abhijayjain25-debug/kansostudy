import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  AppSettings,
  BlocklistConfig,
  CelebrationEvent,
  DashboardSnapshot,
  FocusMode,
  InstalledAppInfo,
  PomodoroConfig,
  RunningAppInfo,
  ScheduleRule,
  ShieldPayload,
  StudyChannel,
  SubjectGoal,
} from "./types";

export const isTauriRuntime = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export const api = {
  getSnapshot: () => invoke<DashboardSnapshot>("get_snapshot"),
  getRunningApps: () => invoke<RunningAppInfo[]>("get_running_apps"),
  getInstalledApps: () => invoke<InstalledAppInfo[]>("get_installed_apps"),
  refreshInstalledApps: () => invoke<InstalledAppInfo[]>("refresh_installed_apps"),
  searchYoutubeChannels: (query: string) =>
    invoke<StudyChannel[]>("search_youtube_channels", { query }),
  getSuggestedChannels: () => invoke<StudyChannel[]>("get_suggested_channels"),
  startSession: (args: {
    mode: FocusMode;
    durationMinutes: number | null;
    pomodoro?: PomodoroConfig;
    breaksAllowed?: number;
    breakMinutes?: number;
    subjectId: string | null;
    note: string;
    strict: boolean;
    allowOnly: boolean;
  }) =>
    invoke<DashboardSnapshot>("start_session", {
      mode: args.mode,
      durationMinutes: args.durationMinutes,
      pomodoro: args.pomodoro ?? null,
      breaksAllowed: args.breaksAllowed ?? 5,
      breakMinutes: args.breakMinutes ?? 15,
      subjectId: args.subjectId,
      note: args.note,
      strict: args.strict,
      allowOnly: args.allowOnly,
    }),
  pauseSession: () => invoke<DashboardSnapshot>("pause_session"),
  resumeSession: () => invoke<DashboardSnapshot>("resume_session"),
  takeBreak: (minutes?: number) =>
    invoke<DashboardSnapshot>("take_break", { minutes: minutes ?? null }),
  endSession: (force = false) => invoke<DashboardSnapshot>("end_session", { force }),
  saveBlocklist: (blocklist: BlocklistConfig) =>
    invoke<DashboardSnapshot>("save_blocklist", { blocklist }),
  saveSchedule: (schedule: ScheduleRule) =>
    invoke<DashboardSnapshot>("save_schedule", { schedule }),
  deleteSchedule: (id: string) => invoke<DashboardSnapshot>("delete_schedule", { id }),
  saveSubject: (subject: SubjectGoal) =>
    invoke<DashboardSnapshot>("save_subject", { subject }),
  deleteSubject: (id: string) => invoke<DashboardSnapshot>("delete_subject", { id }),
  importSyllabus: (args: { subjectName: string; color: string; rawLines: string }) =>
    invoke<DashboardSnapshot>("import_syllabus", {
      subjectName: args.subjectName,
      color: args.color,
      rawLines: args.rawLines,
    }),
  logWorkout: (args: {
    category: string;
    name: string;
    durationMins: number;
    sets: number;
    reps: number;
  }) =>
    invoke<DashboardSnapshot>("log_workout", {
      category: args.category,
      name: args.name,
      durationMins: args.durationMins,
      sets: args.sets,
      reps: args.reps,
    }),
  deleteWorkout: (id: string) => invoke<DashboardSnapshot>("delete_workout", { id }),
  setWeeklyGoal: (args: {
    title: string;
    kind: string;
    target: number;
    rewardNote: string;
  }) =>
    invoke<DashboardSnapshot>("set_weekly_goal", {
      title: args.title,
      kind: args.kind,
      target: args.target,
      rewardNote: args.rewardNote,
    }),
  claimWeeklyGoal: () => invoke<DashboardSnapshot>("claim_weekly_goal"),
  addReward: (args: { title: string; description: string; cost: number; emoji: string }) =>
    invoke<DashboardSnapshot>("add_reward", args),
  redeemReward: (id: string) => invoke<DashboardSnapshot>("redeem_reward", { id }),
  updateProgression: (args: {
    displayName?: string;
    subtitle?: string;
    companionId?: string;
    rpgEnabled?: boolean;
  }) =>
    invoke<DashboardSnapshot>("update_progression", {
      displayName: args.displayName ?? null,
      subtitle: args.subtitle ?? null,
      companionId: args.companionId ?? null,
      rpgEnabled: args.rpgEnabled ?? null,
    }),
  addJournalNote: (args: {
    text: string;
    subjectId: string | null;
    sessionId: string | null;
  }) =>
    invoke<DashboardSnapshot>("add_journal_note", {
      text: args.text,
      subjectId: args.subjectId,
      sessionId: args.sessionId,
    }),
  saveSettings: (settings: AppSettings) =>
    invoke<DashboardSnapshot>("save_settings", { settings }),
  shieldReturnToWork: () => invoke<void>("shield_return_to_work"),
  shieldCloseTab: () => invoke<void>("shield_close_tab"),
  shieldGoBack: () => invoke<void>("shield_go_back"),
  shieldGrantPass: () => invoke<void>("shield_grant_pass"),
  quitApp: () => invoke<void>("quit_app"),
  exportDataJson: () => invoke<string>("export_data_json"),
  onSnapshot: (cb: (snap: DashboardSnapshot) => void) =>
    listen<DashboardSnapshot>("kanso://snapshot", (ev) => cb(ev.payload)),
  onShield: (cb: (payload: ShieldPayload | null) => void) =>
    listen<ShieldPayload | null>("kanso://shield", (ev) => cb(ev.payload)),
  onCelebrate: (cb: (ev: CelebrationEvent) => void) =>
    listen<CelebrationEvent>("kanso://celebrate", (ev) => cb(ev.payload)),
};
