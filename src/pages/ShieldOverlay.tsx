import React, { useEffect, useState } from "react";
import { ArrowLeft, Lock, X } from "lucide-react";
import { api, isTauriRuntime } from "../api";
import { BrandIcon } from "../components/BrandIcon";
import { ShieldPayload, formatClock } from "../types";

export const ShieldOverlay: React.FC = () => {
  const [payload, setPayload] = useState<ShieldPayload | null>(null);
  const [tickNow, setTickNow] = useState(() => Date.now());
  const [receivedAt, setReceivedAt] = useState(() => Date.now());

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    const apply = (p: ShieldPayload | null) => {
      setPayload(p);
      const now = Date.now();
      setReceivedAt(now);
      setTickNow(now);
    };
    void api.onShield(apply).then((fn) => {
      unlisten = fn;
    });
    void api.getSnapshot().then((snap) => {
      if (snap.shield) apply(snap.shield);
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  // Smooth 1s local countdown between backend updates (zero unnecessary polling!)
  useEffect(() => {
    if (!payload) return;
    const id = window.setInterval(() => setTickNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [payload]);

  if (!payload) {
    return <div className="h-screen w-screen" style={{ background: "#070a0f" }} />;
  }

  const deltaSecs = Math.max(0, Math.floor((tickNow - receivedAt) / 1000));
  const liveRemaining =
    payload.remaining_secs !== null
      ? Math.max(0, payload.remaining_secs - deltaSecs)
      : null;
  const liveElapsed = payload.elapsed_secs + deltaSecs;

  const isBrowser =
    payload.target_kind === "domain" || payload.target_kind === "youtube";
  const isYt = payload.target_kind === "youtube";

  const iconKey = isYt ? "youtube.com" : payload.target_name;

  const ringSize = 196;
  const r = 84;
  const cx = ringSize / 2;
  const cy = ringSize / 2;
  const circ = 2 * Math.PI * r;
  const total =
    liveRemaining !== null ? Math.max(1, liveElapsed + liveRemaining) : 3600;
  const prog =
    liveRemaining !== null
      ? Math.max(0.02, Math.min(1, liveRemaining / total))
      : ((liveElapsed % 3600) / 3600) || 0.25;

  return (
    <div
      className="h-screen w-screen flex flex-col items-center justify-center p-6 select-none"
      style={{
        background:
          "radial-gradient(50% 48% at 50% 46%, rgba(140, 210, 255, 0.14), transparent 72%), #070a0f",
      }}
    >
      <div className="flex flex-col items-center text-center animate-system-in max-w-md">
        {/* Clean Regain-inspired Live Countdown Ring with Blocked App/Site Badge */}
        <div className="relative mb-6" style={{ width: ringSize, height: ringSize }}>
          <div
            className="absolute inset-4 rounded-full blur-2xl pointer-events-none animate-aura"
            style={{ background: "rgba(140, 210, 255, 0.20)" }}
          />
          <svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`}>
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="rgba(11, 16, 25, 0.85)"
              stroke="rgba(166, 212, 255, 0.14)"
              strokeWidth="8"
            />
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="#8CD2FF"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - prog)}
              transform={`rotate(-90 ${cx} ${cy})`}
              style={{
                transition: "stroke-dashoffset 450ms linear",
                filter: "drop-shadow(0 0 12px rgba(140,210,255,0.55))",
              }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-clock font-extrabold text-[34px] text-white leading-none">
              {liveRemaining !== null
                ? formatClock(liveRemaining)
                : formatClock(liveElapsed)}
            </span>
            <span className="text-[11px] font-medium text-[#7D91A8] mt-1.5">
              {liveRemaining !== null ? "remaining" : "focused"}
            </span>
          </div>

          {/* Tucked blocked app / website sticker badge */}
          <div className="absolute top-1 right-1">
            <div className="relative">
              <BrandIcon id={iconKey} size={46} tilt={7} whiteFrame />
              <span
                className="w-4 h-4 rounded-full absolute -bottom-1 -right-1 border-2 border-[#070a0f]"
                style={{ background: "#F26D7D" }}
              />
            </div>
          </div>
        </div>

        {/* Crisp Title & Reason */}
        <h1 className="font-display font-bold text-2xl text-white leading-snug mb-1.5">
          {isYt
            ? `${payload.target_name} is blocked`
            : `${payload.target_name} is blocked during focus`}
        </h1>
        <p className="text-sm text-[#8FA2B8] mb-7">
          {payload.reason}
          {payload.blocked_attempts > 1 ? ` · Caught ${payload.blocked_attempts}×` : ""}
        </p>

        {/* Contextual Actions (matches Regain's ultra-fast escape flow!) */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {isBrowser ? (
            <>
              <button
                onClick={() => void api.shieldCloseTab()}
                className="px-6 py-2.5 rounded-full bg-white text-[#070a0f] hover:bg-[#E4F2FF] text-sm font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
              >
                <X size={15} />
                Close tab
              </button>
              <button
                onClick={() => void api.shieldGoBack()}
                className="px-5 py-2.5 rounded-full frost-pill text-sm font-semibold text-[#D4E4F4] hover:text-white flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
              >
                <ArrowLeft size={14} />
                Go back
              </button>
            </>
          ) : (
            <button
              onClick={() => void api.shieldReturnToWork()}
              className="px-6 py-2.5 rounded-full bg-[#8CD2FF] hover:bg-[#BAE6FF] text-[#070a0f] text-sm font-bold flex items-center gap-2 cursor-pointer transition-all active:scale-95"
            >
              <ArrowLeft size={15} />
              Return to focus
            </button>
          )}
        </div>

        {/* Flexible pass vs Strict lock */}
        <div className="mt-5">
          {!payload.strict ? (
            <button
              onClick={() => void api.shieldGrantPass()}
              className="text-xs font-medium text-[#7D91A8] hover:text-[#CCEBF9] cursor-pointer transition-colors"
            >
              Take a {payload.pass_minutes}-minute pass
            </button>
          ) : (
            <div className="flex items-center justify-center gap-1.5 text-xs text-[#8FA2B8]">
              <Lock size={12} className="text-[#8CD2FF]" />
              Strict mode locked until session ends
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
