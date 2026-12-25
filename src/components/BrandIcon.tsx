import React from "react";
import { faviconUrl } from "../types";

// Clean, authentic vector brand badges for popular websites/apps (zero ugly fallback letters!)
const VectorBadge: React.FC<{ id: string }> = ({ id }) => {
  switch (id) {
    case "youtube.com":
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#FF0033]">
          <svg viewBox="0 0 24 24" className="w-[56%] h-[56%]" fill="#FFFFFF">
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        </div>
      );
    case "reddit.com":
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#FF4500]">
          <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill="#FFFFFF">
            <circle cx="12" cy="13.5" r="6" />
            <circle cx="9.6" cy="13" r="1.1" fill="#FF4500" />
            <circle cx="14.4" cy="13" r="1.1" fill="#FF4500" />
            <path d="M9.5 16c1.5 1.1 3.5 1.1 5 0" stroke="#FF4500" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            <path d="M12 7.5l1.6-3 2.8.7" stroke="#fff" strokeWidth="1.4" fill="none" strokeLinecap="round" />
            <circle cx="17.2" cy="5.5" r="1.3" />
          </svg>
        </div>
      );
    case "instagram.com":
      return (
        <div
          className="w-full h-full flex items-center justify-center"
          style={{
            background: "radial-gradient(circle at 30% 107%, #fdf497 0%, #fd5949 45%, #d6249f 60%, #285AEB 90%)",
          }}
        >
          <svg viewBox="0 0 24 24" className="w-[60%] h-[60%]" fill="none" stroke="#fff" strokeWidth="2.1">
            <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.2" cy="6.8" r="1" fill="#fff" stroke="none" />
          </svg>
        </div>
      );
    case "x.com":
    case "twitter.com":
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#090B0E] border border-white/10">
          <svg viewBox="0 0 24 24" className="w-[52%] h-[52%]" fill="#FFFFFF">
            <path d="M18.2 3H21l-6.1 7 7.2 11h-5.6l-4.4-6.4L7 21H4.2l6.5-7.5L3.8 3h5.7l4 5.9L18.2 3zm-1 16.3h1.5L8.3 4.6H6.7l10.5 14.7z" />
          </svg>
        </div>
      );
    case "netflix.com":
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#0D0D0D]">
          <svg viewBox="0 0 24 24" className="w-[54%] h-[54%]" fill="#E50914">
            <path d="M6 3h3.6l4.8 11.2V3H18v18h-3.6L9.6 9.8V21H6V3z" />
          </svg>
        </div>
      );
    case "facebook.com":
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#1877F2]">
          <svg viewBox="0 0 24 24" className="w-[58%] h-[58%]" fill="#FFFFFF">
            <path d="M14 21v-8h2.7l.4-3H14V8.1c0-.9.3-1.5 1.6-1.5h1.6V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H8v3h2.5v8H14z" />
          </svg>
        </div>
      );
    case "whatsapp.com":
    case "web.whatsapp.com":
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#25D366]">
          <svg viewBox="0 0 24 24" className="w-[58%] h-[58%]" fill="#FFFFFF">
            <path d="M12 3a8.8 8.8 0 0 0-7.6 13.3L3 21l4.9-1.3A8.8 8.8 0 1 0 12 3zm4.8 12.2c-.2.6-1.2 1.1-1.7 1.1-.4 0-1 .1-3.1-.8-2.6-1.1-4.2-3.7-4.3-3.9-.1-.2-1-1.4-1-2.6s.6-1.8.9-2.1c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .6l-.4.5c-.2.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.7-.9c.2-.2.4-.2.6-.1l1.8.9c.3.1.5.2.5.4 0 .2 0 .8-.2 1.4z" />
          </svg>
        </div>
      );
    case "twitch.tv":
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#9146FF]">
          <svg viewBox="0 0 24 24" className="w-[54%] h-[54%]" fill="#FFFFFF">
            <path d="M4 3l-1 3.5V19h4v2h2l2-2h3l6-6V3H4zm14 9l-2.5 2.5H12L9.5 17v-2.5H6V5h12v7zm-3-5h-1.8v4.5H15V7zm-4.5 0H8.7v4.5h1.8V7z" />
          </svg>
        </div>
      );
    case "tiktok.com":
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#08080A]">
          <svg viewBox="0 0 24 24" className="w-[56%] h-[56%]" fill="#FFFFFF">
            <path d="M16.5 3c.3 2.1 1.8 3.6 4 3.9v2.8a6.9 6.9 0 0 1-4-1.3v6.2a5.5 5.5 0 1 1-4.8-5.4v2.9a2.7 2.7 0 1 0 2 2.6V3h2.8z" />
          </svg>
        </div>
      );
    case "chrome.exe":
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#FFFFFF]">
          <svg viewBox="0 0 48 48" className="w-[78%] h-[78%]">
            <circle cx="24" cy="24" r="21" fill="#4285F4" />
            <path d="M24 3a21 21 0 0 1 18.2 10.5H24a10.5 10.5 0 0 0-9.1 5.2L8.4 7.5A20.9 20.9 0 0 1 24 3z" fill="#EA4335" />
            <path d="M8.4 7.5l6.5 11.2A10.5 10.5 0 0 0 24 34.5L17.5 44A21 21 0 0 1 8.4 7.5z" fill="#34A853" />
            <path d="M42.2 13.5A21 21 0 0 1 17.5 44l6.5-9.5a10.5 10.5 0 0 0 9.1-15.8L42.2 13.5z" fill="#FBBC05" />
            <circle cx="24" cy="24" r="8.5" fill="#4285F4" stroke="#fff" strokeWidth="3.5" />
          </svg>
        </div>
      );
    case "msedge.exe":
      return (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0F76E5] via-[#1B9CE2] to-[#34D399]">
          <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="#FFFFFF">
            <path d="M12 3a9 9 0 1 0 7.7 13.6 5.2 5.2 0 0 1-5.8-.7 4 4 0 0 1-4.8-3.8c0-.5.1-1 .3-1.4h10.5A8.9 8.9 0 0 0 12 3z" />
          </svg>
        </div>
      );
    case "firefox.exe":
      return (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#FF980E] via-[#FF4F5E] to-[#9059FF]">
          <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="#FFFFFF">
            <circle cx="12" cy="12" r="5.5" opacity="0.92" />
          </svg>
        </div>
      );
    default:
      return null;
  }
};

