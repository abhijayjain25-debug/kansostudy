import React from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  BarChart3,
  CalendarClock,
  ChevronLeft,
  Compass,
  Dumbbell,
  Minus,
  Snowflake,
  Square,
  Timer,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { isTauriRuntime } from "../api";
import { soundEngine } from "../audio";
import { NavTab } from "../types";

interface TitleBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  displayName: string;
  rpgEnabled: boolean;
  snowEnabled: boolean;
  uiSoundsEnabled: boolean;
  boostMult: number;
  onToggleSnow: () => void;
  onToggleUiSounds: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  activeTab,
  onSelectTab,
  displayName,
  rpgEnabled,
  snowEnabled,
  uiSoundsEnabled,
  boostMult,
  onToggleSnow,
  onToggleUiSounds,
}) => {
  const win = isTauriRuntime() ? getCurrentWindow() : null;
  const initial = (displayName.trim()[0] || "K").toUpperCase();

  const tabs: { id: NavTab; label: string; icon: typeof Timer }[] = rpgEnabled
    ? [
        { id: "focus", label: "Focus", icon: Timer },
        { id: "basecamp", label: "Basecamp", icon: Compass },
        { id: "training", label: "Training", icon: Dumbbell },
        { id: "schedules", label: "Schedules", icon: CalendarClock },
        { id: "stats", label: "Stats", icon: BarChart3 },
      ]
    : [
        { id: "focus", label: "Focus", icon: Timer },
        { id: "schedules", label: "Schedules", icon: CalendarClock },
        { id: "stats", label: "Stats", icon: BarChart3 },
      ];

  return (
    <header className="drag-region h-[72px] px-6 flex items-center justify-between shrink-0 relative z-30 animate-chrome-down">
      {/* Left: Avatar / Back + brand */}
      <div className="no-drag min-w-[160px] flex items-center gap-3">
        {activeTab === "profile" ? (
          <button
            onMouseEnter={() => soundEngine.playHover()}
            onClick={() => {
              soundEngine.playClick();
              onSelectTab("focus");
            }}
            className="w-10 h-10 rounded-full flex items-center justify-center frost-pill text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ChevronLeft size={20} />
          </button>
        ) : (
          <button
            onMouseEnter={() => soundEngine.playHover()}
            onClick={() => {
              soundEngine.playClick();
              onSelectTab("profile");
            }}
            className="w-10 h-10 rounded-full flex items-center justify-center font-display font-extrabold text-sm cursor-pointer transition-transform hover:scale-105"
            style={{
              background: "linear-gradient(135deg, #F5F9FF, #C6E5FF)",
              color: "#090D14",
              boxShadow: "0 4px 18px rgba(140,210,255,0.22)",
            }}
            title="Profile & Settings"
          >
            {initial}
          </button>
        )}
        {boostMult > 1.01 && (
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#9BA8FF]/18 text-[#C8D0FF] border border-[#9BA8FF]/30">
            {boostMult}× EXP
          </span>
        )}
      </div>

      {/* Center: Bigger floating pill navigation with clean active highlight */}
      {activeTab !== "profile" && (
        <nav className="no-drag frost-pill flex items-center gap-1 p-1.5 rounded-full">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onMouseEnter={() => soundEngine.playHover()}
                onClick={() => {
                  soundEngine.playClick();
                  onSelectTab(t.id);
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-full text-[13.5px] font-semibold cursor-pointer active:scale-[0.97]"
                style={{
                  transition: "background 220ms cubic-bezier(0.22,1,0.36,1), color 180ms ease, box-shadow 220ms ease, transform 140ms ease",
                  background: active ? "rgba(140, 210, 255, 0.18)" : "transparent",
                  color: active ? "#F5F9FF" : "#7D91A8",
                  boxShadow: active ? "inset 0 0 0 1px rgba(140,210,255,0.34), 0 4px 16px rgba(140,210,255,0.12)" : "none",
                }}
              >
                <Icon size={14} className={active ? "text-[#8CD2FF]" : ""} />
                {t.label}
              </button>
            );
          })}
        </nav>
      )}

      {/* Right: Snow toggle, UI pop sounds toggle, window controls */}
      <div className="no-drag min-w-[160px] flex items-center justify-end gap-1.5">
        <button
          onMouseEnter={() => soundEngine.playHover()}
          onClick={() => {
            soundEngine.playToggle(!snowEnabled);
            onToggleSnow();
          }}
          title={snowEnabled ? "Turn snowfall off" : "Turn snowfall on"}
          className="w-9 h-9 rounded-xl flex items-center justify-center border transition-colors cursor-pointer"
          style={{
            background: snowEnabled ? "rgba(140,210,255,0.14)" : "transparent",
            borderColor: snowEnabled ? "rgba(140,210,255,0.3)" : "rgba(255,255,255,0.06)",
            color: snowEnabled ? "#8CD2FF" : "#66788E",
          }}
        >
          <Snowflake size={15} />
        </button>

        <button
          onMouseEnter={() => soundEngine.playHover()}
          onClick={() => {
            const next = !uiSoundsEnabled;
            onToggleUiSounds();
            if (next) setTimeout(() => soundEngine.playToggle(true), 20);
          }}
          title={uiSoundsEnabled ? "Mute interactive sounds" : "Enable interactive sounds"}
          className="w-9 h-9 rounded-xl flex items-center justify-center border transition-colors cursor-pointer mr-1"
          style={{
            background: uiSoundsEnabled ? "rgba(140,210,255,0.12)" : "transparent",
            borderColor: uiSoundsEnabled ? "rgba(140,210,255,0.25)" : "rgba(255,255,255,0.06)",
            color: uiSoundsEnabled ? "#CCEBF9" : "#66788E",
          }}
        >
          {uiSoundsEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>

        <button
          aria-label="Minimize"
          onClick={() => win?.minimize()}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7D91A8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Minus size={14} />
        </button>
        <button
          aria-label="Maximize"
          onClick={() => win?.toggleMaximize()}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7D91A8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Square size={11} />
        </button>
        <button
          aria-label="Close"
          onClick={() => win?.close()}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7D91A8] hover:text-white hover:bg-[#F26D7D]/80 transition-colors cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>
    </header>
  );
};
