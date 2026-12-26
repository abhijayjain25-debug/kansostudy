import React, { useEffect, useRef, useState } from "react";
import {
  BarChart2,
  ChevronDown,
  Coffee,
  Flame,
  Headphones,
  Image as ImageIcon,
  Lock,
  Pause,
  Play,
  Plus,
  Sparkles,
  Square,
  Upload,
} from "lucide-react";
import bgTokyoRain from "../assets/bg-tokyo-rain.jpg";
import winterHero from "../assets/winter-hero.jpg";
import { SoundLevels, soundEngine } from "../audio";
import { AnimatedBackground } from "../components/AnimatedBackground";
import { BlockPopover } from "../components/BlockPopover";
import { BrandIcon } from "../components/BrandIcon";
import { CompanionAvatar } from "../components/CompanionAvatar";
import {
  AppSettings,
  BlocklistConfig,
  DashboardSnapshot,
  FocusMode,
  InstalledAppInfo,
  PomodoroConfig,
  formatClock,
  formatDurationShort,
  levelFromXp,
} from "../types";

interface FocusPageProps {
  snapshot: DashboardSnapshot;
  installedApps: InstalledAppInfo[];
  soundOn: boolean;
  levels: SoundLevels;
  customBg: string | null;
  onChangeCustomBg: (dataUrl: string | null) => void;
  onToggleSound: () => void;
  onChangeLevels: (l: SoundLevels) => void;
  onSaveBlocklist: (bl: BlocklistConfig) => void;
  onSaveSettings: (s: AppSettings) => void;
  onRefreshApps: () => void;
  onStart: (args: {
    mode: FocusMode;
    durationMinutes: number | null;
    pomodoro: PomodoroConfig;
    breaksAllowed: number;
    breakMinutes: number;
    subjectId: string | null;
    note: string;
    strict: boolean;
    allowOnly: boolean;
  }) => void;
  onPause: () => void;
  onResume: () => void;
  onTakeBreak: (mins?: number) => void;
  onEnd: (force?: boolean) => void;
}

const BACKGROUNDS = [
  { id: "aurora", label: "Midnight Aurora (Static)" },
  { id: "anim_aurora", label: "Northern Lights (Animated)" },
  { id: "anim_rain", label: "Falling Rain (Animated)" },
  { id: "anim_stars", label: "Starfield Sky (Animated)" },
  { id: "rain_city", label: "Rainy Night Window" },
  { id: "winter_cabin", label: "Snowy Cabin" },
  { id: "obsidian", label: "Pure Obsidian" },
];

