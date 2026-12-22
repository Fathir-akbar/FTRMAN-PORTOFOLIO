"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import type { AppId } from "./apps";
import { PROFILE, pickLang } from "./data";
import { tt, useLang } from "../lang";

type WidgetsProps = {
  isMobile: boolean;
  onOpenApp: (appId: AppId) => void;
};

function ClockWidget() {
  const lang = useLang();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const locale = lang === "en" ? "en-US" : "id-ID";
  const time = now
    ? now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
    : "--:--";
  const date = now
    ? now.toLocaleDateString(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    : "";

  return (
    <section className="os-widget os-widget-clock">
      <p className="os-widget-caption">
        {now
          ? now.toLocaleDateString(locale, { weekday: "long" })
          : tt(lang, "Hari ini", "Today")}
      </p>
      <p className="os-widget-time">{time}</p>
      <p className="os-widget-date">{date}</p>
    </section>
  );
}

export default function Widgets({ isMobile, onOpenApp }: WidgetsProps) {
  const lang = useLang();

  return (
    <aside className="os-widgets" aria-label={tt(lang, "Widget desktop", "Desktop widgets")}>
      <ClockWidget />

      <button
        type="button"
        className="os-widget os-widget-profile"
        onClick={() => onOpenApp("about")}
        aria-label={`${tt(lang, "Tentang Aku", "About Me")} — ${PROFILE.name}`}
      >
        <span className="os-widget-profile-bg" aria-hidden="true">
          <Image
            src={PROFILE.image}
            alt=""
            fill
            sizes="250px"
            className="object-cover"
          />
        </span>
        <span className="os-widget-profile-content">
          <span className="os-widget-name">{PROFILE.name}</span>
          <span className="os-widget-role">{pickLang(lang, PROFILE.role)}</span>
          <span className="os-widget-text">
            {pickLang(lang, PROFILE.shortIntro)}
          </span>
          <span className="os-widget-btn">
            {tt(lang, "Tentang Aku", "About Me")} →
          </span>
        </span>
      </button>

      <section className="os-widget os-widget-quote">
        <p className="os-widget-quote-mark" aria-hidden="true">
          “
        </p>
        <p className="os-widget-text">{pickLang(lang, PROFILE.quote)}</p>
        <p className="os-widget-caption">— {PROFILE.nickname}</p>
      </section>

      <section className="os-widget os-widget-system">
        <p className="os-widget-caption">{tt(lang, "Sistem", "System")}</p>
        <div className="os-widget-sys-row">
          <span>OS</span>
          <span className="os-strong">FTRMAN OS 26</span>
        </div>
        <div className="os-widget-sys-row">
          <span>{tt(lang, "Tampilan", "Display")}</span>
          <span className="os-strong">{isMobile ? "Mobile" : "Desktop"}</span>
        </div>
        <div className="os-widget-sys-row">
          <span>{tt(lang, "Mode", "Mode")}</span>
          <span className="os-strong">Liquid Glass</span>
        </div>
        <button
          type="button"
          className="os-widget-btn"
          onClick={() => onOpenApp("games")}
        >
          FTRMAN Launcher →
        </button>
      </section>
    </aside>
  );
}
