"use client";

import { useEffect, useState } from "react";
import { APP_BY_ID, type AppId } from "./apps";
import { pickLang } from "./data";
import { setLang, tt, useLang } from "../lang";

type MenuBarProps = {
  focusedApp: AppId | null;
  controlCenterOpen: boolean;
  onOpenApp: (appId: AppId) => void;
  onOpenSpotlight: () => void;
  onToggleControlCenter: () => void;
};

export default function MenuBar({
  focusedApp,
  controlCenterOpen,
  onOpenApp,
  onOpenSpotlight,
  onToggleControlCenter,
}: MenuBarProps) {
  const lang = useLang();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const timeText = now
    ? now.toLocaleTimeString(lang === "en" ? "en-US" : "id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "--:--";
  const dateText = now
    ? now.toLocaleDateString(lang === "en" ? "en-US" : "id-ID", {
        weekday: "short",
        day: "numeric",
        month: "short",
      })
    : "";

  return (
    <header className="os-menubar" role="banner">
      <div className="os-menubar-left">
        <button
          type="button"
          className="os-menubar-brand"
          onClick={() => onOpenApp("home")}
          aria-label={tt(lang, "Buka Beranda FTRMAN OS", "Open FTRMAN OS Home")}
        >
          <span className="os-brand-mark" aria-hidden="true">
            F
          </span>
          <span className="os-brand-name">FTRMAN</span>
          <span className="os-brand-os">OS</span>
        </button>
        <span className="os-menubar-app">
          {focusedApp ? pickLang(lang, APP_BY_ID[focusedApp].name) : tt(lang, "Desktop", "Desktop")}
        </span>
        <nav className="os-menubar-menus" aria-label={tt(lang, "Menu cepat", "Quick menu")}>
          <button type="button" onClick={() => onOpenApp("about")}>
            {tt(lang, "Tentang", "About")}
          </button>
          <button type="button" onClick={() => onOpenApp("projects")}>
            {tt(lang, "Projek", "Projects")}
          </button>
          <button type="button" onClick={() => onOpenApp("games")}>
            Launcher
          </button>
        </nav>
      </div>

      <div className="os-menubar-right">
        <button
          type="button"
          className="os-menubar-icon os-menubar-lang"
          onClick={() => setLang(lang === "id" ? "en" : "id")}
          aria-label={tt(lang, "Ganti bahasa", "Switch language")}
          title={tt(lang, "Ganti bahasa", "Switch language")}
        >
          {lang === "id" ? "ID" : "EN"}
        </button>
        <span className="os-menubar-icon" aria-hidden="true" title="Wi-Fi">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
            <path d="M3.5 9.2a12.5 12.5 0 0117 0" />
            <path d="M6.6 12.6a8 8 0 0110.8 0" />
            <path d="M9.6 16a4 4 0 014.8 0" />
            <circle cx="12" cy="19" r="1.1" fill="currentColor" stroke="none" />
          </svg>
        </span>
        <span className="os-menubar-icon" aria-hidden="true" title="Battery">
          <svg viewBox="0 0 30 24" fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="2" y="7" width="22" height="10" rx="3" />
            <rect x="5" y="9.5" width="16" height="5" rx="1.5" fill="currentColor" stroke="none" />
            <path d="M25.5 10.5v3" strokeLinecap="round" />
          </svg>
        </span>
        <button
          type="button"
          className="os-menubar-icon"
          onClick={onOpenSpotlight}
          aria-label={tt(lang, "Buka pencarian Spotlight", "Open Spotlight search")}
          title={tt(lang, "Spotlight (Ctrl/Cmd + K)", "Spotlight (Ctrl/Cmd + K)")}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="10.5" cy="10.5" r="5.5" />
            <path d="M15 15l4.5 4.5" />
          </svg>
        </button>
        <button
          type="button"
          className={`os-menubar-icon os-menubar-cc ${controlCenterOpen ? "is-active" : ""}`}
          onClick={onToggleControlCenter}
          aria-label={tt(lang, "Control Center", "Control Center")}
          aria-expanded={controlCenterOpen}
          title={tt(lang, "Control Center", "Control Center")}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <rect x="3.5" y="5" width="17" height="5.4" rx="2.7" />
            <circle cx="8" cy="7.7" r="1.4" fill="currentColor" stroke="none" />
            <rect x="3.5" y="13.6" width="17" height="5.4" rx="2.7" />
            <circle cx="16" cy="16.3" r="1.4" fill="currentColor" stroke="none" />
          </svg>
        </button>
        <button
          type="button"
          className="os-menubar-clock"
          onClick={onToggleControlCenter}
          aria-label={tt(lang, "Jam dan Control Center", "Clock and Control Center")}
        >
          <span className="os-menubar-time">{timeText}</span>
          <span className="os-menubar-date">{dateText}</span>
        </button>
      </div>
    </header>
  );
}
