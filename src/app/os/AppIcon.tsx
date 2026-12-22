"use client";

import Image from "next/image";
import { APP_BY_ID, type AppId } from "./apps";

type AppIconProps = {
  app: AppId;
  size?: number;
  className?: string;
};

function Glyph({ app }: { app: AppId }) {
  const common = {
    fill: "none",
    stroke: "#ffffff",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (app) {
    case "home":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <path d="M4 11.5L12 4.5l8 7" />
          <path d="M6 10.2V19a1 1 0 001 1h3.4v-4.6h3.2V20H17a1 1 0 001-1v-8.8" />
        </svg>
      );
    case "about":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <circle cx="12" cy="8.2" r="3.7" />
          <path d="M4.8 20c.6-3.7 3.4-5.7 7.2-5.7s6.6 2 7.2 5.7" />
        </svg>
      );
    case "projects":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="1.8" />
          <rect x="13.3" y="3.5" width="7.2" height="7.2" rx="1.8" />
          <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="1.8" />
          <rect x="13.3" y="13.3" width="7.2" height="7.2" rx="1.8" />
        </svg>
      );
    case "skills":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <path d="M9 7.5L4.5 12 9 16.5" />
          <path d="M15 7.5L19.5 12 15 16.5" />
          <path d="M13.4 5.5l-2.8 13" />
        </svg>
      );
    case "experience":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <rect x="3.5" y="7.5" width="17" height="11.5" rx="2.2" />
          <path d="M9 7.5V6a1.6 1.6 0 011.6-1.6h2.8A1.6 1.6 0 0115 6v1.5" />
          <path d="M3.5 12.6h17" />
        </svg>
      );
    case "contact":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <rect x="3" y="5.5" width="18" height="13" rx="2.4" />
          <path d="M4.2 7.4L12 13l7.8-5.6" />
        </svg>
      );
    case "games":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <path d="M7.2 8.2h9.6a4.2 4.2 0 014.1 5l-.7 3.4a2.4 2.4 0 01-4 1.3l-1.3-1.2H8.9l-1.3 1.2a2.4 2.4 0 01-4-1.3l-.7-3.4a4.2 4.2 0 014.3-5z" />
          <path d="M7.8 11.2v3M6.3 12.7h3" />
          <circle cx="15.7" cy="12" r="0.9" fill="#ffffff" stroke="none" />
          <circle cx="17.7" cy="13.8" r="0.9" fill="#ffffff" stroke="none" />
        </svg>
      );
    case "resume":
      return (
        <svg viewBox="0 0 24 24" {...common}>
          <path d="M6 3.5h7.5L18 8v12a1 1 0 01-1 1H6a1 1 0 01-1-1v-15a1 1 0 011-1.5z" />
          <path d="M13 3.7V8.4h4.7" />
          <path d="M8.3 12.6h6.4M8.3 16h4.6" />
        </svg>
      );
    default:
      return null;
  }
}

export default function AppIcon({ app, size = 48, className }: AppIconProps) {
  const def = APP_BY_ID[app];
  // Tab game memakai logo FTRMAN-LOGO.png di atas tile putih.
  if (app === "game") {
    return (
      <span
        className={`os-app-tile ${className ?? ""}`}
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.24),
          background: "#ffffff",
          padding: Math.round(size * 0.08),
        }}
        aria-hidden="true"
      >
        <Image
          src="/images/FTRMAN-LOGO.png"
          alt=""
          width={size}
          height={size}
          className="os-app-tile-logo"
        />
      </span>
    );
  }
  return (
    <span
      className={`os-app-tile ${className ?? ""}`}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.24),
        background: def.accent,
      }}
      aria-hidden="true"
    >
      <span
        className="os-app-tile-glyph"
        style={{ width: Math.round(size * 0.62), height: Math.round(size * 0.62) }}
      >
        <Glyph app={app} />
      </span>
    </span>
  );
}
