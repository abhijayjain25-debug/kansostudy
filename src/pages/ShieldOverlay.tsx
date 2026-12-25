import React, { useEffect, useState } from "react";
import { ArrowLeft, Clock, Lock, Shield } from "lucide-react";
import { api, isTauriRuntime } from "../api";
import { ShieldPayload, formatClock } from "../types";

export const ShieldOverlay: React.FC = () => {
  const [payload, setPayload] = useState<ShieldPayload | null>(null);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    void api.onShield((p) => setPayload(p)).then((fn) => {
      unlisten = fn;
    });
    void api.getSnapshot().then((snap) => {
      if (snap.shield) setPayload(snap.shield);
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  if (!payload) return null;

  return (
    <div
      className="h-screen w-screen flex items-center justify-center p-8"
      style={{
        background: "rgba(12, 13, 13, 0.90)",
        backdropFilter: "blur(26px)",
      }}
    >
      <div className="popover-shell w-full max-w-md rounded-3xl p-8 text-center animate-pop">
        <div
          className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center mb-5"
          style={{
            background: "rgba(255,255,255,0.08)",
            color: "#FFFFFF",
          }}
        >
          <Shield size={22} />
        </div>

        <p className="text-[11px] uppercase tracking-[0.2em] text-[#8A8C88] mb-2">
          {payload.reason}
        </p>
        <h1 className="font-display font-extrabold text-3xl text-white leading-tight mb-2">
          Back to your work.
        </h1>
        <p className="text-sm text-[#A8A9A6] mb-5">
          <span className="font-semibold text-white">{payload.target_name}</span> is
          blocked until your focus session ends.
        </p>

        <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-white/[0.06] border border-white/[0.08] mb-7 text-xs">
          <span className="flex items-center gap-1.5 font-mono-tab text-white">
            <Clock size={12} />
            {payload.remaining_secs !== null
              ? `${formatClock(payload.remaining_secs)} left`
              : `${formatClock(payload.elapsed_secs)} focused`}
          </span>
          <span className="text-[#6E706C]">·</span>
          <span className="text-[#A8A9A6]">#{payload.blocked_attempts} caught</span>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            onClick={() => void api.shieldReturnToWork()}
            className="w-full py-3 rounded-full bg-[#8CD2FF] hover:bg-[#BAE6FF] text-[#070A0F] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <ArrowLeft size={15} />
            Return to focus
          </button>

          {!payload.strict ? (
            <button
              onClick={() => void api.shieldGrantPass()}
              className="w-full py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-[#D4D5D2] cursor-pointer"
            >
              Take a {payload.pass_minutes}-minute pass
            </button>
          ) : (
            <div className="flex items-center justify-center gap-1.5 text-xs text-[#F05A5A] pt-1">
              <Lock size={12} /> Strict mode locked until session ends
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