const HAS_VECTOR = new Set([
  "youtube.com",
  "reddit.com",
  "instagram.com",
  "x.com",
  "twitter.com",
  "netflix.com",
  "facebook.com",
  "whatsapp.com",
  "web.whatsapp.com",
  "twitch.tv",
  "tiktok.com",
  "chrome.exe",
  "msedge.exe",
  "firefox.exe",
]);

export const BrandIcon: React.FC<{
  id: string;
  size?: number;
  tilt?: number;
  whiteFrame?: boolean;
  iconDataUrl?: string;
}> = ({ id, size = 32, tilt = 0, whiteFrame = false, iconDataUrl }) => {
  const key = id.toLowerCase();
  const isDomain = key.includes(".") && !key.endsWith(".exe");

  let content: React.ReactNode;
  if (iconDataUrl) {
    content = (
      <img
        src={iconDataUrl}
        alt={key}
        className="w-full h-full object-contain p-[2px]"
      />
    );
  } else if (HAS_VECTOR.has(key)) {
    content = <VectorBadge id={key} />;
  } else if (isDomain) {
    content = (
      <img
        src={faviconUrl(key, 64)}
        alt={key}
        className="w-full h-full object-contain p-1 bg-[#162030]"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
        }}
      />
    );
  } else {
    content = (
      <div
        className="w-full h-full flex items-center justify-center font-display font-bold text-[#DCE9F8]"
        style={{
          background: "linear-gradient(135deg, #1E2C42, #121A28)",
          fontSize: Math.round(size * 0.42),
        }}
      >
        {(key[0] || "A").toUpperCase()}
      </div>
    );
  }

  return (
    <div
      className="shrink-0 overflow-hidden"
      style={{
        width: size,
        height: size,
        padding: whiteFrame ? 3.5 : 0,
        borderRadius: whiteFrame ? Math.round(size * 0.28) : Math.round(size * 0.25),
        background: whiteFrame ? "#F4F8FD" : "transparent",
        boxShadow: whiteFrame
          ? "0 12px 28px rgba(0,0,0,0.52), 0 0 0 1px rgba(140,210,255,0.22)"
          : "0 2px 8px rgba(0,0,0,0.32)",
        transform: tilt ? `rotate(${tilt}deg)` : undefined,
        transition: "transform 220ms cubic-bezier(0.22, 1.3, 0.36, 1)",
      }}
    >
      <div
        className="w-full h-full overflow-hidden"
        style={{ borderRadius: whiteFrame ? Math.round(size * 0.22) : Math.round(size * 0.25) }}
      >
        {content}
      </div>
    </div>
  );
};
