import React, { useRef, useState } from "react";
import { FocusMode, SessionPhase, formatClock } from "../types";

interface SunDialProps {
  mode: FocusMode;
  phase: SessionPhase | null;
  selectedMinutes: number;
  onSelectMinutes: (mins: number) => void;
  elapsedSecs: number;
  remainingSecs: number | null;
  breakRemainingSecs: number | null;
  round: number;
  totalRounds: number;
  qualityScore: number;
  activeNote: string;
}

export const SunDial: React.FC<SunDialProps> = ({
  mode,
  phase,
  selectedMinutes,
  onSelectMinutes,
  elapsedSecs,
  remainingSecs,
  breakRemainingSecs,
  round,
  totalRounds,
  qualityScore,
  activeNote,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const r = 136;
  const circumference = 2 * Math.PI * r;

  const isIdle = phase === null;
  const isBreak = phase === "break";
  const isPaused = phase === "paused";
  const maxIdleMinutes = 120;

  let progress = selectedMinutes / maxIdleMinutes;
  let displayClock = formatClock(selectedMinutes * 60);
  let subLabel =
    mode === "open_flow"
      ? "Open-ended session"
      : mode === "pomodoro"
      ? `Round 1 of ${totalRounds}`
      : "Scroll or drag dial";

  if (!isIdle) {
    if (isBreak) {
      progress = breakRemainingSecs !== null ? Math.min(1, breakRemainingSecs / (5 * 60)) : 0.5;
      displayClock = formatClock(breakRemainingSecs ?? 0);
      subLabel = "Rest & step away";
    } else if (remainingSecs !== null) {
      const total = Math.max(1, elapsedSecs + remainingSecs);
      progress = Math.max(0, Math.min(1, remainingSecs / total));
      displayClock = formatClock(remainingSecs);
      subLabel =
        isPaused
          ? "Paused"
          : mode === "pomodoro"
          ? `Round ${round} of ${totalRounds} · Quality ${qualityScore}`
          : `Quality ${qualityScore} · Active`;
    } else {
      progress = (elapsedSecs % 3600) / 3600;
      displayClock = formatClock(elapsedSecs);
      subLabel = isPaused ? "Paused" : `Flowing · Quality ${qualityScore}`;
    }
  } else if (mode === "open_flow") {
    progress = 0.25;
    displayClock = "∞";
  }

  const accent = isBreak
    ? "var(--accent-sage)"
    : isPaused
    ? "#B8AFA2"
    : "var(--accent-amber)";

  const glowColor = isBreak
    ? "rgba(139, 168, 136, 0.22)"
    : isPaused
    ? "rgba(184, 175, 162, 0.10)"
    : "rgba(229, 169, 82, 0.24)";

  const angleToMinutes = (clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = clientX - (rect.left + rect.width / 2);
    const y = clientY - (rect.top + rect.height / 2);
    let ang = Math.atan2(y, x) + Math.PI / 2;
    if (ang < 0) ang += Math.PI * 2;
    const raw = (ang / (Math.PI * 2)) * maxIdleMinutes;
    const snapped = Math.max(5, Math.min(maxIdleMinutes, Math.round(raw / 5) * 5));
    onSelectMinutes(snapped);
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!isIdle || mode === "open_flow") return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 5 : -5;
    onSelectMinutes(Math.max(5, Math.min(maxIdleMinutes, selectedMinutes + delta)));
  };

  const dashOffset = circumference * (1 - progress);
  const knobAngle = -Math.PI / 2 + progress * Math.PI * 2;
  const knobX = cx + r * Math.cos(knobAngle);
  const knobY = cy + r * Math.sin(knobAngle);

  // Subtle clock tick marks (60 ticks, 12 major)
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const major = i % 5 === 0;
    const a = -Math.PI / 2 + (i / 60) * Math.PI * 2;
    const rIn = major ? r - 20 : r - 14;
    const rOut = r - 10;
    return {
      x1: cx + rIn * Math.cos(a),
      y1: cy + rIn * Math.sin(a),
      x2: cx + rOut * Math.cos(a),
      y2: cy + rOut * Math.sin(a),
      major,
    };
  });

  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ width: size, height: size }}
      onWheel={handleWheel}
    >
      {/* Ambient breathing glow behind dial */}
      <div
        className={`absolute inset-8 rounded-full blur-3xl pointer-events-none transition-colors duration-700 ${
          !isIdle && !isPaused ? "animate-breath" : ""
        }`}
        style={{ background: glowColor }}
      />

      <svg
        ref={svgRef}
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className={isIdle && mode !== "open_flow" ? "cursor-pointer" : ""}
        onPointerDown={(e) => {
          if (!isIdle || mode === "open_flow") return;
          (e.target as Element).setPointerCapture(e.pointerId);
          setDragging(true);
          angleToMinutes(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!dragging || !isIdle || mode === "open_flow") return;
          angleToMinutes(e.clientX, e.clientY);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        {/* Outer quiet horizon circle */}
        <circle
          cx={cx}
          cy={cy}
          r={r + 14}
          fill="none"
          stroke="rgba(244, 239, 230, 0.05)"
          strokeWidth={1}
        />

        {/* Dial face */}
        <circle
          cx={cx}
          cy={cy}
          r={r - 24}
          fill="rgba(27, 24, 21, 0.72)"
          stroke="rgba(244, 239, 230, 0.06)"
          strokeWidth={1}
        />

        {/* Tick marks */}
        {ticks.map((t, i) => (
          <line
            key={i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.major ? "rgba(244, 239, 230, 0.24)" : "rgba(244, 239, 230, 0.08)"}
            strokeWidth={t.major ? 1.5 : 1}
            strokeLinecap="round"
          />
        ))}

        {/* Track */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="rgba(244, 239, 230, 0.08)"
          strokeWidth={5}
        />

        {/* Active arc */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={accent}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{
            transition: dragging
              ? "none"
              : "stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1), stroke 400ms ease",
          }}
        />

        {/* Sun knob indicator */}
        {(isIdle ? mode !== "open_flow" : true) && (
          <g style={{ transition: dragging ? "none" : "transform 450ms cubic-bezier(0.22, 1, 0.36, 1)" }}>
            <circle cx={knobX} cy={knobY} r={11} fill={glowColor} />
            <circle
              cx={knobX}
              cy={knobY}
              r={5.5}
              fill={accent}
              stroke="var(--bg-base)"
              strokeWidth={2}
            />
          </g>
        )}
      </svg>

      {/* Center readout */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
        <span
          className="text-[11px] uppercase tracking-[0.2em] mb-2 font-medium"
          style={{ color: isBreak ? "var(--accent-sage)" : "var(--ink-muted)" }}
        >
          {isIdle
            ? mode === "deep_block"
              ? "Deep Block"
              : mode === "pomodoro"
              ? "Pomodoro"
              : "Open Flow"
            : isBreak
            ? "Break"
            : isPaused
            ? "Paused"
            : "In Session"}
        </span>

        <div
          className="font-mono-tab font-medium tracking-tight leading-none"
          style={{
            fontSize: displayClock.length > 5 ? 46 : 58,
            color: "var(--ink-primary)",
          }}
        >
          {displayClock}
        </div>

        <span className="mt-3 text-xs" style={{ color: "var(--ink-secondary)" }}>
          {subLabel}
        </span>

        {!isIdle && activeNote && (
          <span
            className="mt-2 text-[11px] px-2.5 py-0.5 rounded-full truncate max-w-[180px]"
            style={{
              background: "rgba(244, 239, 230, 0.06)",
              color: "var(--ink-secondary)",
            }}
          >
            {activeNote}
          </span>
        )}
      </div>
    </div>
  );
};
