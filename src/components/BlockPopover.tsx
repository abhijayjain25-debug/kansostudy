import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Globe,
  Home,
  PlaySquare,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { api, isTauriRuntime } from "../api";
import { soundEngine } from "../audio";
import {
  BlocklistConfig,
  InstalledAppInfo,
  StudyChannel,
  StudyWebsite,
  faviconUrl,
} from "../types";
import { BrandIcon } from "./BrandIcon";

interface BlockPopoverProps {
  blocklist: BlocklistConfig;
  installedApps: InstalledAppInfo[];
  onSave: (next: BlocklistConfig) => void;
  onRefreshApps: () => void;
  onClose: () => void;
}

type PopScreen = "main" | "yt_study" | "browser_study";

const SUGGESTED_SITES: StudyWebsite[] = [
  { domain: "wikipedia.org", name: "Wikipedia" },
  { domain: "khanacademy.org", name: "Khan Academy" },
  { domain: "stackoverflow.com", name: "Stack Overflow" },
  { domain: "developer.mozilla.org", name: "MDN Web Docs" },
  { domain: "arxiv.org", name: "arXiv" },
  { domain: "docs.google.com", name: "Google Docs" },
];

const POPULAR_SITES = [
  "reddit.com",
  "instagram.com",
  "x.com",
  "netflix.com",
  "facebook.com",
  "web.whatsapp.com",
  "twitch.tv",
  "tiktok.com",
];

const Toggle: React.FC<{ on: boolean; onClick: () => void }> = ({ on, onClick }) => (
  <button
    type="button"
    onMouseEnter={() => soundEngine.playHover()}
    onClick={(e) => {
      e.stopPropagation();
      soundEngine.playToggle(!on);
      onClick();
    }}
    className="w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer"
    style={{
      background: on ? "#8CD2FF" : "rgba(255,255,255,0.16)",
      justifyContent: on ? "flex-end" : "flex-start",
    }}
  >
    <span
      className="w-5 h-5 rounded-full transition-colors"
      style={{ background: on ? "#070A0F" : "#E6F0FA" }}
    />
  </button>
);

