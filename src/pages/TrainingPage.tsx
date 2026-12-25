import React, { useState } from "react";
import { Dumbbell, Flame, Plus, Trash2, Zap } from "lucide-react";
import { soundEngine } from "../audio";
import { DashboardSnapshot } from "../types";

interface TrainingPageProps {
  snapshot: DashboardSnapshot;
  onLogWorkout: (args: {
    category: string;
    name: string;
    durationMins: number;
    sets: number;
    reps: number;
  }) => void;
  onDeleteWorkout: (id: string) => void;
}

const PRESETS = [
  { category: "Calisthenics", name: "Push-ups", durationMins: 15, sets: 4, reps: 25 },
  { category: "Calisthenics", name: "Pull-ups", durationMins: 15, sets: 4, reps: 8 },
  { category: "Calisthenics", name: "Squats", durationMins: 15, sets: 4, reps: 25 },
  { category: "Core", name: "Plank Hold", durationMins: 10, sets: 3, reps: 60 },
  { category: "Cardio", name: "10K Run / Walk", durationMins: 40, sets: 1, reps: 1 },
  { category: "Weights", name: "Full Body Lift", durationMins: 45, sets: 5, reps: 10 },
  { category: "Mobility", name: "Stretch & Reset", durationMins: 15, sets: 1, reps: 1 },
];

export const TrainingPage: React.FC<TrainingPageProps> = ({
  snapshot,
  onLogWorkout,
  onDeleteWorkout,
}) => {
  const workouts = snapshot.data.workouts;
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Calisthenics");
  const [durationMins, setDurationMins] = useState(30);
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(15);

  const weekAgo = Date.now() - 7 * 86_400_000;
  const recentWeek = workouts.filter((w) => w.created_at_ms >= weekAgo);
  const activeDays = new Set(recentWeek.map((w) => w.date)).size;
  const activeMins = recentWeek.reduce((a, b) => a + b.duration_mins, 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    soundEngine.playClick();
    onLogWorkout({ category, name: name.trim(), durationMins, sets, reps });
    setName("");
  };

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden scroll-quiet">
      <div className="px-8 py-6 max-w-5xl mx-auto animate-pop">
      <div className="mb-6">
        <div className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#8CD2FF] mb-1">
          System Training Log
        </div>
        <h1 className="font-display font-extrabold text-4xl text-white">
          A stronger week
        </h1>
        <p className="text-sm text-[#8FA2B8] mt-1">
          Minimalist movement &amp; strength tracker — every workout earns XP and Frost Crystals.
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="surface-card p-5">
          <div className="text-xs text-[#8FA2B8] mb-2">Movement this week</div>
          <div className="font-display font-extrabold text-3xl text-white font-mono-tab">
            {activeDays} <span className="text-base text-[#8FA2B8] font-medium">days</span>
          </div>
          <div className="text-[11px] text-[#66788E] mt-1">Workouts support focus &amp; sleep</div>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-[#8FA2B8] mb-2">Active minutes</div>
          <div className="font-display font-extrabold text-3xl text-[#8CD2FF] font-mono-tab">
            {activeMins}
          </div>
          <div className="text-[11px] text-[#66788E] mt-1">Calisthenics, weights &amp; cardio</div>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-[#8FA2B8] mb-2 flex items-center gap-1.5">
            <Flame size={13} className="text-[#7CE0C3]" /> Total workouts
          </div>
          <div className="font-display font-extrabold text-3xl text-white font-mono-tab">
            {workouts.length}
          </div>
          <div className="text-[11px] text-[#66788E] mt-1">
            {snapshot.active_boost_multiplier > 1.01
              ? `${snapshot.active_boost_multiplier}× EXP Boost active`
              : "Complete a weekly goal for 1.5× EXP"}
          </div>
        </div>
      </div>

      {/* Quick one-click preset buttons */}
      <section className="surface-card p-5 mb-6">
        <div className="text-xs uppercase tracking-[0.16em] text-[#8FA2B8] mb-3">
          Quick Log · Daily Routine
        </div>
        <div className="flex flex-wrap gap-2.5">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              onMouseEnter={() => soundEngine.playHover()}
              onClick={() => {
                soundEngine.playClick();
                onLogWorkout(p);
              }}
              className="px-4 py-2.5 rounded-2xl border border-[#8CD2FF]/15 bg-[#8CD2FF]/[0.06] hover:bg-[#8CD2FF]/[0.15] text-xs font-semibold text-white flex items-center gap-2 cursor-pointer transition-all"
            >
              <Dumbbell size={13} className="text-[#8CD2FF]" />
              {p.name}
              <span className="text-[#8FA2B8] font-mono-tab">
                {p.durationMins}m
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Custom workout form */}
      <form onSubmit={submit} className="surface-card p-5 mb-6 flex flex-col gap-3">
        <div className="text-sm font-semibold text-white">Log custom workout</div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Workout name"
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-xs text-white outline-none"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-[#162030] border border-white/[0.08] text-xs text-white outline-none"
          >
            <option>Calisthenics</option>
            <option>Weights</option>
            <option>Cardio</option>
            <option>Core</option>
            <option>Mobility</option>
          </select>
          <input
            type="number"
            min={1}
            value={durationMins}
            onChange={(e) => setDurationMins(Number(e.target.value) || 15)}
            placeholder="Minutes"
            className="px-3 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-xs font-mono-tab text-white outline-none"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-full bg-[#8CD2FF] text-[#070A0F] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> Log
          </button>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#8FA2B8]">
          <label className="flex items-center gap-2">
            Sets
            <input
              type="number"
              min={0}
              value={sets}
              onChange={(e) => setSets(Number(e.target.value) || 0)}
              className="w-16 px-2.5 py-1 rounded-lg bg-white/[0.06] text-white font-mono-tab outline-none"
            />
          </label>
          <label className="flex items-center gap-2">
            Reps / Sec
            <input
              type="number"
              min={0}
              value={reps}
              onChange={(e) => setReps(Number(e.target.value) || 0)}
              className="w-16 px-2.5 py-1 rounded-lg bg-white/[0.06] text-white font-mono-tab outline-none"
            />
          </label>
        </div>
      </form>

      {/* Workout history */}
      <section className="surface-card p-5">
        <div className="text-xs uppercase tracking-[0.16em] text-[#8FA2B8] mb-3">
          Recent Training
        </div>
        {workouts.length === 0 ? (
          <p className="text-xs text-[#66788E] py-4">
            No workouts logged yet. Hit a quick routine above to earn your first System XP.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-white/[0.06]">
            {workouts.slice(0, 20).map((w) => (
              <div key={w.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">{w.name}</div>
                  <div className="text-xs text-[#8FA2B8]">
                    {w.category} · {w.duration_mins} min
                    {w.sets > 0 ? ` · ${w.sets} × ${w.reps}` : ""} · {w.date}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono-tab text-[#8CD2FF] flex items-center gap-1">
                    <Zap size={11} /> +{w.xp_earned} XP
                  </span>
                  <button
                    onClick={() => onDeleteWorkout(w.id)}
                    className="text-[#66788E] hover:text-[#F26D7D] cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      </div>
    </div>
  );
};