export const FocusPage: React.FC<FocusPageProps> = ({
  snapshot,
  installedApps,
  soundOn,
  levels,
  customBg,
  onChangeCustomBg,
  onToggleSound,
  onChangeLevels,
  onSaveBlocklist,
  onSaveSettings,
  onRefreshApps,
  onStart,
  onPause,
  onResume,
  onTakeBreak,
  onEnd,
}) => {
  const session = snapshot.data.active_session;
  const bl = snapshot.data.blocklist;
  const subjects = snapshot.data.subjects;
  const prog = snapshot.data.progression;
  const settings = snapshot.data.settings;

  const [mode, setMode] = useState<FocusMode>("deep_block");
  const [minutes, setMinutes] = useState(25);
  const [customDraft, setCustomDraft] = useState("75");
  const [customError, setCustomError] = useState<string | null>(null);
  const [pomoPreset, setPomoPreset] = useState<0 | 1 | 2>(0);
  const [longBreak, setLongBreak] = useState(30);
  const [rounds, setRounds] = useState(4);
  const [breaksAllowed, setBreaksAllowed] = useState(5);
  const [breakMins, setBreakMins] = useState(15);
  const [subjectIdx, setSubjectIdx] = useState(0);
  const [strict, setStrict] = useState(true);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<
    "breaks" | "long" | "rounds" | "sound" | "bg" | "custom" | null
  >(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  // Smooth local slider state so brightness drag NEVER glitches against IPC snapshots!
  const [dimDraft, setDimDraft] = useState<number>(settings.focus_bg_dim ?? 62);
  const [isDraggingDim, setIsDraggingDim] = useState(false);
  const [isDraggingDial, setIsDraggingDial] = useState(false);
  const [isSlidingTimer, setIsSlidingTimer] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const dialRef = useRef<HTMLDivElement | null>(null);

  // Exact 1-second aligned clock (ZERO 2-3s skipping, 60x lighter than 60fps React re-renders!)
  const clockOffsetRef = useRef<number>(snapshot.server_now_ms - Date.now());
  const [liveNowMs, setLiveNowMs] = useState<number>(snapshot.server_now_ms);

  useEffect(() => {
    clockOffsetRef.current = snapshot.server_now_ms - Date.now();
    setLiveNowMs(snapshot.server_now_ms);
  }, [snapshot.server_now_ms]);

  useEffect(() => {
    if (!isDraggingDim) {
      setDimDraft(settings.focus_bg_dim ?? 62);
    }
  }, [settings.focus_bg_dim, isDraggingDim]);

  // Escape key closes any open popover or custom timer dialog cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setPopoverOpen(false);
        setConfirmEnd(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const commitDim = (val: number) => {
    setIsDraggingDim(false);
    setDimDraft(val);
    onSaveSettings({ ...settings, focus_bg_dim: val });
  };

  const pomoPresets: [number, number][] = [
    [25, 5],
    [50, 10],
    [90, 20],
  ];
  const [pf, pb] = pomoPresets[pomoPreset];
  const subject = subjects[subjectIdx % Math.max(1, subjects.length)] ?? null;

  const dialSize = 356;
  const cx = dialSize / 2;
  const cy = dialSize / 2;
  const r = 148;
  const circ = 2 * Math.PI * r;
  const DIAL_MAX_MINS = 180;

  const isRunning = session?.phase === "running";
  const isBreak = session?.phase === "break";
  const isPaused = session?.phase === "paused";

  // Crisp second-boundary timer — exact 1s ticks with ~0% CPU overhead (GPU handles smooth ring glide!)
  useEffect(() => {
    if (!session || (!isRunning && !isBreak)) return;
    let timeoutId = 0;
    let cancelled = false;
    const schedule = () => {
      if (cancelled) return;
      const now = Date.now() + clockOffsetRef.current;
      const elapsedMs = Math.max(0, now - session.phase_started_at_ms);
      const waitMs = Math.max(80, 1000 - (elapsedMs % 1000) + 12);
      timeoutId = window.setTimeout(() => {
        setLiveNowMs(Date.now() + clockOffsetRef.current);
        schedule();
      }, waitMs);
    };
    schedule();
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [session?.id, session?.phase, session?.phase_started_at_ms, isRunning, isBreak]);

  let displayClock = formatClock(
    mode === "pomodoro" ? pf * 60 : mode === "open_flow" ? 0 : minutes * 60
  );
  let liveElapsedSecs = snapshot.session_elapsed_secs;
  let progress = 1;

  if (session) {
    const phaseElapsedMs =
      isRunning || isBreak ? Math.max(0, liveNowMs - session.phase_started_at_ms) : 0;
    const phaseElapsedF = phaseElapsedMs / 1000;
    const elapsedFocusF = isRunning
      ? session.accumulated_focus_secs + phaseElapsedF
      : session.accumulated_focus_secs;
    liveElapsedSecs = Math.floor(elapsedFocusF);

    if (isBreak) {
      const breakTotal = Math.max(1, session.break_duration_secs ?? 300);
      const breakRemF = Math.max(0, breakTotal - phaseElapsedF);
      displayClock = formatClock(Math.ceil(breakRemF));
      progress = Math.max(0, Math.min(1, breakRemF / breakTotal));
    } else if (session.target_duration_secs !== null) {
      const target = Math.max(1, session.target_duration_secs);
      const remF = Math.max(0, target - elapsedFocusF);
      displayClock = formatClock(Math.ceil(remF));
      progress = Math.max(0, Math.min(1, remF / target));
    } else {
      displayClock = formatClock(liveElapsedSecs);
      progress = (elapsedFocusF % 3600) / 3600;
    }
  } else if (mode === "deep_block") {
    progress = Math.max(0.02, Math.min(1, minutes / DIAL_MAX_MINS));
  } else if (mode === "pomodoro") {
    progress = Math.max(0.08, Math.min(1, pf / 90));
  } else {
    progress = 0.08;
  }

  const updateMinutesFromPointer = (clientX: number, clientY: number, shiftKey: boolean) => {
    const el = dialRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    // Angle starting from 12 o'clock moving clockwise in [0, 2π)
    let angle = Math.atan2(dy, dx) + Math.PI / 2;
    if (angle < 0) angle += Math.PI * 2;
    const rawMins = (angle / (Math.PI * 2)) * DIAL_MAX_MINS;
    let next = shiftKey || rawMins <= 15 ? Math.round(rawMins) : Math.round(rawMins / 5) * 5;
    next = Math.max(1, Math.min(DIAL_MAX_MINS, next));
    // Prevent harsh wraparound across 12 o'clock while dragging
    setMinutes((prev) => {
      if (prev >= 150 && next <= 25) {
        if (prev !== DIAL_MAX_MINS) soundEngine.playTick();
        return DIAL_MAX_MINS;
      }
      if (prev <= 25 && next >= 150) {
        if (prev !== 1) soundEngine.playTick();
        return 1;
      }
      if (next !== prev) soundEngine.playTick();
      return next;
    });
  };

  const handleDialPointerDown = (e: React.PointerEvent<SVGCircleElement>) => {
    if (session || mode !== "deep_block") return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as SVGCircleElement).setPointerCapture(e.pointerId);
    setIsDraggingDial(true);
    updateMinutesFromPointer(e.clientX, e.clientY, e.shiftKey);
  };

  const handleDialPointerMove = (e: React.PointerEvent<SVGCircleElement>) => {
    if (!isDraggingDial) return;
    updateMinutesFromPointer(e.clientX, e.clientY, e.shiftKey);
  };

  const handleDialPointerUp = (e: React.PointerEvent<SVGCircleElement>) => {
    if (!isDraggingDial) return;
    setIsDraggingDial(false);
    try {
      (e.currentTarget as SVGCircleElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  const applyCustomMinutes = (raw: string) => {
    const num = Number(raw.trim());
    if (!Number.isFinite(num) || num < 1 || num > 360) {
      setCustomError("Enter a whole number between 1 and 360 minutes.");
      return;
    }
    const clamped = Math.round(num);
    setMinutes(clamped);
    setCustomDraft(String(clamped));
    setCustomError(null);
    setOpenMenu(null);
    soundEngine.playClick();
  };

  const ringColor = isBreak ? "#7CE0C3" : isPaused ? "#6E8096" : "#8CD2FF";
  const dashOffset = circ * (1 - progress);
  const knobAng = -Math.PI / 2 + progress * Math.PI * 2;
  const kx = cx + r * Math.cos(knobAng);
  const ky = cy + r * Math.sin(knobAng);
  const ringTransition =
    isDraggingDial || isSlidingTimer
      ? "stroke 300ms ease"
      : isRunning || isBreak
      ? "stroke-dashoffset 1000ms linear, stroke 300ms ease"
      : "stroke-dashoffset 240ms cubic-bezier(0.22,1,0.36,1), stroke 300ms ease";

  const ticks = Array.from({ length: 60 }, (_, i) => {
    const major = i % 5 === 0;
    const a = -Math.PI / 2 + (i / 60) * Math.PI * 2;
    const rIn = major ? r - 22 : r - 15;
    const rOut = r - 11;
    return {
      x1: cx + rIn * Math.cos(a),
      y1: cy + rIn * Math.sin(a),
      x2: cx + rOut * Math.cos(a),
      y2: cy + rOut * Math.sin(a),
      major,
    };
  });

  const iconFor = (id: string) =>
    installedApps.find((a) => a.exe_name.toLowerCase() === id.toLowerCase())?.icon_data_url;

  const stickerIds: string[] = [];
  if (
    bl.youtube.block_all ||
    bl.youtube.block_shorts ||
    bl.youtube.block_homepage ||
    bl.youtube.study_mode
  ) {
    stickerIds.push("youtube.com");
  }
  for (const d of bl.blocked_domains) {
    if (!stickerIds.includes(d) && stickerIds.length < 3) stickerIds.push(d);
  }
  for (const a of bl.blocked_apps) {
    if (!stickerIds.includes(a) && stickerIds.length < 3) stickerIds.push(a);
  }
  const tilts = [-7, 6, -5];

  const totalBlockedCount =
    bl.blocked_apps.length +
    bl.blocked_domains.length +
    (bl.youtube.block_all ||
    bl.youtube.block_shorts ||
    bl.youtube.block_homepage ||
    bl.youtube.study_mode
      ? 1
      : 0) +
    (bl.browsers.block_browsers || bl.browsers.block_adult || bl.browsers.study_mode ? 1 : 0);

  const handleUploadBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChangeCustomBg(String(reader.result));
      onSaveSettings({ ...settings, focus_bg_id: "custom" });
    };
    reader.readAsDataURL(file);
  };

  let bgSrc: string | null = null;
  if (settings.focus_bg_id === "rain_city") bgSrc = bgTokyoRain;
  else if (settings.focus_bg_id === "winter_cabin") bgSrc = winterHero;
  else if (settings.focus_bg_id === "custom" && customBg) bgSrc = customBg;

  const todayStats = snapshot.data.days[snapshot.today_key];
  const todayFocusSecs =
    (todayStats?.focus_secs ?? 0) + (session ? liveElapsedSecs : 0);
  const dailyPct = Math.min(
    100,
    Math.round((todayFocusSecs / Math.max(1, settings.daily_goal_minutes * 60)) * 100)
  );
  const lvl = levelFromXp(prog.xp);
  const topApps = Object.entries(todayStats?.app_secs ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  const questsDone = prog.daily_quests.filter((q) => q.completed).length;

  const showStats = settings.show_focus_stats !== false;

  const handleStart = () => {
    soundEngine.playToggle(true);
    onStart({
      mode,
      durationMinutes: mode === "open_flow" ? null : mode === "pomodoro" ? pf : minutes,
      pomodoro: {
        focus_minutes: pf,
        break_minutes: pb,
        long_break_minutes: longBreak,
        rounds,
      },
      breaksAllowed,
      breakMinutes: breakMins,
      subjectId: subject?.id ?? null,
      note: subject?.name ?? "Study",
      strict,
      allowOnly: false,
    });
  };

  const anyMenuOpen = (openMenu !== null && openMenu !== "custom") || popoverOpen;
  const sliderPct = Math.min(100, Math.max(0, ((Math.min(minutes, DIAL_MAX_MINS) - 1) / (DIAL_MAX_MINS - 1)) * 100));

  return (
    <div className="h-full flex flex-col justify-between relative overflow-hidden">
      {/* Transparent tap-anywhere backdrop to close any open popover cleanly! */}
      {anyMenuOpen && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => {
            setOpenMenu(null);
            setPopoverOpen(false);
          }}
        />
      )}

      {/* Custom Duration Modal — rendered OUTSIDE the z-10 stacking context so clicks ALWAYS work! */}
      {openMenu === "custom" && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          style={{ background: "rgba(5, 8, 13, 0.56)", backdropFilter: "blur(8px)" }}
          onClick={() => {
            setOpenMenu(null);
            setCustomError(null);
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              applyCustomMinutes(customDraft);
            }}
            className="popover-shell rounded-3xl p-6 w-full max-w-xs animate-system-in flex flex-col gap-4"
          >
            <div>
              <div className="font-display font-bold text-base text-white">Custom Focus Timer</div>
              <div className="text-xs text-[#8FA2B8] mt-0.5">Choose any duration from 1 to 360 minutes</div>
            </div>

            <div className="flex items-center gap-2">
              <input
                autoFocus
                type="number"
                inputMode="numeric"
                min={1}
                max={360}
                value={customDraft}
                onChange={(e) => {
                  setCustomDraft(e.target.value);
                  if (customError) setCustomError(null);
                }}
                onFocus={(e) => e.target.select()}
                className="flex-1 px-4 py-2.5 rounded-xl bg-white/[0.08] border border-[#8CD2FF]/25 focus:border-[#8CD2FF] text-white font-mono-tab text-lg font-bold outline-none transition-colors"
                placeholder="e.g. 75"
              />
              <span className="text-xs font-semibold text-[#8FA2B8]">min</span>
            </div>

            {customError && (
              <div className="text-xs text-[#F26D7D] -mt-2">{customError}</div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {[10, 35, 75, 90, 120, 180].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => applyCustomMinutes(String(v))}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    background: Number(customDraft) === v ? "rgba(140,210,255,0.22)" : "rgba(255,255,255,0.06)",
                    color: Number(customDraft) === v ? "#CCEBF9" : "#A8B8CC",
                  }}
                >
                  {v >= 60 && v % 60 === 0 ? `${v / 60}h` : `${v}m`}
                </button>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  setCustomError(null);
                }}
                className="flex-1 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.11] text-xs font-semibold text-[#C8D6E6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-full bg-[#8CD2FF] hover:bg-[#BAE6FF] text-[#070A0F] text-xs font-bold cursor-pointer"
              >
                Set Timer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Animated procedural backgrounds */}
      <AnimatedBackground variant={settings.focus_bg_id} />

      {/* Static / custom image backgrounds */}
      {bgSrc && (
        <>
          <img
            src={bgSrc}
            alt=""
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `rgba(7, 10, 15, ${dimDraft / 100})`,
            }}
          />
        </>
      )}

      {/* Main layout: Dial + Controls on left/center, OPTIONAL Live Stats Sidebar on right */}
      <div className="flex-1 flex items-center justify-center px-8 lg:px-12 relative z-10 gap-10 xl:gap-14 min-h-0">
        {/* Left/Center Focus Zone */}
        <div className="flex flex-col md:flex-row items-center gap-10 lg:gap-14 animate-dial-rise">
          <div
            ref={dialRef}
            className="relative flex items-center justify-center select-none shrink-0"
            style={{ width: dialSize, height: dialSize }}
            onWheel={(e) => {
              if (session || mode !== "deep_block") return;
              e.preventDefault();
              setMinutes((m) => {
                const step = e.shiftKey || m < 15 ? 1 : 5;
                const delta = e.deltaY < 0 ? step : -step;
                const next = Math.max(1, Math.min(360, m + delta));
                if (next !== m) soundEngine.playTick();
                return next;
              });
            }}
          >
            <div
              className={`absolute inset-10 rounded-full pointer-events-none ${
                isRunning ? "animate-aura" : ""
              }`}
              style={{
                background: isBreak
                  ? "radial-gradient(circle, rgba(124,224,195,0.22) 0%, transparent 70%)"
                  : "radial-gradient(circle, rgba(140,210,255,0.20) 0%, transparent 70%)",
              }}
            />

            <svg width={dialSize} height={dialSize} viewBox={`0 0 ${dialSize} ${dialSize}`}>
              <circle cx={cx} cy={cy} r={r + 14} fill="none" stroke="rgba(166,212,255,0.08)" strokeWidth="1" />
              <circle cx={cx} cy={cy} r={r - 24} fill="rgba(11,16,25,0.78)" stroke="rgba(166,212,255,0.12)" strokeWidth="1" />
              {ticks.map((t, i) => (
                <line
                  key={i}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={t.major ? "rgba(186,230,255,0.38)" : "rgba(186,230,255,0.12)"}
                  strokeWidth={t.major ? 1.8 : 1}
                  strokeLinecap="round"
                />
              ))}
              <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(166,212,255,0.12)" strokeWidth="8" />
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={ringColor}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
                style={{
                  transition: ringTransition,
                  filter: `drop-shadow(0 0 12px ${ringColor}88)`,
                }}
              />
              {/* Invisible wide drag-hit ring so users can slide anywhere on the dial! */}
              {!session && mode === "deep_block" && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="36"
                  style={{ cursor: isDraggingDial ? "grabbing" : "grab", touchAction: "none" }}
                  onPointerDown={handleDialPointerDown}
                  onPointerMove={handleDialPointerMove}
                  onPointerUp={handleDialPointerUp}
                  onPointerCancel={handleDialPointerUp}
                />
              )}
              <circle
                cx={kx}
                cy={ky}
                r={isDraggingDial ? 15 : 10}
                fill={`${ringColor}44`}
                style={{ pointerEvents: "none", transition: isRunning || isBreak || isDraggingDial ? "none" : "r 140ms ease" }}
              />
              <circle
                cx={kx}
                cy={ky}
                r={isDraggingDial ? 7 : 5.5}
                fill="#FFFFFF"
                stroke={ringColor}
                strokeWidth="2.5"
                style={{ pointerEvents: "none" }}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <button
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  if (session) return;
                  soundEngine.playClick();
                  setSubjectIdx((i) => i + 1);
                }}
                className="pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-full mb-3 text-xs font-semibold cursor-pointer hover:bg-white/10 transition-colors"
                style={{
                  background: "rgba(140,210,255,0.1)",
                  border: "1px solid rgba(140,210,255,0.22)",
                  color: "#F5F9FF",
                }}
              >
                <span className="w-2 h-2 rounded-full" style={{ background: subject?.color ?? "#8CD2FF" }} />
                {session?.note || subject?.name || "Study"}
              </button>

              {/* Clickable clock to enter ANY custom duration */}
              <button
                onClick={() => {
                  if (session || mode !== "deep_block") return;
                  soundEngine.playClick();
                  setCustomDraft(String(minutes));
                  setCustomError(null);
                  setOpenMenu("custom");
                }}
                className={`pointer-events-auto font-clock font-extrabold text-white leading-none ${
                  !session && mode === "deep_block" ? "cursor-pointer hover:text-[#CCEBF9] transition-colors" : "cursor-default"
                }`}
                style={{ fontSize: displayClock.length > 5 ? 52 : 66 }}
                title={!session && mode === "deep_block" ? "Click to type custom duration • Scroll or drag dial to adjust" : undefined}
              >
                {displayClock}
              </button>

              <button
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  if (session) return;
                  soundEngine.playToggle(!strict);
                  setStrict((v) => !v);
                }}
                className="pointer-events-auto mt-4 flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[11px] font-bold tracking-[0.08em] uppercase border cursor-pointer transition-all"
                style={{
                  background: (session ? session.strict : strict) ? "rgba(140,210,255,0.16)" : "transparent",
                  borderColor: (session ? session.strict : strict)
                    ? "rgba(140,210,255,0.5)"
                    : "rgba(255,255,255,0.18)",
                  color: (session ? session.strict : strict) ? "#CCEBF9" : "#7D91A8",
                }}
              >
                <Lock size={12} />
                {(session ? session.strict : strict) ? "STRICT" : "FLEXIBLE"}
              </button>

              {!session && mode === "deep_block" && (
                <div className="mt-3 text-[10.5px] font-medium text-[#7D91A8]/85 tracking-wide">
                  {isDraggingDial ? `${minutes} min` : "Drag ring · Scroll · Click digits"}
                </div>
              )}

              {(session?.mode ?? mode) === "pomodoro" && (
                <div className="flex items-center gap-2 mt-4">
                  {Array.from(
                    { length: Math.min(8, session?.pomodoro.rounds ?? rounds) },
                    (_, i) => (
                      <span
                        key={i}
                        className="w-2 h-2 rounded-full transition-colors"
                        style={{
                          background:
                            i + 1 <= (session?.current_round ?? 1)
                              ? "#8CD2FF"
                              : "rgba(166,212,255,0.22)",
                        }}
                      />
                    )
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Stacked Pill Selectors + Sleek Slide Bar */}
          {!session ? (
            <div className="flex flex-col items-start gap-3.5">
              {mode === "deep_block" && (
                <div key="preset-deep" className="flex flex-col gap-3 w-full animate-mode-swap">
                  <div className="frost-pill flex items-center gap-1 p-1.5 rounded-full flex-wrap">
                    {[
                      { m: 15, l: "15m" },
                      { m: 25, l: "25m" },
                      { m: 45, l: "45m" },
                      { m: 60, l: "1h" },
                    ].map((opt) => (
                      <button
                        key={opt.m}
                        onMouseEnter={() => soundEngine.playHover()}
                        onClick={() => {
                          soundEngine.playClick();
                          setMinutes(opt.m);
                        }}
                        className="px-4 py-2 rounded-full text-[13.5px] font-semibold cursor-pointer active:scale-[0.96]"
                        style={{
                          transition: "background 200ms cubic-bezier(0.22,1,0.36,1), color 180ms ease, transform 120ms ease",
                          background: minutes === opt.m ? "#F5F9FF" : "transparent",
                          color: minutes === opt.m ? "#090D14" : "#B8C7D9",
                        }}
                      >
                        {opt.l}
                      </button>
                    ))}
                    <button
                      onMouseEnter={() => soundEngine.playHover()}
                      onClick={() => {
                        soundEngine.playClick();
                        setCustomDraft(String(minutes));
                        setCustomError(null);
                        setOpenMenu("custom");
                      }}
                      className="px-3.5 py-2 rounded-full text-[13.5px] font-semibold cursor-pointer active:scale-[0.96]"
                      style={{
                        transition: "background 200ms cubic-bezier(0.22,1,0.36,1), color 180ms ease, transform 120ms ease",
                        background: ![15, 25, 45, 60].includes(minutes) ? "#F5F9FF" : "transparent",
                        color: ![15, 25, 45, 60].includes(minutes) ? "#090D14" : "#8CD2FF",
                      }}
                    >
                      {![15, 25, 45, 60].includes(minutes)
                        ? minutes > 60 && minutes % 60 !== 0
                          ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
                          : minutes % 60 === 0
                          ? `${minutes / 60}h`
                          : `${minutes}m`
                        : "Custom"}
                    </button>
                  </div>

                  {/* Sleek Horizontal Slide Bar for Focus Duration */}
                  <div className="frost-pill rounded-2xl px-4 py-3 flex flex-col gap-2 w-full min-w-[268px]">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#8FA2B8] font-medium">Slide duration</span>
                      <span className="font-mono-tab font-bold text-[#CCEBF9]">
                        {minutes >= 60
                          ? minutes % 60 === 0
                            ? `${minutes / 60}h (${minutes}m)`
                            : `${Math.floor(minutes / 60)}h ${minutes % 60}m`
                          : `${minutes} min`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={DIAL_MAX_MINS}
                      step={1}
                      value={Math.min(minutes, DIAL_MAX_MINS)}
                      onPointerDown={() => setIsSlidingTimer(true)}
                      onPointerUp={() => setIsSlidingTimer(false)}
                      onMouseUp={() => setIsSlidingTimer(false)}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (val !== minutes) soundEngine.playTick();
                        setMinutes(val);
                      }}
                      className="kanso-slider"
                      style={{
                        background: `linear-gradient(90deg, #8CD2FF 0%, #8CD2FF ${sliderPct}%, rgba(166,212,255,0.14) ${sliderPct}%, rgba(166,212,255,0.14) 100%)`,
                      }}
                      aria-label="Slide to adjust focus duration"
                    />
                    <div className="flex justify-between text-[10px] font-mono-tab text-[#66788E]">
                      <span>1m</span>
                      <span>45m</span>
                      <span>90m</span>
                      <span>2h</span>
                      <span>3h</span>
                    </div>
                  </div>
                </div>
              )}

              {mode === "pomodoro" && (
                <div key="preset-pomo" className="frost-pill flex items-center gap-1 p-1.5 rounded-full animate-mode-swap">
                  {pomoPresets.map(([f, b], i) => (
                    <button
                      key={i}
                      onMouseEnter={() => soundEngine.playHover()}
                      onClick={() => {
                        soundEngine.playClick();
                        setPomoPreset(i as 0 | 1 | 2);
                      }}
                      className="px-4 py-2 rounded-full text-[13.5px] font-semibold cursor-pointer active:scale-[0.96]"
                      style={{
                        transition: "background 200ms cubic-bezier(0.22,1,0.36,1), color 180ms ease, transform 120ms ease",
                        background: pomoPreset === i ? "#F5F9FF" : "transparent",
                        color: pomoPreset === i ? "#090D14" : "#B8C7D9",
                      }}
                    >
                      {f} · {b}
                    </button>
                  ))}
                </div>
              )}

              <div className="frost-pill flex items-center gap-1 p-1.5 rounded-full">
                {(
                  [
                    { id: "deep_block", label: "Timer" },
                    { id: "open_flow", label: "Stopwatch" },
                    { id: "pomodoro", label: "Pomodoro" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    onMouseEnter={() => soundEngine.playHover()}
                    onClick={() => {
                      soundEngine.playClick();
                      setMode(m.id);
                    }}
                    className="px-4 py-2 rounded-full text-[13.5px] font-semibold cursor-pointer active:scale-[0.96]"
                    style={{
                      transition: "background 200ms cubic-bezier(0.22,1,0.36,1), color 180ms ease, transform 120ms ease",
                      background: mode === m.id ? "#8CD2FF" : "transparent",
                      color: mode === m.id ? "#070A0F" : "#B8C7D9",
                    }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Optional Live Stats Right Side Panel */}
        {showStats && (
          <aside className="hidden lg:flex flex-col gap-3.5 w-[290px] shrink-0 surface-card p-5 animate-pop">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#8CD2FF] font-semibold">
                Today at a glance
              </span>
              {snapshot.streak_days > 0 && (
                <span className="flex items-center gap-1 text-xs text-[#7CE0C3] font-mono-tab">
                  <Flame size={12} /> {snapshot.streak_days}d
                </span>
              )}
            </div>

            {/* Daily goal progress */}
            <div>
              <div className="flex items-baseline justify-between mb-1.5">
                <span className="font-display font-extrabold text-2xl text-white font-mono-tab">
                  {formatDurationShort(todayFocusSecs)}
                </span>
                <span className="text-xs font-mono-tab text-[#8CD2FF]">{dailyPct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${dailyPct}%`,
                    background: "linear-gradient(90deg, #8CD2FF, #7CE0C3)",
                  }}
                />
              </div>
              <div className="text-[11px] text-[#66788E] mt-1">
                Goal: {settings.daily_goal_minutes} min
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="card-elevated p-3">
                <div className="text-[10px] text-[#8FA2B8] uppercase">Quality</div>
                <div className="font-mono-tab font-bold text-lg text-white mt-0.5">
                  {snapshot.tracker.current_quality_score}
                  <span className="text-xs text-[#66788E]">/100</span>
                </div>
              </div>
              <div className="card-elevated p-3">
                <div className="text-[10px] text-[#8FA2B8] uppercase">Lifetime</div>
                <div className="font-mono-tab font-bold text-sm text-[#8CD2FF] mt-1.5 truncate">
                  {formatDurationShort(prog.lifetime_focus_secs)}
                </div>
              </div>
            </div>

            {prog.rpg_enabled && (
              <div className="card-elevated p-3 flex items-center gap-3">
                <CompanionAvatar id={prog.companion_id} size={42} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate">
                    Lv. {lvl.level} · {prog.crystals} ✦
                  </div>
                  <div className="text-[11px] text-[#8FA2B8] flex items-center gap-1 mt-0.5">
                    <Sparkles size={11} className="text-[#8CD2FF]" />
                    {questsDone}/{prog.daily_quests.length} daily quests
                  </div>
                </div>
              </div>
            )}

            {topApps.length > 0 && (
              <div className="pt-1 border-t border-white/[0.06]">
                <div className="text-[10px] uppercase tracking-[0.15em] text-[#66788E] mb-2">
                  Top Apps Today
                </div>
                <div className="flex flex-col gap-1.5">
                  {topApps.map(([exe, secs]) => (
                    <div key={exe} className="flex justify-between text-xs">
                      <span className="font-mono-tab text-[#C8D6E6] truncate pr-2">{exe}</span>
                      <span className="font-mono-tab text-[#8FA2B8] shrink-0">
                        {formatDurationShort(secs)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Action Bar */}
      <footer className="px-7 py-5 flex items-center justify-between border-t border-[#8CD2FF]/[0.08] relative z-40">
        {popoverOpen && (
          <div className="absolute left-7 bottom-[92px] z-50">
            <BlockPopover
              blocklist={bl}
              installedApps={installedApps}
              onSave={onSaveBlocklist}
              onRefreshApps={onRefreshApps}
              onClose={() => setPopoverOpen(false)}
            />
          </div>
        )}

        {/* Sticker Dock */}
        <button
          onMouseEnter={() => soundEngine.playHover()}
          onClick={() => {
            soundEngine.playClick();
            setPopoverOpen((v) => !v);
          }}
          className="flex items-center gap-3.5 group cursor-pointer"
        >
          <div className="flex items-center -space-x-2.5">
            {stickerIds.map((id, i) => (
              <div key={id} className="group-hover:scale-110 transition-transform" style={{ zIndex: 10 - i }}>
                <BrandIcon id={id} size={52} tilt={tilts[i] ?? 0} whiteFrame iconDataUrl={iconFor(id)} />
              </div>
            ))}
            <div
              className="w-[50px] h-[50px] rounded-2xl border border-dashed flex items-center justify-center transition-all group-hover:border-[#8CD2FF]/60 group-hover:bg-[#8CD2FF]/10"
              style={{
                borderColor: "rgba(166,212,255,0.28)",
                background: "rgba(140,210,255,0.04)",
                marginLeft: stickerIds.length > 0 ? 12 : 0,
              }}
            >
              <Plus size={18} className="text-[#CCEBF9]" />
            </div>
          </div>
          <span className="text-sm font-medium text-[#A8B8CC]">
            <strong className="text-white font-bold">{totalBlockedCount}</strong> blocked
          </span>
        </button>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5 relative">
          {/* Toggle Stats Side Panel */}
          <button
            onMouseEnter={() => soundEngine.playHover()}
            onClick={() => {
              soundEngine.playToggle(!showStats);
              onSaveSettings({ ...settings, show_focus_stats: !showStats });
            }}
            title={showStats ? "Hide stats panel" : "Show stats panel"}
            className="w-11 h-11 rounded-full frost-pill flex items-center justify-center cursor-pointer hover:bg-white/10"
            style={{ color: showStats ? "#8CD2FF" : "#A8B8CC" }}
          >
            <BarChart2 size={17} />
          </button>

          {/* Ambient Audio Mixer */}
          <div className="relative">
            <button
              onMouseEnter={() => soundEngine.playHover()}
              onClick={() => {
                soundEngine.playClick();
                setOpenMenu((m) => (m === "sound" ? null : "sound"));
              }}
              title="Ambient Soundscape"
              className="w-11 h-11 rounded-full frost-pill flex items-center justify-center cursor-pointer hover:bg-white/10"
              style={{ color: soundOn ? "#7CE0C3" : "#A8B8CC" }}
            >
              <Headphones size={17} />
            </button>
            {openMenu === "sound" && (
              <div className="popover-shell absolute right-0 bottom-14 rounded-2xl p-4 w-64 z-50 animate-pop">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-white">Ambient Audio</span>
                  <button
                    onClick={() => {
                      soundEngine.playToggle(!soundOn);
                      onToggleSound();
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                    style={{
                      background: soundOn ? "#7CE0C3" : "rgba(255,255,255,0.1)",
                      color: soundOn ? "#070A0F" : "#D4E4F4",
                    }}
                  >
                    {soundOn ? "On" : "Off"}
                  </button>
                </div>
                {(
                  [
                    { key: "brown", label: "Brown Noise" },
                    { key: "rain", label: "Window Rain" },
                    { key: "drone", label: "Midnight Drone" },
                  ] as const
                ).map((ch) => (
                  <label key={ch.key} className="block mb-2.5 text-xs text-[#A8B8CC]">
                    <div className="flex justify-between mb-1">
                      <span>{ch.label}</span>
                      <span className="font-mono-tab text-white">
                        {Math.round(levels[ch.key] * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(levels[ch.key] * 100)}
                      onChange={(e) =>
                        onChangeLevels({ ...levels, [ch.key]: Number(e.target.value) / 100 })
                      }
                      className="w-full accent-[#8CD2FF] cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Background Selector (Static + Animated + Custom Upload, SMOOTH Dim Slider!) */}
          <div className="relative">
            <button
              onMouseEnter={() => soundEngine.playHover()}
              onClick={() => {
                soundEngine.playClick();
                setOpenMenu((m) => (m === "bg" ? null : "bg"));
              }}
              title="Focus Background"
              className="w-11 h-11 rounded-full frost-pill flex items-center justify-center cursor-pointer hover:bg-white/10 text-[#A8B8CC]"
            >
              <ImageIcon size={17} />
            </button>
            {openMenu === "bg" && (
              <div className="popover-shell absolute right-0 bottom-14 rounded-2xl p-4 w-72 z-50 animate-pop">
                <div className="text-xs font-bold text-white mb-2.5">Focus Background</div>
                <div className="flex flex-col gap-1 mb-3 max-h-56 overflow-y-auto scroll-quiet">
                  {BACKGROUNDS.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => {
                        soundEngine.playClick();
                        onSaveSettings({ ...settings, focus_bg_id: b.id });
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs cursor-pointer flex justify-between"
                      style={{
                        background:
                          settings.focus_bg_id === b.id ? "rgba(140,210,255,0.16)" : "transparent",
                        color: settings.focus_bg_id === b.id ? "#8CD2FF" : "#C8D6E6",
                      }}
                    >
                      {b.label} {settings.focus_bg_id === b.id && "✓"}
                    </button>
                  ))}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleUploadBg}
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  className="w-full py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer mb-3"
                >
                  <Upload size={13} /> Upload image or GIF
                </button>
                <label className="block text-[11px] text-[#8FA2B8]">
                  <div className="flex justify-between mb-1">
                    <span>Dim overlay</span>
                    <span className="font-mono-tab text-white">{dimDraft}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={90}
                    value={dimDraft}
                    onPointerDown={() => setIsDraggingDim(true)}
                    onChange={(e) => setDimDraft(Number(e.target.value))}
                    onPointerUp={(e) => commitDim(Number((e.target as HTMLInputElement).value))}
                    onMouseUp={(e) => commitDim(Number((e.target as HTMLInputElement).value))}
                    className="w-full accent-[#8CD2FF] cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>

          {!session ? (
            <>
              {mode === "pomodoro" ? (
                <>
                  <div className="relative">
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        setOpenMenu((m) => (m === "long" ? null : "long"));
                      }}
                      className="frost-pill px-4 py-3 rounded-full text-[13.5px] font-medium text-[#B8C7D9] flex items-center gap-1.5 cursor-pointer"
                    >
                      Long break <strong className="text-white">{longBreak}m</strong>
                      <ChevronDown size={13} />
                    </button>
                    {openMenu === "long" && (
                      <div className="popover-shell absolute right-0 bottom-14 rounded-2xl p-1.5 w-32 z-50 animate-pop">
                        {[5, 10, 15, 20, 25, 30].map((v) => (
                          <button
                            key={v}
                            onClick={() => {
                              soundEngine.playClick();
                              setLongBreak(v);
                              setOpenMenu(null);
                            }}
                            className="w-full text-left px-3 py-1.5 rounded-lg text-xs hover:bg-white/10 cursor-pointer flex justify-between"
                            style={{ color: longBreak === v ? "#8CD2FF" : "#E6F0FA" }}
                          >
                            {v} min {longBreak === v && "✓"}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="relative">
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        setOpenMenu((m) => (m === "rounds" ? null : "rounds"));
                      }}
                      className="frost-pill px-4 py-3 rounded-full text-[13.5px] font-medium text-[#B8C7D9] flex items-center gap-1.5 cursor-pointer"
                    >
                      after <strong className="text-white">{rounds}</strong>
                      <ChevronDown size={13} />
                    </button>
                    {openMenu === "rounds" && (
                      <div className="popover-shell absolute right-0 bottom-14 rounded-2xl p-1.5 w-32 z-50 animate-pop">
                        {[2, 3, 4, 5, 6, 7, 8].map((v) => (
                          <button
                            key={v}
                            onClick={() => {
                              soundEngine.playClick();
                              setRounds(v);
                              setOpenMenu(null);
                            }}
                            className="w-full text-left px-3 py-1.5 rounded-lg text-xs hover:bg-white/10 cursor-pointer flex justify-between"
                            style={{ color: rounds === v ? "#8CD2FF" : "#E6F0FA" }}
                          >
                            {v} rounds {rounds === v && "✓"}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="relative">
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setOpenMenu((m) => (m === "breaks" ? null : "breaks"));
                    }}
                    className="frost-pill px-4 py-3 rounded-full text-[13.5px] font-medium text-[#B8C7D9] flex items-center gap-1.5 cursor-pointer"
                  >
                    Breaks <strong className="text-white">{breaksAllowed} × {breakMins}m</strong>
                    <ChevronDown size={13} />
                  </button>
                  {openMenu === "breaks" && (
                    <div className="popover-shell absolute right-0 bottom-14 rounded-2xl p-3.5 w-52 z-50 animate-pop flex flex-col gap-2.5 text-xs">
                      <div className="flex justify-between items-center text-[#A8B8CC]">
                        <span>Break count</span>
                        <div className="flex items-center gap-2">
                          <button onClick={() => setBreaksAllowed((c) => Math.max(0, c - 1))} className="w-6 h-6 rounded-md bg-white/10 text-white cursor-pointer">−</button>
                          <span className="font-mono-tab text-white w-4 text-center">{breaksAllowed}</span>
                          <button onClick={() => setBreaksAllowed((c) => Math.min(10, c + 1))} className="w-6 h-6 rounded-md bg-white/10 text-white cursor-pointer">+</button>
                        </div>
                      </div>
                      <div className="flex justify-between items-center text-[#A8B8CC]">
                        <span>Length</span>
                        <div className="flex gap-1">
                          {[5, 10, 15].map((m) => (
                            <button
                              key={m}
                              onClick={() => setBreakMins(m)}
                              className="px-2 py-1 rounded-md cursor-pointer"
                              style={{
                                background: breakMins === m ? "#8CD2FF" : "rgba(255,255,255,0.08)",
                                color: breakMins === m ? "#070A0F" : "#D4E4F4",
                              }}
                            >
                              {m}m
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                onMouseEnter={() => soundEngine.playHover()}
                onClick={handleStart}
                className="px-8 py-3.5 rounded-full text-[15px] font-bold flex items-center gap-2 cursor-pointer transition-transform hover:scale-[1.03] active:scale-[0.98]"
                style={{
                  background: "linear-gradient(135deg, #F5F9FF 0%, #8CD2FF 100%)",
                  color: "#070A0F",
                  boxShadow: "0 12px 36px rgba(140,210,255,0.32)",
                }}
              >
                <Play size={15} fill="#070A0F" /> Start focus
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              {isRunning && session.breaks_used < session.breaks_allowed && (
                <button onClick={() => { soundEngine.playClick(); onTakeBreak(session.break_minutes); }} className="frost-pill px-5 py-3 rounded-full text-xs font-semibold text-[#D4E4F4] flex items-center gap-1.5 cursor-pointer">
                  <Coffee size={14} /> Break
                </button>
              )}
              {isRunning && !session.strict && (
                <button onClick={() => { soundEngine.playClick(); onPause(); }} className="frost-pill px-5 py-3 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer">
                  <Pause size={14} /> Pause
                </button>
              )}
              {(isPaused || isBreak) && (
                <button onClick={() => { soundEngine.playClick(); onResume(); }} className="px-6 py-3 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer bg-[#8CD2FF] text-[#070A0F]">
                  <Play size={14} fill="#070A0F" /> {isBreak ? "Skip break" : "Resume"}
                </button>
              )}
              {!session.strict ? (
                <button onClick={() => onEnd(false)} className="px-5 py-3 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer" style={{ background: "rgba(242,109,125,0.18)", color: "#F26D7D" }}>
                  <Square size={11} fill="currentColor" /> Finish &amp; Save
                </button>
              ) : !confirmEnd ? (
                <button onClick={() => setConfirmEnd(true)} className="frost-pill px-5 py-3 rounded-full text-xs font-medium text-[#8FA2B8] hover:text-white cursor-pointer">
                  End strict session
                </button>
              ) : (
                <button onClick={() => { setConfirmEnd(false); onEnd(true); }} className="px-5 py-3 rounded-full text-xs font-bold cursor-pointer bg-[#F26D7D] text-white">
                  Confirm end
                </button>
              )}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};
