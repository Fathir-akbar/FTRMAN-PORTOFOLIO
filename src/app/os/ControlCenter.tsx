"use client";

import { WALLPAPERS, pickLang } from "./data";
import type { OSSettings } from "./types";
import { tt, useLang } from "../lang";

type ControlCenterProps = {
  open: boolean;
  settings: OSSettings;
  onChange: (patch: Partial<OSSettings>) => void;
  onClose: () => void;
};

export default function ControlCenter({ open, settings, onChange, onClose }: ControlCenterProps) {
  const lang = useLang();
  if (!open) return null;

  return (
    <>
      <div
        className="os-cc-backdrop"
        role="presentation"
        onPointerDown={onClose}
      />
      <aside
        className="os-cc"
        role="dialog"
        aria-label={tt(lang, "Control Center", "Control Center")}
      >
        <div className="os-cc-head">
          <h2>{tt(lang, "Control Center", "Control Center")}</h2>
          <button
            type="button"
            className="os-cc-close"
            onClick={onClose}
            aria-label={tt(lang, "Tutup", "Close")}
          >
            ×
          </button>
        </div>

        <div className="os-cc-card">
          <p className="os-cc-label">{tt(lang, "Tampilan", "Appearance")}</p>
          <div className="os-segment os-cc-segment" role="group" aria-label={tt(lang, "Tema", "Theme")}>
            <button
              type="button"
              role="button"
              aria-pressed={settings.theme === "light"}
              className={`os-segment-btn ${settings.theme === "light" ? "is-active" : ""}`}
              onClick={() => onChange({ theme: "light" })}
            >
              ☀ {tt(lang, "Terang", "Light")}
            </button>
            <button
              type="button"
              role="button"
              aria-pressed={settings.theme === "dark"}
              className={`os-segment-btn ${settings.theme === "dark" ? "is-active" : ""}`}
              onClick={() => onChange({ theme: "dark" })}
            >
              ☾ {tt(lang, "Gelap", "Dark")}
            </button>
          </div>
        </div>

        <div className="os-cc-card">
          <label className="os-cc-label" htmlFor="os-volume">
            {tt(lang, "Volume", "Volume")} <span>{settings.volume}%</span>
          </label>
          <input
            id="os-volume"
            type="range"
            min={0}
            max={100}
            value={settings.volume}
            onChange={(event) => onChange({ volume: Number(event.target.value) })}
            className="os-slider"
            style={{ ["--value" as string]: `${settings.volume}%` }}
          />
          <label className="os-cc-label os-mt-12" htmlFor="os-brightness">
            {tt(lang, "Kecerahan", "Brightness")} <span>{settings.brightness}%</span>
          </label>
          <input
            id="os-brightness"
            type="range"
            min={10}
            max={100}
            value={settings.brightness}
            onChange={(event) => onChange({ brightness: Number(event.target.value) })}
            className="os-slider"
            style={{ ["--value" as string]: `${settings.brightness}%` }}
          />
        </div>

        <div className="os-cc-card">
          <p className="os-cc-label">{tt(lang, "Wallpaper", "Wallpaper")}</p>
          <div className="os-wallpaper-grid">
            {WALLPAPERS.map((wallpaper) => (
              <button
                key={wallpaper.id}
                type="button"
                className={`os-wallpaper-swatch ${settings.wallpaper === wallpaper.id ? "is-active" : ""}`}
                onClick={() => onChange({ wallpaper: wallpaper.id })}
                aria-pressed={settings.wallpaper === wallpaper.id}
                title={pickLang(lang, wallpaper.name)}
              >
                <span
                  className={`os-wallpaper-thumb ${wallpaper.image ? "" : `os-wallpaper-tahoe`}`}
                  style={wallpaper.image ? { backgroundImage: `url(${wallpaper.image})` } : undefined}
                />
                <span className="os-wallpaper-name">{pickLang(lang, wallpaper.name)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="os-cc-card os-cc-row">
          <span className="os-cc-label os-mb-0">{tt(lang, "Widget Desktop", "Desktop Widgets")}</span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showWidgets}
            aria-label={tt(lang, "Tampilkan widget desktop", "Show desktop widgets")}
            className={`os-switch ${settings.showWidgets ? "is-on" : ""}`}
            onClick={() => onChange({ showWidgets: !settings.showWidgets })}
          >
            <span />
          </button>
        </div>
      </aside>
    </>
  );
}
