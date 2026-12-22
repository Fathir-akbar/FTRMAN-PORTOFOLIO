"use client";

import { APP_BY_ID, type AppId } from "./apps";
import ApplicationWindow from "./ApplicationWindow";
import GameOverlay from "../components/GameOverlay";
import AboutApp from "./apps/AboutApp";
import ContactApp from "./apps/ContactApp";
import ExperienceApp from "./apps/ExperienceApp";
import GamesApp from "./apps/GamesApp";
import HomeApp from "./apps/HomeApp";
import ProjectsApp from "./apps/ProjectsApp";
import ResumeApp from "./apps/ResumeApp";
import SkillsApp from "./apps/SkillsApp";
import { pickLang } from "./data";
import type { WindowState } from "./types";
import { useLang } from "../lang";

type WindowManagerProps = {
  windows: WindowState[];
  focusedId: string | null;
  isMobile: boolean;
  gameRunning: boolean;
  onFocus: (id: string) => void;
  onClose: (id: string) => void;
  onMinimize: (id: string) => void;
  onToggleMaximize: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onOpenApp: (appId: AppId) => void;
  onLaunchGame: () => void;
};

export default function WindowManager({
  windows,
  focusedId,
  isMobile,
  gameRunning,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onMove,
  onOpenApp,
  onLaunchGame,
}: WindowManagerProps) {
  const lang = useLang();

  const renderApp = (win: WindowState) => {
    switch (win.appId) {
      case "home":
        return <HomeApp onOpenApp={onOpenApp} />;
      case "about":
        return <AboutApp />;
      case "projects":
        return <ProjectsApp />;
      case "skills":
        return <SkillsApp />;
      case "experience":
        return <ExperienceApp />;
      case "contact":
        return <ContactApp />;
      case "games":
        return <GamesApp onLaunchGame={onLaunchGame} gameRunning={gameRunning} />;
      case "resume":
        return <ResumeApp />;
      case "game":
        // Game berjalan di dalam jendela OS (ada 3 tombol di kiri atas).
        // Minimize window = game tetap hidup di posisi terakhir; tutup
        // jendela = game dihancurkan, jadi dibuka lagi dari awal.
        return (
          <GameOverlay
            windowed
            minimized={win.minimized}
            onMinimize={() => onMinimize(win.id)}
            onClose={() => onClose(win.id)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="os-windows">
      {windows.map((win) => {
        const def = APP_BY_ID[win.appId];
        return (
          <ApplicationWindow
            key={win.id}
            win={win}
            title={pickLang(lang, def.name)}
            focused={focusedId === win.id}
            isMobile={isMobile}
            onFocus={onFocus}
            onClose={onClose}
            onMinimize={onMinimize}
            onToggleMaximize={onToggleMaximize}
            onMove={onMove}
          >
            {renderApp(win)}
          </ApplicationWindow>
        );
      })}
    </div>
  );
}
