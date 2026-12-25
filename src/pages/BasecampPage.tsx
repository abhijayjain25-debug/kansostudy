import React, { useRef, useState } from "react";
import {
  Award,
  BookOpen,
  Check,
  Flame,
  Gift,
  Sparkles,
  Upload,
  Zap,
} from "lucide-react";
import winterHero from "../assets/winter-hero.jpg";
import { soundEngine } from "../audio";
import {
  COMPANIONS,
  CompanionAvatar,
  setCustomCompanionImage,
} from "../components/CompanionAvatar";
import {
  DashboardSnapshot,
  formatDurationShort,
  levelFromXp,
} from "../types";

interface BasecampPageProps {
  snapshot: DashboardSnapshot;
  onSelectCompanion: (id: string) => void;
  onImportSyllabus: (args: {
    subjectName: string;
    color: string;
    rawLines: string;
  }) => void;
  onSetWeeklyGoal: (args: {
    title: string;
    kind: string;
    target: number;
    rewardNote: string;
  }) => void;
  onClaimWeeklyGoal: () => void;
  onRedeemReward: (id: string) => void;
  onOpenFocus: () => void;
}

const ACHIEVEMENTS = [
  { id: "first_step", title: "First Footprints", desc: "Finish first session" },
  { id: "first_hour", title: "First Hour", desc: "1h lifetime focus" },
  { id: "ten_hours", title: "Quiet Dedication", desc: "10h lifetime focus" },
  { id: "fifty_hours", title: "Deep Winter", desc: "50h lifetime focus" },
  { id: "hundred_hours", title: "Monarch", desc: "100h lifetime focus" },
  { id: "streak_3", title: "Three Days", desc: "3-day study streak" },
  { id: "streak_7", title: "Unbroken Week", desc: "7-day study streak" },
  { id: "chapters_5", title: "Solid Ground", desc: "Master 5 chapters" },
  { id: "iron_focus", title: "Iron Focus", desc: "92+ quality (20m+)" },
  { id: "first_workout", title: "System Awake", desc: "Log 1st workout" },
  { id: "warm_winter", title: "Warm Winter", desc: "Train on 3 days" },
  { id: "promise_kept", title: "Promise Kept", desc: "Claim a weekly goal" },
];

