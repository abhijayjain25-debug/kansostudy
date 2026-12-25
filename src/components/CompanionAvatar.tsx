import React from "react";

export interface CompanionMeta {
  id: "kuro" | "yuki" | "sora";
  name: string;
  role: string;
  rankTag: string;
  quote: string;
  accent: string;
}

export const COMPANIONS: CompanionMeta[] = [
  {
    id: "kuro",
    name: "Kuro",
    role: "Shadow Scholar",
    rankTag: "S-Rank · Midnight",
    quote: "Arise to the work. Quiet hours forge sharp minds.",
    accent: "#8CD2FF",
  },
  {
    id: "yuki",
    name: "Yuki",
    role: "Frost Tactician",
    rankTag: "A-Rank · Glacier",
    quote: "Cold discipline, warm rest. Never break the chain.",
    accent: "#BAE6FF",
  },
  {
    id: "sora",
    name: "Sora",
    role: "Aurora Strategist",
    rankTag: "A-Rank · Dawn",
    quote: "One less distraction. One chapter closer.",
    accent: "#7CE0C3",
  },
];

export function getCustomCompanionImage(id: string): string | null {
  try {
    return localStorage.getItem(`kanso_companion_img_${id}`);
  } catch {
    return null;
  }
}

export function setCustomCompanionImage(id: string, dataUrl: string | null) {
  try {
    if (dataUrl) localStorage.setItem(`kanso_companion_img_${id}`, dataUrl);
    else localStorage.removeItem(`kanso_companion_img_${id}`);
    window.dispatchEvent(new Event("kanso-companion-updated"));
  } catch {}
}

/** Clean minimal avatar slot that automatically displays the user's uploaded ChatGPT anime companion image when set! */
export const CompanionAvatar: React.FC<{
  id: string;
  size?: number;
  className?: string;
}> = ({ id, size = 76, className = "" }) => {
  const c = COMPANIONS.find((x) => x.id === id) ?? COMPANIONS[0];
  const [, force] = React.useReducer((x) => x + 1, 0);

  React.useEffect(() => {
    const h = () => force();
    window.addEventListener("kanso-companion-updated", h);
    return () => window.removeEventListener("kanso-companion-updated", h);
  }, []);

  const custom = getCustomCompanionImage(c.id);

  return (
    <div
      className={`relative rounded-2xl flex items-center justify-center overflow-hidden border shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 50% 25%, ${c.accent}24, #0A1019 78%)`,
        borderColor: `${c.accent}44`,
      }}
    >
      {custom ? (
        <img src={custom} alt={c.name} className="w-full h-full object-cover" />
      ) : (
        <div className="flex flex-col items-center justify-center text-center">
          <span
            className="font-display font-extrabold leading-none"
            style={{ fontSize: Math.round(size * 0.34), color: c.accent }}
          >
            {c.name[0]}
          </span>
          {size >= 64 && (
            <span className="text-[9px] uppercase tracking-widest text-[#7D91A8] mt-1">
              Add art
            </span>
          )}
        </div>
      )}
    </div>
  );
};