export const BlockPopover: React.FC<BlockPopoverProps> = ({
  blocklist,
  installedApps,
  onSave,
  onRefreshApps,
  onClose,
}) => {
  const [screen, setScreen] = useState<PopScreen>("main");
  const [query, setQuery] = useState("");
  const [ytQuery, setYtQuery] = useState("");
  const [ytResults, setYtResults] = useState<StudyChannel[]>([]);
  const [ytSuggested, setYtSuggested] = useState<StudyChannel[]>([]);
  const [ytSearching, setYtSearching] = useState(false);
  const [siteInput, setSiteInput] = useState("");
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [onClose]);

  useEffect(() => {
    if (screen === "yt_study" && ytSuggested.length === 0 && isTauriRuntime()) {
      void api.getSuggestedChannels().then(setYtSuggested);
    }
  }, [screen, ytSuggested.length]);

  useEffect(() => {
    if (screen !== "yt_study") return;
    const trimmed = ytQuery.trim();
    if (trimmed.length < 2) {
      setYtResults([]);
      setYtSearching(false);
      return;
    }
    setYtSearching(true);
    const t = setTimeout(() => {
      if (isTauriRuntime()) {
        void api
          .searchYoutubeChannels(trimmed)
          .then(setYtResults)
          .finally(() => setYtSearching(false));
      } else {
        setYtSearching(false);
      }
    }, 340);
    return () => clearTimeout(t);
  }, [ytQuery, screen]);

  const yt = blocklist.youtube;
  const br = blocklist.browsers;
  const totalBlocked =
    blocklist.blocked_apps.length +
    blocklist.blocked_domains.length +
    (yt.block_all || yt.block_shorts || yt.block_homepage || yt.study_mode ? 1 : 0) +
    (br.block_browsers || br.block_adult || br.study_mode ? 1 : 0);

  const toggleDomain = (domain: string) => {
    const d = domain.toLowerCase();
    const exists = blocklist.blocked_domains.includes(d);
    onSave({
      ...blocklist,
      blocked_domains: exists
        ? blocklist.blocked_domains.filter((x) => x !== d)
        : [...blocklist.blocked_domains, d],
    });
  };

  const toggleApp = (exe: string) => {
    const e = exe.toLowerCase();
    const exists = blocklist.blocked_apps.includes(e);
    onSave({
      ...blocklist,
      blocked_apps: exists
        ? blocklist.blocked_apps.filter((x) => x !== e)
        : [...blocklist.blocked_apps, e],
    });
  };

  const addChannel = (ch: StudyChannel) => {
    soundEngine.playClick();
    if (yt.allowed_channels.some((c) => c.id === ch.id || c.name === ch.name)) return;
    onSave({ ...blocklist, youtube: { ...yt, allowed_channels: [ch, ...yt.allowed_channels] } });
  };

  const removeChannel = (id: string) => {
    soundEngine.playClick();
    onSave({
      ...blocklist,
      youtube: { ...yt, allowed_channels: yt.allowed_channels.filter((c) => c.id !== id) },
    });
  };

  const addWebsite = (raw: string, friendlyName?: string) => {
    const d = raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    if (!d || !d.includes(".")) return;
    if (br.allowed_websites.some((w) => w.domain === d)) return;
    soundEngine.playClick();
    const name = friendlyName || d.split(".")[0].replace(/^./, (c) => c.toUpperCase());
    onSave({
      ...blocklist,
      browsers: { ...br, allowed_websites: [{ domain: d, name }, ...br.allowed_websites] },
    });
    setSiteInput("");
  };

  const removeWebsite = (domain: string) => {
    soundEngine.playClick();
    onSave({
      ...blocklist,
      browsers: { ...br, allowed_websites: br.allowed_websites.filter((w) => w.domain !== domain) },
    });
  };

  const q = query.trim().toLowerCase();
  const isTypedDomain = q.includes(".") && !q.includes(" ") && !q.endsWith(".exe");

  const filteredApps = installedApps.filter(
    (a) =>
      !q ||
      a.display_name.toLowerCase().includes(q) ||
      a.exe_name.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q)
  );
  const filteredDomains = Array.from(new Set([...blocklist.blocked_domains, ...POPULAR_SITES])).filter(
    (d) => !q || d.includes(q)
  );

  // YouTube Study Mode drill-down
  if (screen === "yt_study") {
    const listToSuggest =
      ytQuery.trim().length >= 2
        ? ytResults
        : ytSuggested.filter((s) => !yt.allowed_channels.some((c) => c.id === s.id));
    return (
      <div ref={ref} className="popover-shell rounded-3xl w-[392px] max-h-[540px] flex flex-col overflow-hidden animate-pop">
        <div className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-white/5">
          <button
            onClick={() => {
              soundEngine.playClick();
              setScreen("main");
            }}
            className="flex items-center gap-1.5 text-sm font-semibold text-white hover:opacity-80 cursor-pointer"
          >
            <ChevronLeft size={17} /> YouTube Study Mode
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setScreen("main");
            }}
            className="text-xs font-semibold text-[#8CD2FF] cursor-pointer"
          >
            Done
          </button>
        </div>

        <div className="px-4 pt-3 pb-2">
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-[#8CD2FF]/15">
            <Search size={15} className="text-[#7D91A8]" />
            <input
              autoFocus
              value={ytQuery}
              onChange={(e) => setYtQuery(e.target.value)}
              placeholder="Search any YouTube channel..."
              className="flex-1 bg-transparent text-[13px] text-white placeholder-[#7D91A8] outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto scroll-quiet px-4 pb-4">
          {(ytSearching || listToSuggest.length > 0) && (
            <div className="mb-3">
              <div className="text-[11px] font-medium text-[#7D91A8] px-1 py-1.5">
                {ytQuery.trim().length >= 2
                  ? ytSearching
                    ? "Searching YouTube..."
                    : `Results (${ytResults.length})`
                  : "Suggested study channels"}
              </div>
              <div className="flex flex-col gap-1">
                {listToSuggest.map((ch) => {
                  const already = yt.allowed_channels.some((c) => c.id === ch.id);
                  return (
                    <div
                      key={ch.id}
                      onMouseEnter={() => soundEngine.playHover()}
                      className="flex items-center justify-between gap-2.5 px-2 py-2 rounded-xl hover:bg-white/[0.06]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {ch.avatar_url ? (
                          <img src={ch.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover bg-white/10 shrink-0" />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#1C2A40] flex items-center justify-center text-xs font-bold text-[#8CD2FF] shrink-0">
                            {ch.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-white truncate">{ch.name}</div>
                          <div className="text-[11px] text-[#7D91A8] truncate">{ch.subscribers || ch.handle}</div>
                        </div>
                      </div>
                      <button
                        onClick={() => (already ? removeChannel(ch.id) : addChannel(ch))}
                        className="px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer"
                        style={{
                          background: already ? "rgba(255,255,255,0.08)" : "#8CD2FF",
                          color: already ? "#A8B8CC" : "#070A0F",
                        }}
                      >
                        {already ? "Added" : "Add +"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="text-[11px] font-medium text-[#7D91A8] px-1 py-1.5">
            Your study channels · {yt.allowed_channels.length}
          </div>
          <div className="flex flex-col gap-1">
            {yt.allowed_channels.map((ch) => (
              <div key={ch.id} className="flex items-center justify-between gap-2.5 px-2 py-2 rounded-xl hover:bg-white/[0.04]">
                <div className="flex items-center gap-3 min-w-0">
                  {ch.avatar_url ? (
                    <img src={ch.avatar_url} alt="" className="w-9 h-9 rounded-full object-cover bg-white/10 shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#1A293F] flex items-center justify-center text-xs font-bold text-[#8CD2FF] shrink-0">
                      {ch.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-white truncate">{ch.name}</div>
                    <div className="text-[11px] text-[#7D91A8] truncate">{ch.subscribers || ch.handle}</div>
                  </div>
                </div>
                <button
                  onClick={() => removeChannel(ch.id)}
                  className="text-xs text-[#7D91A8] hover:text-[#F26D7D] shrink-0 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Browser Study Mode drill-down
  if (screen === "browser_study") {
    const suggestions = SUGGESTED_SITES.filter(
      (s) => !br.allowed_websites.some((w) => w.domain === s.domain)
    );
    return (
      <div ref={ref} className="popover-shell rounded-3xl w-[392px] max-h-[540px] flex flex-col overflow-hidden animate-pop">
        <div className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-white/5">
          <button
            onClick={() => {
              soundEngine.playClick();
              setScreen("main");
            }}
            className="flex items-center gap-1.5 text-sm font-semibold text-white hover:opacity-80 cursor-pointer"
          >
            <ChevronLeft size={17} /> Browser Study Mode
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              setScreen("main");
            }}
            className="text-xs font-semibold text-[#8CD2FF] cursor-pointer"
          >
            Done
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addWebsite(siteInput);
          }}
          className="px-4 pt-3 pb-2"
        >
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-[#8CD2FF]/15">
            <Search size={15} className="text-[#7D91A8]" />
            <input
              autoFocus
              value={siteInput}
              onChange={(e) => setSiteInput(e.target.value)}
              placeholder="Type or paste a website to allow"
              className="flex-1 bg-transparent text-[13px] text-white placeholder-[#7D91A8] outline-none"
            />
          </div>
        </form>

        <div className="flex-1 overflow-y-auto scroll-quiet px-4 pb-4">
          <div className="text-[11px] font-medium text-[#7D91A8] px-1 py-1.5">
            Your study websites · {br.allowed_websites.length}
          </div>
          <div className="flex flex-col gap-1 mb-3">
            {br.allowed_websites.map((w) => (
              <div key={w.domain} className="flex items-center justify-between gap-2.5 px-2 py-2 rounded-xl hover:bg-white/[0.04]">
                <div className="flex items-center gap-3 min-w-0">
                  <img src={faviconUrl(w.domain, 64)} alt="" className="w-8 h-8 rounded-lg bg-white/10 p-1 object-contain shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-white truncate">{w.name}</div>
                    <div className="text-[11px] text-[#7D91A8] truncate">{w.domain}</div>
                  </div>
                </div>
                <button
                  onClick={() => removeWebsite(w.domain)}
                  className="text-xs text-[#7D91A8] hover:text-[#F26D7D] cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          {suggestions.length > 0 && (
            <>
              <div className="text-[11px] font-medium text-[#7D91A8] px-1 py-1.5">Suggested</div>
              <div className="flex flex-col gap-1">
                {suggestions.map((s) => (
                  <div
                    key={s.domain}
                    onMouseEnter={() => soundEngine.playHover()}
                    className="flex items-center justify-between gap-2.5 px-2 py-2 rounded-xl hover:bg-white/[0.05]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={faviconUrl(s.domain, 64)} alt="" className="w-8 h-8 rounded-lg bg-white/10 p-1 object-contain shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-white truncate">{s.name}</div>
                        <div className="text-[11px] text-[#7D91A8] truncate">{s.domain}</div>
                      </div>
                    </div>
                    <button
                      onClick={() => addWebsite(s.domain, s.name)}
                      className="px-3 py-1.5 rounded-full bg-[#8CD2FF] text-[#070A0F] text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      Add +
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className="popover-shell rounded-3xl w-[392px] max-h-[560px] flex flex-col overflow-hidden animate-pop">
      <div className="px-4 pt-4 pb-2.5 flex items-center justify-between">
        <span className="text-sm font-semibold text-white">Select apps to block</span>
        <span className="text-xs font-mono-tab text-[#8CD2FF]">{totalBlocked} active</span>
      </div>

      <div className="px-4 pb-3">
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-[#8CD2FF]/12">
          <Search size={15} className="text-[#7D91A8]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && isTypedDomain) {
                toggleDomain(q);
                setQuery("");
              }
            }}
            placeholder="Search apps or type a website"
            className="flex-1 bg-transparent text-[13px] text-white placeholder-[#7D91A8] outline-none"
          />
          {q && (
            <button onClick={() => setQuery("")} className="text-[11px] text-[#7D91A8] hover:text-white cursor-pointer">
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scroll-quiet px-4 pb-4">
        {isTypedDomain && !blocklist.blocked_domains.includes(q) && (
          <button
            onClick={() => {
              soundEngine.playClick();
              toggleDomain(q);
              setQuery("");
            }}
            className="w-full mb-2.5 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#8CD2FF]/14 hover:bg-[#8CD2FF]/22 text-xs text-white cursor-pointer"
          >
            <Plus size={14} className="text-[#8CD2FF]" /> Block website <strong>{q}</strong>
          </button>
        )}

        {/* YouTube */}
        {!q && (
          <div className="mb-2.5">
            <div className="flex items-center justify-between px-1.5 py-1.5">
              <div className="flex items-center gap-3">
                <BrandIcon id="youtube.com" size={32} />
                <div>
                  <div className="text-[13.5px] font-semibold text-white leading-tight">YouTube</div>
                  <div className="text-[11px] text-[#7D91A8]">youtube.com</div>
                </div>
              </div>
              <Toggle on={yt.block_all} onClick={() => onSave({ ...blocklist, youtube: { ...yt, block_all: !yt.block_all } })} />
            </div>

            <div className="ml-5 pl-4 border-l border-[#8CD2FF]/20 flex flex-col gap-0.5 mt-1">
              <div
                onMouseEnter={() => soundEngine.playHover()}
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-white/[0.05]"
              >
                <span className="flex items-center gap-2.5 text-[13px] text-[#E6EFF8]">
                  <PlaySquare size={14} className="text-[#8CD2FF]" /> Block Shorts
                </span>
                <Toggle on={yt.block_shorts} onClick={() => onSave({ ...blocklist, youtube: { ...yt, block_shorts: !yt.block_shorts } })} />
              </div>

              <div
                onMouseEnter={() => soundEngine.playHover()}
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-white/[0.05]"
              >
                <span className="flex items-center gap-2.5 text-[13px] text-[#E6EFF8]">
                  <Home size={14} className="text-[#8CD2FF]" /> Block homepage
                </span>
                <Toggle on={yt.block_homepage} onClick={() => onSave({ ...blocklist, youtube: { ...yt, block_homepage: !yt.block_homepage } })} />
              </div>

              <div
                onMouseEnter={() => soundEngine.playHover()}
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-white/[0.05]"
              >
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setScreen("yt_study");
                  }}
                  className="text-left flex items-center gap-2.5 cursor-pointer flex-1 min-w-0"
                >
                  <Globe size={14} className="text-[#8CD2FF] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[13px] text-white font-medium leading-tight">Study Mode</div>
                    <div className="text-[11px] text-[#7D91A8] flex items-center gap-0.5">
                      {yt.allowed_channels.length} channels allowed <ChevronRight size={12} />
                    </div>
                  </div>
                </button>
                <Toggle on={yt.study_mode} onClick={() => onSave({ ...blocklist, youtube: { ...yt, study_mode: !yt.study_mode } })} />
              </div>
            </div>
          </div>
        )}

        {/* Browser apps */}
        {!q && (
          <div className="mb-3 pt-1">
            <div className="flex items-center justify-between px-1.5 py-1.5">
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2.5 shrink-0">
                  <BrandIcon id="chrome.exe" size={26} />
                  <BrandIcon id="msedge.exe" size={26} />
                  <BrandIcon id="firefox.exe" size={26} />
                </div>
                <div>
                  <div className="text-[13.5px] font-semibold text-white leading-tight">Browser apps</div>
                  <div className="text-[11px] text-[#7D91A8]">Chrome, Edge, Firefox +3</div>
                </div>
              </div>
              <Toggle on={br.block_browsers} onClick={() => onSave({ ...blocklist, browsers: { ...br, block_browsers: !br.block_browsers } })} />
            </div>

            <div className="ml-5 pl-4 border-l border-[#8CD2FF]/20 flex flex-col gap-0.5 mt-1">
              <div
                onMouseEnter={() => soundEngine.playHover()}
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-white/[0.05]"
              >
                <span className="flex items-center gap-2.5 text-[13px] text-[#E6EFF8]">
                  <ShieldAlert size={14} className="text-[#8CD2FF]" /> Block adult content
                </span>
                <Toggle on={br.block_adult} onClick={() => onSave({ ...blocklist, browsers: { ...br, block_adult: !br.block_adult } })} />
              </div>

              <div
                onMouseEnter={() => soundEngine.playHover()}
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-white/[0.05]"
              >
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setScreen("browser_study");
                  }}
                  className="text-left flex items-center gap-2.5 cursor-pointer flex-1 min-w-0"
                >
                  <Globe size={14} className="text-[#8CD2FF] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[13px] text-white font-medium leading-tight">Study Mode</div>
                    <div className="text-[11px] text-[#7D91A8] flex items-center gap-0.5">
                      {br.allowed_websites.length} websites allowed <ChevronRight size={12} />
                    </div>
                  </div>
                </button>
                <Toggle on={br.study_mode} onClick={() => onSave({ ...blocklist, browsers: { ...br, study_mode: !br.study_mode } })} />
              </div>
            </div>
          </div>
        )}

        {/* Popular websites */}
        <div className="pt-2.5 border-t border-white/[0.07]">
          <div className="flex items-center justify-between px-1.5 pb-1.5 text-[11px] font-medium text-[#7D91A8]">
            <span>Websites · {blocklist.blocked_domains.length} blocked</span>
            {blocklist.blocked_domains.length > 0 && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onSave({ ...blocklist, blocked_domains: [] });
                }}
                className="hover:text-white cursor-pointer"
              >
                Unblock all
              </button>
            )}
          </div>
          <div className="flex flex-col gap-0.5 mb-2">
            {filteredDomains.map((dom) => {
              const on = blocklist.blocked_domains.includes(dom);
              return (
                <div
                  key={dom}
                  onMouseEnter={() => soundEngine.playHover()}
                  className="flex items-center justify-between px-2 py-2 rounded-xl hover:bg-white/[0.05]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <BrandIcon id={dom} size={30} />
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-white truncate capitalize">
                        {dom.split(".")[0]}
                      </div>
                      <div className="text-[11px] text-[#7D91A8] truncate">{dom}</div>
                    </div>
                  </div>
                  <Toggle on={on} onClick={() => toggleDomain(dom)} />
                </div>
              );
            })}
          </div>
        </div>

        {/* All installed PC apps WITH REAL WINDOWS ICONS! */}
        <div className="pt-2.5 border-t border-white/[0.07]">
          <div className="flex items-center justify-between px-1.5 pb-1.5 text-[11px] font-medium text-[#7D91A8]">
            <span>Your PC apps · {installedApps.length} detected</span>
            <button
              onClick={() => {
                soundEngine.playClick();
                onRefreshApps();
              }}
              className="flex items-center gap-1 hover:text-[#8CD2FF] cursor-pointer"
            >
              <RefreshCw size={11} /> Rescan
            </button>
          </div>
          <div className="flex flex-col gap-0.5">
            {filteredApps.slice(0, q ? 80 : 40).map((app) => {
              const on = blocklist.blocked_apps.includes(app.exe_name.toLowerCase());
              return (
                <div
                  key={app.exe_name}
                  onMouseEnter={() => soundEngine.playHover()}
                  className="flex items-center justify-between px-2 py-2 rounded-xl hover:bg-white/[0.05]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <BrandIcon id={app.exe_name} size={30} iconDataUrl={app.icon_data_url} />
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-white truncate">{app.display_name}</div>
                      <div className="text-[11px] text-[#7D91A8] truncate">{app.category}</div>
                    </div>
                  </div>
                  <Toggle on={on} onClick={() => toggleApp(app.exe_name)} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
