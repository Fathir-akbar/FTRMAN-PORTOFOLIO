"use client";

import { APPS, APP_BY_ID, type AppId } from "./apps";
import AppIcon from "./AppIcon";
import { pickLang } from "./data";
import { tt, useLang } from "../lang";

type DockProps = {
  openApps: AppId[];
  minimizedApps: AppId[];
  focusedApp: AppId | null;
  onAppClick: (appId: AppId, originEl?: HTMLElement | null) => void;
};

export default function Dock({
  openApps,
  minimizedApps,
  focusedApp,
  onAppClick,
}: DockProps) {
  const lang = useLang();
  const apps = APPS.filter((app) => app.inDock);
  // Game yang sedang terbuka tampil sebagai tab baru di ujung kanan Dock.
  if (openApps.includes("game")) apps.push(APP_BY_ID.game);

  return (
    <div className="os-dock-wrap">
      <nav className="os-dock" aria-label={tt(lang, "Dock aplikasi", "Application dock")}>
        {apps.map((app, index) => {
          const isOpen = openApps.includes(app.id);
          const isMinimized = minimizedApps.includes(app.id);
          const isActive = focusedApp === app.id;
          return (
            <div className="os-dock-slot" key={app.id}>
              {index === 6 ? <span className="os-dock-divider" aria-hidden="true" /> : null}
              <button
                type="button"
                className="os-dock-item"
                data-app={app.id}
                data-open={isOpen ? "true" : "false"}
                data-minimized={isMinimized ? "true" : "false"}
                data-active={isActive ? "true" : "false"}
                onClick={(event) => onAppClick(app.id, event.currentTarget)}
                aria-label={pickLang(lang, app.name)}
              >
                <span className="os-dock-tip">{pickLang(lang, app.name)}</span>
                <span className="os-dock-scale">
                  <AppIcon app={app.id} size={52} />
                </span>
                <span className="os-dock-dot" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </nav>
    </div>
  );
}
