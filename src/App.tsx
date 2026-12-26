import React, { useEffect, useState } from "react";
import { api, isTauriRuntime } from "./api";
import { SoundLevels, soundEngine } from "./audio";
import { CelebrationModal } from "./components/CelebrationModal";
import kansoLogo from "../src-tauri/icons/128x128@2x.png";
import { Snowfall } from "./components/Snowfall";
import { TitleBar } from "./components/TitleBar";
import { BasecampPage } from "./pages/BasecampPage";
import { FocusPage } from "./pages/FocusPage";
import { LedgerPage } from "./pages/LedgerPage";
import { ProfilePage } from "./pages/ProfilePage";
import { RhythmPage } from "./pages/RhythmPage";
import { ShieldOverlay } from "./pages/ShieldOverlay";
import { TrainingPage } from "./pages/TrainingPage";
import {
  AppSettings,
  BlocklistConfig,
  CelebrationEvent,
  DashboardSnapshot,
  FocusMode,
  InstalledAppInfo,
  NavTab,
  PomodoroConfig,
  ScheduleRule,
  SubjectGoal,
} from "./types";

const MOCK_SNAPSHOT: DashboardSnapshot = {
  data: {
    version: 3,
    active_session: null,
    blocklist: {
      allow_only: false,
      blocked_apps: ["discord.exe", "steam.exe"],
      blocked_domains: ["reddit.com", "instagram.com", "x.com", "netflix.com"],
      allowed_apps: ["code.exe"],
      allowed_domains: ["github.com"],
      youtube: {
        block_all: false,
        block_shorts: true,
        block_homepage: false,
        study_mode: true,
        allowed_channels: [],
      },
      browsers: {
        block_browsers: false,
        block_adult: false,
        study_mode: false,
        allowed_websites: [{ domain: "wikipedia.org", name: "Wikipedia" }],
      },
      packs: [],
    },
    schedules: [],
    subjects: [
      {
        id: "subj-core",
        name: "Study",
        color: "#8CD2FF",
        weekly_target_hours: 12,
        exam_date: null,
        chapters_done: 2,
        chapters_total: 12,
        chapter_names: [],
      },
    ],
    history: [],
    journal: [],
    workouts: [],
    days: {},
    settings: {
      idle_timeout_minutes: 5,
      pause_media_on_block: true,
      close_to_tray: true,
      start_with_windows: false,
      snow_enabled: true,
      ui_sounds_enabled: true,
      show_focus_stats: true,
      focus_bg_id: "aurora",
      focus_bg_dim: 62,
      break_pass_minutes: 5,
      daily_goal_minutes: 180,
      license_key: null,
    },
    progression: {
      display_name: "Hunter",
      subtitle: "Winter Arc · Season 01",
      xp: 0,
      crystals: 30,
      lifetime_focus_secs: 0,
      lifetime_sessions: 0,
      companion_id: "kuro",
      rpg_enabled: true,
      quests_date: new Date().toISOString().slice(0, 10),
      daily_quests: [],
      weekly_goal: null,
      exp_boost_until_ms: null,
      exp_boost_multiplier: 1.0,
      unlocked_achievements: [],
      rewards: [],
      redeemed_rewards: [],
    },
    last_schedule_trigger: {},
  },
  tracker: {
    exe_name: "chrome.exe",
    window_title: "",
    browser_domain: null,
    browser_url: null,
    browser_readable: true,
    is_idle: false,
    current_quality_score: 100,
    shield_active: false,
    youtube_channel: null,
  },
  shield: null,
  session_elapsed_secs: 0,
  session_remaining_secs: null,
  break_remaining_secs: null,
  streak_days: 0,
  today_key: new Date().toISOString().slice(0, 10),
  server_now_ms: Date.now(),
  installed_apps_count: 0,
  active_boost_multiplier: 1.0,
};

