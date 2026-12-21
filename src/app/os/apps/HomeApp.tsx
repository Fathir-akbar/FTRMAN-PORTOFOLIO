"use client";

import Image from "next/image";
import { APPS, type AppId } from "../apps";
import AppIcon from "../AppIcon";
import { PROFILE, pickLang } from "../data";
import { tt, useLang } from "../../lang";

type HomeAppProps = {
  onOpenApp: (app: AppId) => void;
};

export default function HomeApp({ onOpenApp }: HomeAppProps) {
  const lang = useLang();
  const shortcuts = APPS.filter(
    (app) => app.onDesktop && app.id !== "home" && app.id !== "resume"
  );
  return (
    <div className="os-app">
      <div className="os-home-hero">
        <div className="os-home-avatar">
          <Image
            src={PROFILE.image}
            alt={PROFILE.name}
            fill
            sizes="120px"
            className="object-contain"
          />
        </div>
        <div>
          <p className="os-eyebrow">FTRMAN OS · 26</p>
          <h1 className="os-h1">
            {tt(lang, "Selamat datang di FTRMAN OS", "Welcome to FTRMAN OS")}
          </h1>
          <p className="os-sub">
            {tt(lang, "Jelajahi dunia digitalku.", "Explore my digital world.")}
          </p>
          <p className="os-body os-mt-8">{pickLang(lang, PROFILE.bio)}</p>
        </div>
      </div>

      <h2 className="os-h2 os-mt-16">{tt(lang, "Aplikasi", "Applications")}</h2>
      <div className="os-home-grid">
        {shortcuts.map((app) => (
          <button
            key={app.id}
            type="button"
            className="os-card os-home-tile"
            onClick={() => onOpenApp(app.id)}
          >
            <AppIcon app={app.id} size={40} />
            <span>
              <span className="os-strong">{pickLang(lang, app.name)}</span>
              <span className="os-muted os-block">{app.keywords.slice(0, 3).join(" · ")}</span>
            </span>
          </button>
        ))}
      </div>

      <p className="os-note os-mt-16">
        {tt(
          lang,
          "Tips: tekan Ctrl + K atau Cmd + K untuk membuka pencarian Spotlight.",
          "Tip: press Ctrl + K or Cmd + K to open Spotlight search."
        )}
      </p>
    </div>
  );
}
