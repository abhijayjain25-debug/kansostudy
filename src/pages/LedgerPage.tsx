import React, { useState } from "react";
import { BookOpen, Flame, Plus, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { DashboardSnapshot, SubjectGoal, formatDurationShort } from "../types";

interface LedgerPageProps {
  snapshot: DashboardSnapshot;
  onSaveSubject: (s: SubjectGoal) => void;
  onDeleteSubject: (id: string) => void;
}

const PALETTE = ["#E5A952", "#8BA888", "#C48A78", "#7DA2B8", "#B392AC"];

export const LedgerPage: React.FC<LedgerPageProps> = ({
  snapshot,
  onSaveSubject,
  onDeleteSubject,
}) => {
  const [newSubject, setNewSubject] = useState("");
  const daysMap = snapshot.data.days;
  const todayStats = daysMap[snapshot.today_key];

  // Build last 7 days chart
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, { weekday: "short" });
    const secs = daysMap[key]?.focus_secs ?? 0;
    return { key, label, secs };
  });
  const maxSecs = Math.max(1800, ...last7.map((x) => x.secs));
  const weekTotalSecs = last7.reduce((a, b) => a + b.secs, 0);

  const avgQuality =
    snapshot.data.history.length > 0
      ? Math.round(
          snapshot.data.history.slice(0, 10).reduce((a, b) => a + b.quality_score, 0) /
            Math.min(10, snapshot.data.history.length)
        )
      : snapshot.tracker.current_quality_score;

  // Top apps tracked today
  const topApps = Object.entries(todayStats?.app_secs ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const topAppMax = Math.max(60, ...topApps.map((x) => x[1]));

  const addSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim()) return;
    const color = PALETTE[snapshot.data.subjects.length % PALETTE.length];
    onSaveSubject({
      id: `subj-${Date.now()}`,
      name: newSubject.trim(),
      color,
      weekly_target_hours: 6,
      exam_date: null,
      chapters_done: 0,
      chapters_total: 10,
      chapter_names: [],
    });
    setNewSubject("");
  };

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden scroll-quiet">
      <div className="px-8 py-7 max-w-5xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="font-display font-extrabold text-3xl text-white">Stats</h1>
        <p className="text-sm text-[#8A8C88] mt-1">
          Real tracked time, focus quality, syllabus momentum, and study reflections.
        </p>
      </div>

      {/* Hero metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="card-editorial p-5">
          <div className="text-[11px] uppercase tracking-[0.14em] text-[#7C7469] mb-2">
            Today
          </div>
          <div className="font-mono-tab text-2xl font-medium text-[#F4EFE6]">
            {formatDurationShort(todayStats?.focus_secs ?? 0)}
          </div>
          <div className="text-xs text-[#7C7469] mt-1">
            {todayStats?.sessions_count ?? 0} sessions completed
          </div>
        </div>

        <div className="card-editorial p-5">
          <div className="text-[11px] uppercase tracking-[0.14em] text-[#7C7469] mb-2">
            Last 7 Days
          </div>
          <div className="font-mono-tab text-2xl font-medium text-[#F4EFE6]">
            {formatDurationShort(weekTotalSecs)}
          </div>
          <div className="text-xs text-[#7C7469] mt-1">Deep focus total</div>
        </div>

        <div className="card-editorial p-5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#7C7469] mb-2">
            <Sparkles size={11} className="text-[#E5A952]" /> Focus Quality
          </div>
          <div
            className="font-mono-tab text-2xl font-medium"
            style={{ color: avgQuality >= 75 ? "var(--accent-sage)" : "var(--accent-amber)" }}
          >
            {avgQuality}
            <span className="text-sm text-[#7C7469]">/100</span>
          </div>
          <div className="text-xs text-[#7C7469] mt-1">Switch &amp; block adjusted</div>
        </div>

        <div className="card-editorial p-5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#7C7469] mb-2">
            <Flame size={11} className="text-[#E5A952]" /> Streak
          </div>
          <div className="font-mono-tab text-2xl font-medium text-[#F4EFE6]">
            {snapshot.streak_days}d
          </div>
          <div className="text-xs text-[#7C7469] mt-1">
            <ShieldCheck size={11} className="inline mr-1 text-[#8BA888]" />
            {todayStats?.blocked_attempts ?? 0} caught today
          </div>
        </div>
      </div>

      {/* 7-day chart + top apps */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 mb-6">
        <section className="card-editorial p-5 lg:col-span-3 flex flex-col">
          <h2 className="text-xs uppercase tracking-[0.16em] text-[#7C7469] mb-5">
            Weekly Cadence
          </h2>
          <div className="flex items-end justify-between gap-3 h-40 mt-auto">
            {last7.map((d) => {
              const pct = Math.max(4, Math.round((d.secs / maxSecs) * 100));
              const isToday = d.key === snapshot.today_key;
              return (
                <div key={d.key} className="flex-1 flex flex-col items-center gap-2 h-full">
                  <div className="flex-1 w-full flex items-end justify-center">
                    <div
                      title={formatDurationShort(d.secs)}
                      className="w-full max-w-[36px] rounded-t-lg transition-all duration-500"
                      style={{
                        height: `${pct}%`,
                        background: isToday
                          ? "var(--accent-amber)"
                          : "rgba(229, 169, 82, 0.28)",
                      }}
                    />
                  </div>
                  <span
                    className="text-[11px]"
                    style={{
                      color: isToday ? "var(--ink-primary)" : "var(--ink-muted)",
                    }}
                  >
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card-editorial p-5 lg:col-span-2">
          <h2 className="text-xs uppercase tracking-[0.16em] text-[#7C7469] mb-4">
            Tracked Apps Today
          </h2>
          {topApps.length === 0 ? (
            <p className="text-xs text-[#7C7469] py-6">
              As you work in Windows apps, Kanso logs real foreground time locally here.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {topApps.map(([exe, secs]) => (
                <div key={exe}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-mono-tab text-[#F4EFE6] truncate pr-2">
                      {exe}
                    </span>
                    <span className="font-mono-tab text-[#B8AFA2] shrink-0">
                      {formatDurationShort(secs)}
                    </span>
                  </div>
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ background: "rgba(244,239,230,0.06)" }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, Math.round((secs / topAppMax) * 100))}%`,
                        background: "var(--accent-sage)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Subject goals / syllabus planner */}
      <section className="card-editorial p-5 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <BookOpen size={15} className="text-[#E5A952]" />
            <h2 className="text-sm font-medium text-[#F4EFE6]">Subjects &amp; Syllabus</h2>
          </div>
          <form onSubmit={addSubject} className="flex gap-2">
            <input
              type="text"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="New subject..."
              className="px-3 py-1.5 rounded-lg text-xs outline-none border"
              style={{
                background: "var(--bg-elevated)",
                borderColor: "var(--border-hair)",
                color: "var(--ink-primary)",
              }}
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer"
              style={{ background: "var(--accent-amber)", color: "#141210" }}
            >
              <Plus size={12} /> Add
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {snapshot.data.subjects.map((s) => {
            const pct = Math.min(
              100,
              Math.round((s.chapters_done / Math.max(1, s.chapters_total)) * 100)
            );
            return (
              <div key={s.id} className="card-elevated p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: s.color }}
                    />
                    <span className="text-sm font-medium text-[#F4EFE6] truncate">
                      {s.name}
                    </span>
                  </div>
                  <button
                    onClick={() => onDeleteSubject(s.id)}
                    className="text-[#7C7469] hover:text-[#D96B52] cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-[#B8AFA2] mb-1.5">
                    <span>
                      {s.chapters_done} / {s.chapters_total} chapters
                    </span>
                    <span className="font-mono-tab">{pct}%</span>
                  </div>
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ background: "rgba(244,239,230,0.08)" }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, background: s.color }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      onSaveSubject({
                        ...s,
                        chapters_done: Math.max(0, s.chapters_done - 1),
                      })
                    }
                    className="px-2.5 py-1 rounded-md text-xs border cursor-pointer hover:bg-white/5"
                    style={{ borderColor: "var(--border-hair)", color: "var(--ink-secondary)" }}
                  >
                    −
                  </button>
                  <button
                    onClick={() =>
                      onSaveSubject({
                        ...s,
                        chapters_done: Math.min(s.chapters_total, s.chapters_done + 1),
                      })
                    }
                    className="px-2.5 py-1 rounded-md text-xs border cursor-pointer hover:bg-white/5"
                    style={{ borderColor: "var(--border-hair)", color: "var(--ink-secondary)" }}
                  >
                    + Chapter done
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Micro-journal */}
      <section className="card-editorial p-5">
        <h2 className="text-xs uppercase tracking-[0.16em] text-[#7C7469] mb-3">
          Study Journal
        </h2>
        {snapshot.data.journal.length === 0 ? (
          <p className="text-xs text-[#7C7469]">
            Capture quick takeaways at the bottom of your Desk to build a study log.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-white/5">
            {snapshot.data.journal.slice(0, 12).map((entry) => (
              <div key={entry.id} className="py-2.5 flex items-start justify-between gap-4">
                <p className="text-xs text-[#F4EFE6] leading-relaxed">{entry.text}</p>
                <span className="text-[11px] font-mono-tab text-[#7C7469] shrink-0">
                  {new Date(entry.created_at_ms).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
      </div>
    </div>
  );
};