function MainShell() {
  const [tab, setTab] = useState<NavTab>("focus");
  const [snapshot, setSnapshot] = useState<DashboardSnapshot>(MOCK_SNAPSHOT);
  const [installedApps, setInstalledApps] = useState<InstalledAppInfo[]>([]);
  const [soundOn, setSoundOn] = useState(false);
  const [levels, setLevels] = useState<SoundLevels>({ brown: 0.65, rain: 0.38, drone: 0.22 });
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [customBg, setCustomBg] = useState<string | null>(() => {
    try {
      return localStorage.getItem("kanso_custom_bg");
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 980);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    soundEngine.updateAmbient(soundOn, levels);
  }, [soundOn, levels]);

  useEffect(() => {
    soundEngine.uiEnabled = snapshot.data.settings.ui_sounds_enabled;
  }, [snapshot.data.settings.ui_sounds_enabled]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unSnap: (() => void) | undefined;
    let unCeleb: (() => void) | undefined;
    void api.getSnapshot().then(setSnapshot);
    void api.getInstalledApps().then(setInstalledApps);
    void api.onSnapshot(setSnapshot).then((fn) => {
      unSnap = fn;
    });
    void api.onCelebrate((ev) => setCelebration(ev)).then((fn) => {
      unCeleb = fn;
    });
    return () => {
      if (unSnap) unSnap();
      if (unCeleb) unCeleb();
    };
  }, []);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    if (snapshot.installed_apps_count > 0 && installedApps.length !== snapshot.installed_apps_count) {
      void api.getInstalledApps().then(setInstalledApps);
    }
  }, [snapshot.installed_apps_count, installedApps.length]);

  const handleChangeCustomBg = (dataUrl: string | null) => {
    setCustomBg(dataUrl);
    try {
      if (dataUrl) localStorage.setItem("kanso_custom_bg", dataUrl);
      else localStorage.removeItem("kanso_custom_bg");
    } catch {}
  };

  const refreshApps = async () => {
    if (!isTauriRuntime()) return;
    setInstalledApps(await api.refreshInstalledApps());
  };

  const handleSaveSettings = async (settings: AppSettings) => {
    if (!isTauriRuntime()) {
      setSnapshot((prev) => ({ ...prev, data: { ...prev.data, settings } }));
      return;
    }
    setSnapshot(await api.saveSettings(settings));
  };

  const handleSaveBlocklist = async (bl: BlocklistConfig) => {
    if (!isTauriRuntime()) {
      setSnapshot((prev) => ({ ...prev, data: { ...prev.data, blocklist: bl } }));
      return;
    }
    setSnapshot(await api.saveBlocklist(bl));
  };

  const handleStart = async (args: {
    mode: FocusMode;
    durationMinutes: number | null;
    pomodoro: PomodoroConfig;
    breaksAllowed: number;
    breakMinutes: number;
    subjectId: string | null;
    note: string;
    strict: boolean;
    allowOnly: boolean;
  }) => {
    if (!isTauriRuntime()) return;
    setSnapshot(await api.startSession(args));
  };

  const handleSaveSchedule = async (rule: ScheduleRule) => {
    if (!isTauriRuntime()) return;
    setSnapshot(await api.saveSchedule(rule));
  };
  const handleDeleteSchedule = async (id: string) => {
    if (!isTauriRuntime()) return;
    setSnapshot(await api.deleteSchedule(id));
  };
  const handleSaveSubject = async (subject: SubjectGoal) => {
    if (!isTauriRuntime()) return;
    setSnapshot(await api.saveSubject(subject));
  };
  const handleDeleteSubject = async (id: string) => {
    if (!isTauriRuntime()) return;
    setSnapshot(await api.deleteSubject(id));
  };
  const handleImportSyllabus = async (args: { subjectName: string; color: string; rawLines: string }) => {
    if (!isTauriRuntime()) return;
    setSnapshot(await api.importSyllabus(args));
  };
  const handleUpdateProgression = async (args: {
    displayName?: string;
    subtitle?: string;
    companionId?: string;
    rpgEnabled?: boolean;
  }) => {
    if (!isTauriRuntime()) return;
    setSnapshot(await api.updateProgression(args));
  };

  return (
    <div className="h-screen w-screen flex flex-col winter-canvas overflow-hidden relative">
      <Snowfall enabled={snapshot.data.settings.snow_enabled} />

      <TitleBar
        activeTab={tab}
        onSelectTab={setTab}
        displayName={snapshot.data.progression.display_name}
        rpgEnabled={snapshot.data.progression.rpg_enabled}
        snowEnabled={snapshot.data.settings.snow_enabled}
        uiSoundsEnabled={snapshot.data.settings.ui_sounds_enabled}
        boostMult={snapshot.active_boost_multiplier}
        onToggleSnow={() =>
          void handleSaveSettings({
            ...snapshot.data.settings,
            snow_enabled: !snapshot.data.settings.snow_enabled,
          })
        }
        onToggleUiSounds={() =>
          void handleSaveSettings({
            ...snapshot.data.settings,
            ui_sounds_enabled: !snapshot.data.settings.ui_sounds_enabled,
          })
        }
      />

      <main className="flex-1 min-h-0 overflow-hidden relative z-10">
        <div key={tab} className="h-full w-full animate-page-in">
          {tab === "focus" && (
            <FocusPage
              snapshot={snapshot}
              installedApps={installedApps}
              soundOn={soundOn}
              levels={levels}
              customBg={customBg}
              onChangeCustomBg={handleChangeCustomBg}
              onToggleSound={() => setSoundOn((v) => !v)}
              onChangeLevels={setLevels}
              onSaveBlocklist={handleSaveBlocklist}
              onSaveSettings={handleSaveSettings}
              onRefreshApps={() => void refreshApps()}
              onStart={handleStart}
              onPause={() => isTauriRuntime() && void api.pauseSession().then(setSnapshot)}
              onResume={() => isTauriRuntime() && void api.resumeSession().then(setSnapshot)}
              onTakeBreak={(m) => isTauriRuntime() && void api.takeBreak(m).then(setSnapshot)}
              onEnd={(f) => isTauriRuntime() && void api.endSession(f).then(setSnapshot)}
            />
          )}
          {tab === "basecamp" && (
            <BasecampPage
              snapshot={snapshot}
              onSelectCompanion={(id) => void handleUpdateProgression({ companionId: id })}
              onImportSyllabus={handleImportSyllabus}
              onSetWeeklyGoal={(args) => isTauriRuntime() && void api.setWeeklyGoal(args).then(setSnapshot)}
              onClaimWeeklyGoal={() => isTauriRuntime() && void api.claimWeeklyGoal().then(setSnapshot)}
              onRedeemReward={(id) => isTauriRuntime() && void api.redeemReward(id).then(setSnapshot)}
              onOpenFocus={() => setTab("focus")}
            />
          )}
          {tab === "training" && (
            <TrainingPage
              snapshot={snapshot}
              onLogWorkout={(args) => isTauriRuntime() && void api.logWorkout(args).then(setSnapshot)}
              onDeleteWorkout={(id) => isTauriRuntime() && void api.deleteWorkout(id).then(setSnapshot)}
            />
          )}
          {tab === "schedules" && (
            <RhythmPage
              snapshot={snapshot}
              onSaveSchedule={handleSaveSchedule}
              onDeleteSchedule={handleDeleteSchedule}
            />
          )}
          {tab === "stats" && (
            <LedgerPage
              snapshot={snapshot}
              onSaveSubject={handleSaveSubject}
              onDeleteSubject={handleDeleteSubject}
            />
          )}
          {tab === "profile" && (
            <ProfilePage
              snapshot={snapshot}
              onSaveSettings={handleSaveSettings}
              onUpdateProgression={handleUpdateProgression}
              onRefreshApps={() => void refreshApps()}
            />
          )}
        </div>
      </main>

      <CelebrationModal event={celebration} onClose={() => setCelebration(null)} />

      {/* Sleek opening arrival animation */}
      {showSplash && (
        <div className="splash-overlay fixed inset-0 z-[100] flex flex-col items-center justify-center pointer-events-none winter-canvas">
          <div className="splash-logo flex flex-col items-center gap-4">
            <img
              src={kansoLogo}
              alt="Kanso"
              className="w-20 h-20 rounded-2xl"
              style={{ boxShadow: "0 0 60px rgba(140,210,255,0.42)" }}
            />
            <div className="font-display font-bold tracking-[0.26em] text-sm text-[#CCEBF9] uppercase">
              Kanso
            </div>
            <div className="w-36 h-[2px] rounded-full bg-white/10 overflow-hidden mt-1">
              <div
                className="splash-line h-full w-full rounded-full"
                style={{ background: "linear-gradient(90deg, #8CD2FF, #7CE0C3)" }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const isShield =
    typeof window !== "undefined" && window.location.hash.startsWith("#/shield");
  return isShield ? <ShieldOverlay /> : <MainShell />;
}