export const BasecampPage: React.FC<BasecampPageProps> = ({
  snapshot,
  onSelectCompanion,
  onImportSyllabus,
  onSetWeeklyGoal,
  onClaimWeeklyGoal,
  onRedeemReward,
  onOpenFocus,
}) => {
  const prog = snapshot.data.progression;
  const todayStats = snapshot.data.days[snapshot.today_key];
  const lvl = levelFromXp(prog.xp);
  const xpPct = Math.min(100, Math.round((lvl.into / lvl.next) * 100));
  const totalChaptersDone = snapshot.data.subjects.reduce((a, b) => a + b.chapters_done, 0);
  const totalChaptersAll = snapshot.data.subjects.reduce((a, b) => a + b.chapters_total, 0);

  const [syllabusName, setSyllabusName] = useState("");
  const [syllabusText, setSyllabusText] = useState("");
  const [syllabusColor, setSyllabusColor] = useState("#8CD2FF");
  const [importedMsg, setImportedMsg] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Weekly promise form
  const [wgOpen, setWgOpen] = useState(false);
  const [wgTitle, setWgTitle] = useState("");
  const [wgKind, setWgKind] = useState("focus_mins");
  const [wgTarget, setWgTarget] = useState(300);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!syllabusName) setSyllabusName(file.name.replace(/\.(txt|md|csv)$/i, ""));
    const reader = new FileReader();
    reader.onload = () => setSyllabusText(String(reader.result || ""));
    reader.readAsText(file);
  };

  const handleImport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!syllabusName.trim() || !syllabusText.trim()) return;
    soundEngine.playClick();
    onImportSyllabus({
      subjectName: syllabusName.trim(),
      color: syllabusColor,
      rawLines: syllabusText,
    });
    setImportedMsg(`Added "${syllabusName.trim()}" to your study map.`);
    setSyllabusName("");
    setSyllabusText("");
    setTimeout(() => setImportedMsg(""), 3000);
  };

  const activeCompanion =
    COMPANIONS.find((c) => c.id === prog.companion_id) ?? COMPANIONS[0];
  const wg = prog.weekly_goal;

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden scroll-quiet">
      <div className="px-8 py-6 max-w-6xl mx-auto animate-pop">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <h1 className="font-display font-extrabold text-4xl text-white tracking-tight">
            Your winter, {prog.display_name || "Hunter"}.
          </h1>
          <p className="text-sm text-[#8FA2B8] mt-1">
            Level {lvl.level} · {lvl.title} — {xpPct}% to next rank
            {snapshot.active_boost_multiplier > 1.01 && (
              <span className="ml-2 text-[#C8D0FF] font-semibold">
                ({snapshot.active_boost_multiplier}× EXP Boost Active)
              </span>
            )}
          </p>
        </div>
        <button
          onMouseEnter={() => soundEngine.playHover()}
          onClick={() => {
            soundEngine.playClick();
            onOpenFocus();
          }}
          className="px-6 py-2.5 rounded-full bg-[#8CD2FF] text-[#070A0F] text-sm font-bold cursor-pointer hover:bg-[#BAE6FF]"
        >
          Open Focus Chamber
        </button>
      </div>

      {/* Pixel-art winter aurora cabin banner */}
      <div className="relative rounded-3xl overflow-hidden border border-[#8CD2FF]/15 mb-6 min-h-[215px] flex items-end">
        <img
          src={winterHero}
          alt=""
          className="absolute inset-0 w-full h-full object-cover pixelated"
          style={{ filter: "brightness(0.9)" }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(7,10,15,0.92) 0%, rgba(7,10,15,0.58) 50%, rgba(7,10,15,0.16) 100%)",
          }}
        />
        <div className="relative z-10 p-7 max-w-xl">
          <div className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#8CD2FF] mb-2">
            The Comeback Season
          </div>
          <h2 className="font-display font-extrabold text-3xl text-white leading-tight">
            Return to the work. That is how you grow.
          </h2>
          <p className="text-xs text-[#C7D8EB] mt-2">
            {activeCompanion.name}: “{activeCompanion.quote}”
          </p>
          <div className="flex flex-wrap gap-2 mt-4">
            <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/10 text-white backdrop-blur-md">
              Lv. {lvl.level} · {lvl.title}
            </span>
            <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#8CD2FF]/18 text-[#CCEBF9] backdrop-blur-md">
              {prog.crystals} Frost Crystals
            </span>
          </div>
        </div>
      </div>

      {/* Top 4 KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="surface-card p-5">
          <div className="text-xs text-[#8FA2B8] mb-2">Studied today</div>
          <div className="font-display font-bold text-2xl text-white font-mono-tab">
            {formatDurationShort(todayStats?.focus_secs ?? 0)}
          </div>
          <div className="text-[11px] text-[#66788E] mt-1">
            Goal: {snapshot.data.settings.daily_goal_minutes} min
          </div>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-[#8FA2B8] mb-2">Lifetime study time</div>
          <div className="font-display font-bold text-2xl text-[#8CD2FF] font-mono-tab">
            {formatDurationShort(prog.lifetime_focus_secs)}
          </div>
          <div className="text-[11px] text-[#66788E] mt-1">
            {prog.lifetime_sessions} logged sessions
          </div>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-[#8FA2B8] mb-2 flex items-center gap-1.5">
            <Flame size={13} className="text-[#8CD2FF]" /> Study streak
          </div>
          <div className="font-display font-bold text-2xl text-white font-mono-tab">
            {snapshot.streak_days} days
          </div>
          <div className="text-[11px] text-[#66788E] mt-1">{prog.xp} total XP</div>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-[#8FA2B8] mb-2 flex items-center gap-1.5">
            <BookOpen size={13} className="text-[#7CE0C3]" /> Chapters mastered
          </div>
          <div className="font-display font-bold text-2xl text-white font-mono-tab">
            {totalChaptersDone} / {totalChaptersAll}
          </div>
          <div className="w-full h-1.5 bg-white/10 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#7CE0C3]"
              style={{
                width: `${Math.min(100, Math.round((totalChaptersDone / Math.max(1, totalChaptersAll)) * 100))}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* THE WEEKLY PROMISE (EXP Boost!) */}
      <section className="surface-card p-6 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#8CD2FF] font-semibold mb-1">
              The Weekly Promise
            </div>
            <h3 className="font-display font-bold text-xl text-white">
              {wg ? wg.title : "Choose what matters this week"}
            </h3>
            <p className="text-xs text-[#8FA2B8] mt-0.5">
              Complete it to earn <strong className="text-white">+250 XP</strong>,{" "}
              <strong className="text-[#7CE0C3]">+35 Crystals</strong>, and a{" "}
              <strong className="text-[#C8D0FF]">7-day 1.5× EXP Boost</strong>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {wg && !wg.claimed && wg.progress >= wg.target && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onClaimWeeklyGoal();
                }}
                className="px-5 py-2.5 rounded-full bg-[#8CD2FF] text-[#070A0F] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Zap size={13} /> Claim 1.5× Boost
              </button>
            )}
            <button
              onClick={() => {
                soundEngine.playClick();
                setWgOpen((v) => !v);
              }}
              className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white cursor-pointer"
            >
              {wg ? "Edit goal" : "Set this week's goal"}
            </button>
          </div>
        </div>

        {wg && (
          <div className="mt-3">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#A8B8CC]">
                {wg.claimed ? "Reward claimed · 1.5× EXP active" : "Progress"}
              </span>
              <span className="font-mono-tab text-white">
                {wg.progress} / {wg.target}{" "}
                {wg.kind === "focus_mins" ? "min" : wg.kind}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.round((wg.progress / Math.max(1, wg.target)) * 100))}%`,
                  background: wg.claimed
                    ? "#7CE0C3"
                    : "linear-gradient(90deg, #8CD2FF, #9BA8FF)",
                }}
              />
            </div>
          </div>
        )}

        {wgOpen && (
          <form
            className="mt-4 pt-4 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-4 gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!wgTitle.trim()) return;
              soundEngine.playClick();
              onSetWeeklyGoal({
                title: wgTitle.trim(),
                kind: wgKind,
                target: wgTarget,
                rewardNote: "",
              });
              setWgTitle("");
              setWgOpen(false);
            }}
          >
            <input
              value={wgTitle}
              onChange={(e) => setWgTitle(e.target.value)}
              placeholder="e.g. Finish Electrostats & 5h focus"
              className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-white/[0.06] text-xs text-white outline-none"
            />
            <div className="flex gap-2">
              <select
                value={wgKind}
                onChange={(e) => setWgKind(e.target.value)}
                className="flex-1 px-2.5 py-2 rounded-xl bg-[#162030] text-xs text-white outline-none"
              >
                <option value="focus_mins">Minutes</option>
                <option value="workouts">Workouts</option>
                <option value="chapters">Chapters</option>
              </select>
              <input
                type="number"
                min={1}
                value={wgTarget}
                onChange={(e) => setWgTarget(Number(e.target.value) || 5)}
                className="w-20 px-2.5 py-2 rounded-xl bg-white/[0.06] text-xs font-mono-tab text-white outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#8CD2FF] text-[#070A0F] text-xs font-bold cursor-pointer"
            >
              Save promise
            </button>
          </form>
        )}
      </section>

      {/* Companions + Daily Quests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        <section className="surface-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white">Study Companion</h3>
            <span className="text-xs font-mono-tab text-[#8CD2FF]">
              {lvl.into} / {lvl.next} XP
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-5">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${xpPct}%`, background: activeCompanion.accent }}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {COMPANIONS.map((c) => {
              const selected = c.id === prog.companion_id;
              return (
                <div
                  key={c.id}
                  onMouseEnter={() => soundEngine.playHover()}
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectCompanion(c.id);
                  }}
                  className="p-3 rounded-2xl border flex flex-col items-center text-center gap-2 cursor-pointer transition-all"
                  style={{
                    background: selected ? `${c.accent}14` : "rgba(255,255,255,0.02)",
                    borderColor: selected ? `${c.accent}77` : "rgba(166,212,255,0.08)",
                  }}
                >
                  <CompanionAvatar
                    id={c.id}
                    size={80}
                    className={selected ? "animate-float" : ""}
                  />
                  <div>
                    <div className="text-sm font-bold text-white">{c.name}</div>
                    <div className="text-[10px] text-[#8FA2B8]">{c.rankTag}</div>
                  </div>
                  <label
                    onClick={(e) => e.stopPropagation()}
                    className="text-[10px] px-2.5 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-[#CCEBF9] cursor-pointer"
                  >
                    Upload art
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const rd = new FileReader();
                        rd.onload = () => setCustomCompanionImage(c.id, String(rd.result));
                        rd.readAsDataURL(f);
                      }}
                    />
                  </label>
                </div>
              );
            })}
          </div>
        </section>

        <section className="surface-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Sparkles size={14} className="text-[#8CD2FF]" /> Daily Quests
            </h3>
            <span className="text-xs text-[#8FA2B8]">
              {prog.daily_quests.filter((q) => q.completed).length} /{" "}
              {prog.daily_quests.length} done
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {prog.daily_quests.map((q) => {
              const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
              return (
                <div
                  key={q.id}
                  className="p-3.5 rounded-xl border border-white/[0.06] bg-white/[0.02]"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-white">
                      {q.completed ? (
                        <span className="w-4 h-4 rounded-full bg-[#7CE0C3] text-[#070A0F] flex items-center justify-center">
                          <Check size={10} />
                        </span>
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-[#8CD2FF]/40" />
                      )}
                      <span className={q.completed ? "line-through text-[#66788E]" : ""}>
                        {q.title}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono-tab text-[#8CD2FF] shrink-0">
                      +{q.xp_reward} XP · +{q.crystal_reward} ✦
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          background: q.completed ? "#7CE0C3" : "#8CD2FF",
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-mono-tab text-[#8FA2B8]">
                      {q.progress}/{q.target}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Rewards Shop (from Winter Arc!) */}
      <section className="surface-card p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Gift size={15} className="text-[#8CD2FF]" /> Rewards Shelf
            </h3>
            <p className="text-xs text-[#8FA2B8]">
              Spend earned Frost Crystals on guilt-free extras.
            </p>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-[#8CD2FF]/14 text-[#8CD2FF] text-xs font-mono-tab font-bold">
            {prog.crystals} ✦ available
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {prog.rewards.map((r) => {
            const canAfford = prog.crystals >= r.cost;
            return (
              <div key={r.id} className="card-elevated p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xl mb-2">{r.emoji}</div>
                  <div className="text-sm font-semibold text-white">{r.title}</div>
                  <p className="text-xs text-[#8FA2B8] mt-1 leading-relaxed">{r.description}</p>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs font-mono-tab text-[#8CD2FF] font-semibold">
                    ✦ {r.cost}
                  </span>
                  <button
                    disabled={!canAfford}
                    onClick={() => {
                      soundEngine.playToggle(true);
                      onRedeemReward(r.id);
                    }}
                    className="px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    style={{
                      background: canAfford ? "#8CD2FF" : "rgba(255,255,255,0.1)",
                      color: canAfford ? "#070A0F" : "#A8B8CC",
                    }}
                  >
                    Redeem
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Achievements + Syllabus Importer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="surface-card p-5">
          <h3 className="text-sm font-semibold text-white flex items-center gap-1.5 mb-4">
            <Award size={15} className="text-[#8CD2FF]" /> Achievements ·{" "}
            {prog.unlocked_achievements.length} / {ACHIEVEMENTS.length}
          </h3>
          <div className="grid grid-cols-3 gap-2.5">
            {ACHIEVEMENTS.map((a) => {
              const unlocked = prog.unlocked_achievements.includes(a.id);
              return (
                <div
                  key={a.id}
                  className="p-3 rounded-xl border text-center"
                  style={{
                    background: unlocked ? "rgba(140,210,255,0.1)" : "rgba(255,255,255,0.02)",
                    borderColor: unlocked ? "rgba(140,210,255,0.4)" : "rgba(255,255,255,0.06)",
                    opacity: unlocked ? 1 : 0.42,
                  }}
                >
                  <div className="text-xs font-semibold text-white">{a.title}</div>
                  <div className="text-[10px] text-[#8FA2B8] mt-0.5">{a.desc}</div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="surface-card p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Upload Syllabus</h3>
              <p className="text-xs text-[#8FA2B8]">
                JEE, CLAT, NEET, college courses, or school exams.
              </p>
            </div>
            <input ref={fileRef} type="file" accept=".txt,.md,.csv" className="hidden" onChange={handleFile} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-white/10 text-[#C8D6E6] hover:bg-white/5 cursor-pointer"
            >
              <Upload size={12} /> File
            </button>
          </div>
          <form onSubmit={handleImport} className="flex flex-col gap-2.5">
            <div className="flex gap-2">
              <input
                value={syllabusName}
                onChange={(e) => setSyllabusName(e.target.value)}
                placeholder="Subject name (e.g. Constitutional Law)"
                className="flex-1 px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.06] text-xs text-white outline-none"
              />
              <input
                type="color"
                value={syllabusColor}
                onChange={(e) => setSyllabusColor(e.target.value)}
                className="w-10 h-9 rounded-lg bg-transparent border border-white/10 cursor-pointer"
              />
            </div>
            <textarea
              value={syllabusText}
              onChange={(e) => setSyllabusText(e.target.value)}
              rows={4}
              placeholder={"Paste one chapter per line:\n- Fundamental Rights\n- Directive Principles\n- Judicial Review"}
              className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.06] text-xs text-white outline-none resize-none"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#7CE0C3]">{importedMsg}</span>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#8CD2FF] text-[#070A0F] text-xs font-bold cursor-pointer"
              >
                Import chapters
              </button>
            </div>
          </form>
        </section>
      </div>
      </div>
    </div>
  );
};
