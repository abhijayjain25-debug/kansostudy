import React, { useState } from "react";
import {
  Download,
  ExternalLink,
  KeyRound,
  RefreshCw,
  Shield,
  Sparkles,
} from "lucide-react";
import { api, isTauriRuntime } from "../api";
import {
  AppSettings,
  DashboardSnapshot,
  formatDurationShort,
  levelFromXp,
} from "../types";

interface ProfilePageProps {
  snapshot: DashboardSnapshot;
  onSaveSettings: (s: AppSettings) => void;
  onUpdateProgression: (args: {
    displayName?: string;
    subtitle?: string;
    rpgEnabled?: boolean;
  }) => void;
  onRefreshApps: () => void;
}

const Switch: React.FC<{ on: boolean; onClick: () => void }> = ({ on, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer"
    style={{
      background: on ? "#FFFFFF" : "rgba(255,255,255,0.16)",
      justifyContent: on ? "flex-end" : "flex-start",
    }}
  >
    <span
      className="w-5 h-5 rounded-full transition-colors"
      style={{ background: on ? "#111111" : "#E4E4E2" }}
    />
  </button>
);

export const ProfilePage: React.FC<ProfilePageProps> = ({
  snapshot,
  onSaveSettings,
  onUpdateProgression,
  onRefreshApps,
}) => {
  const s = snapshot.data.settings;
  const p = snapshot.data.progression;
  const lvl = levelFromXp(p.xp);
  const [nameDraft, setNameDraft] = useState(p.display_name || "Scholar");
  const [editing, setEditing] = useState(false);
  const [licenseDraft, setLicenseDraft] = useState(s.license_key ?? "");
  const [msg, setMsg] = useState("");

  const handleExport = async () => {
    const json = isTauriRuntime()
      ? await api.exportDataJson()
      : JSON.stringify(snapshot.data, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kanso-backup-${snapshot.today_key}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg("Backup downloaded.");
    setTimeout(() => setMsg(""), 2500);
  };

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden scroll-quiet">
      <div className="px-10 py-6 max-w-5xl mx-auto animate-pop">
      <h1 className="font-display font-extrabold text-3xl text-white mb-8">Profile</h1>

      {/* Hero identity row (clean Regain Screenshot 10 aesthetic) */}
      <div className="flex flex-wrap items-center justify-between gap-6 mb-10">
        <div className="flex items-center gap-6">
          <div
            className="w-28 h-28 rounded-full flex items-center justify-center font-display font-extrabold text-4xl shrink-0"
            style={{
              background: "#F5F5F0",
              color: "#111111",
              boxShadow: "0 12px 32px rgba(0,0,0,0.4)",
            }}
          >
            {(p.display_name.trim()[0] || "K").toUpperCase()}
          </div>

          <div>
            {!editing ? (
              <div className="text-3xl font-display font-bold text-white">
                {p.display_name || "Scholar"}
              </div>
            ) : (
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateProgression({ displayName: nameDraft });
                  setEditing(false);
                }}
              >
                <input
                  autoFocus
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="px-3 py-1 rounded-lg bg-white/10 text-white text-xl font-bold outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1 rounded-full bg-white text-[#111] text-xs font-bold cursor-pointer"
                >
                  Save
                </button>
              </form>
            )}
            <div className="text-sm text-[#8A8C88] mt-1">
              {formatDurationShort(p.lifetime_focus_secs)} lifetime · {p.lifetime_sessions} sessions
            </div>
            <button
              onClick={() => setEditing(true)}
              className="mt-3 px-4 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.12] text-xs font-medium text-white cursor-pointer"
            >
              Edit name
            </button>
          </div>
        </div>

        {/* Status / Rank badge */}
        <div className="flex flex-col items-start">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-extrabold bg-[#F5C242] text-[#111111] -rotate-2 mb-2">
            <Sparkles size={11} /> LV {lvl.level}
          </span>
          <div className="text-lg font-display font-bold text-white">{lvl.title}</div>
          <div className="text-xs text-[#8A8C88]">
            {s.license_key ? "Pro license saved locally" : "Free local-first edition"}
          </div>
        </div>
      </div>

      {/* Two-column clean grouped cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="flex flex-col gap-5">
          <div>
            <div className="text-xs text-[#8A8C88] mb-2 px-1">Experience</div>
            <div className="surface-card divide-y divide-white/[0.06]">
              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">
                    Anime Companion &amp; Quests
                  </div>
                  <div className="text-xs text-[#8A8C88] mt-0.5">
                    Show Basecamp, XP leveling, companions, and syllabus quests
                  </div>
                </div>
                <Switch
                  on={p.rpg_enabled}
                  onClick={() => onUpdateProgression({ rpgEnabled: !p.rpg_enabled })}
                />
              </div>

              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">
                    Snowfall Effect
                  </div>
                  <div className="text-xs text-[#8FA2B8] mt-0.5">
                    Gentle parallax snow across the Midnight Obsidian canvas
                  </div>
                </div>
                <Switch
                  on={s.snow_enabled}
                  onClick={() => onSaveSettings({ ...s, snow_enabled: !s.snow_enabled })}
                />
              </div>

              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">
                    Interactive Bubble-Pop Sounds
                  </div>
                  <div className="text-xs text-[#8FA2B8] mt-0.5">
                    Subtle hover ticks, clicks, toggles, and level-up chimes
                  </div>
                </div>
                <Switch
                  on={s.ui_sounds_enabled}
                  onClick={() =>
                    onSaveSettings({ ...s, ui_sounds_enabled: !s.ui_sounds_enabled })
                  }
                />
              </div>

              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">
                    Pause media when blocked
                  </div>
                  <div className="text-xs text-[#8FA2B8] mt-0.5">
                    Uses Windows Media Controls when a shield appears
                  </div>
                </div>
                <Switch
                  on={s.pause_media_on_block}
                  onClick={() =>
                    onSaveSettings({ ...s, pause_media_on_block: !s.pause_media_on_block })
                  }
                />
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs text-[#8A8C88] mb-2 px-1">General</div>
            <div className="surface-card divide-y divide-white/[0.06]">
              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">Start with Windows</div>
                  <div className="text-xs text-[#8A8C88] mt-0.5">
                    Keeps Kanso ready to block from the start
                  </div>
                </div>
                <Switch
                  on={s.start_with_windows}
                  onClick={() =>
                    onSaveSettings({ ...s, start_with_windows: !s.start_with_windows })
                  }
                />
              </div>

              <div className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-white">Close to system tray</div>
                  <div className="text-xs text-[#8A8C88] mt-0.5">
                    Keep sessions &amp; schedules alive when closing window
                  </div>
                </div>
                <Switch
                  on={s.close_to_tray}
                  onClick={() => onSaveSettings({ ...s, close_to_tray: !s.close_to_tray })}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <div className="text-xs text-[#8A8C88] mb-2 px-1">Data &amp; License</div>
            <div className="surface-card divide-y divide-white/[0.06]">
              <button
                onClick={onRefreshApps}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-white/[0.03] cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-white">
                  <RefreshCw size={15} className="text-[#8A8C88]" />
                  Rescan installed Windows apps ({snapshot.installed_apps_count})
                </span>
                <ExternalLink size={13} className="text-[#6E706C]" />
              </button>

              <button
                onClick={() => void handleExport()}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-white/[0.03] cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-white">
                  <Download size={15} className="text-[#8A8C88]" />
                  Export backup (JSON)
                </span>
                <span className="text-xs text-[#76D66B]">{msg}</span>
              </button>

              <div className="p-4">
                <div className="flex items-center gap-2 text-sm font-medium text-white mb-2">
                  <KeyRound size={14} className="text-[#F5C242]" /> Pro License Key
                </div>
                <div className="flex gap-2">
                  <input
                    value={licenseDraft}
                    onChange={(e) => setLicenseDraft(e.target.value)}
                    placeholder="KANSO-XXXX-XXXX"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.06] text-xs font-mono-tab text-white outline-none"
                  />
                  <button
                    onClick={() => {
                      onSaveSettings({ ...s, license_key: licenseDraft.trim() || null });
                      setMsg("Saved");
                      setTimeout(() => setMsg(""), 2000);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-white text-[#111] text-xs font-bold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>

              <div className="p-4 flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-white">Kanso 0.2.0</div>
                  <div className="text-xs text-[#8A8C88]">Local-first Windows edition</div>
                </div>
                <Shield size={15} className="text-[#76D66B]" />
              </div>
            </div>
          </div>

          <div className="surface-card p-4 flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-white">Quit Kanso</div>
              <div className="text-xs text-[#8A8C88]">
                Blocking stops until you open it again
              </div>
            </div>
            <button
              onClick={() => isTauriRuntime() && void api.quitApp()}
              className="px-4 py-1.5 rounded-full bg-white/[0.09] hover:bg-[#F05A5A]/80 text-xs font-semibold text-white cursor-pointer transition-colors"
            >
              Quit
            </button>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
