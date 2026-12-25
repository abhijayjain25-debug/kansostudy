import React, { useState } from "react";
import { Lock, Plus, Trash2 } from "lucide-react";
import { DashboardSnapshot, ScheduleRule, formatMinuteOfDay } from "../types";

interface RhythmPageProps {
  snapshot: DashboardSnapshot;
  onSaveSchedule: (rule: ScheduleRule) => void;
  onDeleteSchedule: (id: string) => void;
}

const DAYS = ["S", "M", "T", "W", "T", "F", "S"];

const toTimeInput = (min: number) => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

const fromTimeInput = (val: string) => {
  const [h, m] = val.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const RhythmPage: React.FC<RhythmPageProps> = ({
  snapshot,
  onSaveSchedule,
  onDeleteSchedule,
}) => {
  const [name, setName] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("11:30");
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [strict, setStrict] = useState(false);

  const toggleDay = (d: number) =>
    setWeekdays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()
    );

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || weekdays.length === 0) return;
    onSaveSchedule({
      id: `sched-${Date.now()}`,
      name: name.trim(),
      weekdays,
      start_minute: fromTimeInput(start),
      end_minute: fromTimeInput(end),
      enabled: true,
      strict,
      allow_only: false,
      subject_id: null,
    });
    setName("");
  };

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden scroll-quiet">
      <div className="px-8 py-7 max-w-4xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="font-display font-extrabold text-3xl text-white">Schedules</h1>
        <p className="text-sm text-[#8A8C88] mt-1">
          Recurring focus blocks that launch automatically — including overnight wind-downs.
        </p>
      </div>

      {/* Create form */}
      <form onSubmit={create} className="card-editorial p-5 mb-6 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Schedule name (e.g. Exam Prep)"
            className="sm:col-span-1 px-3.5 py-2 rounded-lg text-xs outline-none border"
            style={{
              background: "var(--bg-elevated)",
              borderColor: "var(--border-hair)",
              color: "var(--ink-primary)",
            }}
          />
          <div className="flex items-center gap-2">
            <input
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg text-xs font-mono-tab border outline-none"
              style={{
                background: "var(--bg-elevated)",
                borderColor: "var(--border-hair)",
                color: "var(--ink-primary)",
              }}
            />
            <span className="text-[#7C7469] text-xs">to</span>
            <input
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg text-xs font-mono-tab border outline-none"
              style={{
                background: "var(--bg-elevated)",
                borderColor: "var(--border-hair)",
                color: "var(--ink-primary)",
              }}
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setStrict((v) => !v)}
              className="px-3 py-2 rounded-lg text-xs border flex items-center gap-1.5 cursor-pointer"
              style={{
                background: strict ? "var(--accent-terra-soft)" : "transparent",
                borderColor: strict ? "rgba(217,107,82,0.4)" : "var(--border-hair)",
                color: strict ? "var(--accent-terra)" : "var(--ink-muted)",
              }}
            >
              <Lock size={12} /> Strict
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer bg-white text-[#111111]"
            >
              <Plus size={13} /> Add Block
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {DAYS.map((label, idx) => {
            const on = weekdays.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => toggleDay(idx)}
                className="w-8 h-8 rounded-full text-xs font-medium border cursor-pointer transition-colors"
                style={{
                  background: on ? "var(--accent-amber-soft)" : "transparent",
                  borderColor: on ? "rgba(229,169,82,0.45)" : "var(--border-hair)",
                  color: on ? "var(--accent-amber)" : "var(--ink-muted)",
                }}
              >
                {label}
              </button>
            );
          })}
          {fromTimeInput(start) > fromTimeInput(end) && (
            <span className="ml-3 text-[11px] text-[#8BA888]">
              Overnight block (crosses midnight)
            </span>
          )}
        </div>
      </form>

      {/* Existing schedules */}
      <div className="flex flex-col gap-3">
        {snapshot.data.schedules.map((sch) => (
          <div
            key={sch.id}
            className="card-editorial p-5 flex items-center justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-2.5">
                <span className="text-base font-medium text-[#F4EFE6]">{sch.name}</span>
                {sch.strict && (
                  <span
                    className="text-[11px] px-2 py-0.5 rounded-full flex items-center gap-1"
                    style={{
                      background: "var(--accent-terra-soft)",
                      color: "var(--accent-terra)",
                    }}
                  >
                    <Lock size={10} /> Strict
                  </span>
                )}
              </div>
              <div className="text-xs font-mono-tab text-[#B8AFA2] mt-1">
                {formatMinuteOfDay(sch.start_minute)} – {formatMinuteOfDay(sch.end_minute)}
                {sch.start_minute > sch.end_minute ? " (+1d)" : ""}
              </div>
              <div className="flex items-center gap-1 mt-2.5">
                {DAYS.map((d, idx) => (
                  <span
                    key={idx}
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[11px]"
                    style={{
                      background: sch.weekdays.includes(idx)
                        ? "rgba(229,169,82,0.14)"
                        : "rgba(244,239,230,0.03)",
                      color: sch.weekdays.includes(idx)
                        ? "var(--accent-amber)"
                        : "var(--ink-muted)",
                    }}
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => onSaveSchedule({ ...sch, enabled: !sch.enabled })}
                className="w-10 h-5 rounded-full p-0.5 transition-colors flex items-center cursor-pointer"
                style={{
                  background: sch.enabled
                    ? "var(--accent-amber)"
                    : "rgba(244,239,230,0.12)",
                  justifyContent: sch.enabled ? "flex-end" : "flex-start",
                }}
              >
                <span className="w-4 h-4 rounded-full bg-[#141210]" />
              </button>
              <button
                onClick={() => onDeleteSchedule(sch.id)}
                className="p-2 rounded-lg text-[#7C7469] hover:text-[#D96B52] hover:bg-white/5 cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
      </div>
    </div>
  );
};
