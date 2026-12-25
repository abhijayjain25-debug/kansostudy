import React, { useEffect, useRef, useState } from "react";
import { Sparkles, Trophy, Zap } from "lucide-react";
import { soundEngine } from "../audio";
import { CelebrationEvent } from "../types";

export const CelebrationModal: React.FC<{
  event: CelebrationEvent | null;
  onClose: () => void;
}> = ({ event, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pct, setPct] = useState(0);
  const [xpShown, setXpShown] = useState(0);

  useEffect(() => {
    if (!event) return;
    const isLevel = event.new_level > event.old_level;
    soundEngine.playComplete(isLevel);
    setPct(event.old_goal_pct);
    setXpShown(0);

    const t = setTimeout(() => setPct(event.new_goal_pct), 140);
    const start = performance.now();
    let rafXp = 0;
    const roll = (now: number) => {
      const p = Math.min(1, (now - start) / 850);
      const ease = 1 - Math.pow(1 - p, 3);
      setXpShown(Math.round(event.xp_earned * ease));
      if (p < 1) rafXp = requestAnimationFrame(roll);
    };
    rafXp = requestAnimationFrame(roll);

    // Frost-sparkle particle burst
    const canvas = canvasRef.current;
    let raf = 0;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const w = (canvas.width = window.innerWidth);
        const h = (canvas.height = window.innerHeight);
        const colors = ["#8CD2FF", "#FFFFFF", "#7CE0C3", "#A7B8FF"];
        const particles = Array.from({ length: isLevel ? 95 : 60 }, () => {
          const ang = Math.random() * Math.PI * 2;
          const spd = 2.5 + Math.random() * 8.5;
          return {
            x: w / 2,
            y: h / 2,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 2.5,
            r: 2 + Math.random() * 3.8,
            alpha: 1,
            color: colors[Math.floor(Math.random() * colors.length)],
          };
        });
        const tick = () => {
          ctx.clearRect(0, 0, w, h);
          let alive = false;
          for (const p of particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.16;
            p.alpha -= 0.014;
            if (p.alpha > 0) {
              alive = true;
              ctx.globalAlpha = Math.max(0, p.alpha);
              ctx.fillStyle = p.color;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.globalAlpha = 1;
          if (alive) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      }
    }

    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(rafXp);
    };
  }, [event]);

  if (!event) return null;
  const isLevel = event.new_level > event.old_level;
  const r = 56;
  const circ = 2 * Math.PI * r;
  const dash = circ * (1 - pct / 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{ background: "rgba(5, 8, 13, 0.78)", backdropFilter: "blur(18px)" }}
      onClick={onClose}
    >
      <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none" />

      <div
        className="popover-shell rounded-3xl p-8 max-w-md w-full text-center relative z-10 animate-system-in"
        onClick={(e) => e.stopPropagation()}
        style={{
          boxShadow: isLevel
            ? "0 0 80px rgba(140,210,255,0.28), 0 30px 80px rgba(0,0,0,0.7)"
            : "0 30px 80px rgba(0,0,0,0.68)",
        }}
      >
        <div
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.18em] mb-4"
          style={{
            background: isLevel ? "rgba(140,210,255,0.18)" : "rgba(124,224,195,0.14)",
            color: isLevel ? "#8CD2FF" : "#7CE0C3",
          }}
        >
          {isLevel ? <Trophy size={12} /> : <Sparkles size={12} />}
          {isLevel ? `System · Level ${event.old_level} → ${event.new_level}` : "System Notice"}
        </div>

        <h2 className="font-display font-extrabold text-3xl text-white mb-1">
          {event.title}
        </h2>
        <p className="text-sm text-[#A8B8CC] mb-6">{event.subtitle}</p>

        {/* Animated Daily Goal Sweep Ring */}
        <div className="relative w-36 h-36 mx-auto mb-6 flex items-center justify-center">
          <svg width="144" height="144" viewBox="0 0 144 144">
            <circle cx="72" cy="72" r={r} fill="none" stroke="rgba(166,212,255,0.12)" strokeWidth="10" />
            <circle
              cx="72"
              cy="72"
              r={r}
              fill="none"
              stroke={isLevel ? "#8CD2FF" : "#7CE0C3"}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dash}
              transform="rotate(-90 72 72)"
              style={{ transition: "stroke-dashoffset 950ms cubic-bezier(0.22,1,0.36,1)" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display font-extrabold text-2xl text-white font-mono-tab">
              {pct}%
            </span>
            <span className="text-[10px] uppercase tracking-wider text-[#66788E]">
              daily goal
            </span>
          </div>
        </div>

        {/* Rewards strip */}
        <div className="flex items-center justify-center gap-3 mb-7">
          <div className="px-4 py-2 rounded-2xl bg-[#8CD2FF]/12 border border-[#8CD2FF]/25">
            <div className="font-mono-tab font-bold text-lg text-[#8CD2FF]">
              +{xpShown} XP
            </div>
          </div>
          <div className="px-4 py-2 rounded-2xl bg-[#7CE0C3]/10 border border-[#7CE0C3]/25">
            <div className="font-mono-tab font-bold text-lg text-[#7CE0C3]">
              +{event.crystals_earned} ✦
            </div>
          </div>
          {event.boost_applied && (
            <div className="px-3 py-2 rounded-2xl bg-[#9BA8FF]/15 border border-[#9BA8FF]/30 text-xs font-bold text-[#C6CEFF] flex items-center gap-1">
              <Zap size={12} /> 1.5× Boost
            </div>
          )}
        </div>

        <button
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="w-full py-3.5 rounded-full bg-[#8CD2FF] hover:bg-[#B2E1FF] text-[#070A0F] font-bold text-sm cursor-pointer transition-colors"
        >
          Continue
        </button>
      </div>
    </div>
  );
};
