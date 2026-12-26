"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APPS, APP_BY_ID, type AppId } from "./apps";
import ControlCenter from "./ControlCenter";
import DesktopIcon from "./DesktopIcon";
import Dock from "./Dock";
import MenuBar from "./MenuBar";
import SpotlightSearch from "./SpotlightSearch";
import Widgets from "./Widgets";
import WindowManager from "./WindowManager";
import { WALLPAPERS } from "./data";
import { rectToOrigin } from "./genie";
import type { OSSettings, WindowState } from "./types";
import { setGameMode, setPendingStart } from "../game/saveData";
import { loadUploadedProjects as loadPortfolioProjects } from "../projects-store";
import { loadUploadedProjects as loadGalleryProjects } from "../gallery-store";
import {
  applyProgress,
  freshProgress,
  resetPaper2Used,
  resetPaperUsed,
} from "../game/progress";

const SETTINGS_KEY = "ftrman-os-settings-v2";
const WINDOW_LEAVE_MS = 360;

const DEFAULT_SETTINGS: OSSettings = {
  theme: "dark",
  wallpaper: "meteor",
  volume: 70,
  brightness: 100,
  showWidgets: true,
};

function loadSettings(): OSSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<OSSettings>;
    return {
      theme: parsed.theme === "light" ? "light" : "dark",
      wallpaper:
        typeof parsed.wallpaper === "string" &&
        WALLPAPERS.some((item) => item.id === parsed.wallpaper)
          ? parsed.wallpaper
          : DEFAULT_SETTINGS.wallpaper,
      volume:
        typeof parsed.volume === "number"
          ? Math.max(0, Math.min(100, parsed.volume))
          : DEFAULT_SETTINGS.volume,
      brightness:
        typeof parsed.brightness === "number"
          ? Math.max(10, Math.min(100, parsed.brightness))
          : DEFAULT_SETTINGS.brightness,
      showWidgets:
        typeof parsed.showWidgets === "boolean"
          ? parsed.showWidgets
          : DEFAULT_SETTINGS.showWidgets,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 820px)");
    const sync = () => setIsMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return isMobile;
}

export default function Desktop() {
  const isMobile = useIsMobile();
  const [settings, setSettings] = useState<OSSettings>(loadSettings);
  const [windows, setWindows] = useState<WindowState[]>([]);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [controlCenterOpen, setControlCenterOpen] = useState(false);
  // Game sekarang berupa jendela OS biasa (appId "game"): minimize = tetap
  // hidup di posisi terakhir, tutup jendela = game dihancurkan (mulai awal).
  const gameWindow = windows.find((w) => w.appId === "game" && !w.closing) ?? null;
  const gameActive = !!gameWindow && !gameWindow.minimized;
  const zRef = useRef(10);
  const cascadeRef = useRef(0);

  const wallpaper = useMemo(
    () => WALLPAPERS.find((item) => item.id === settings.wallpaper) ?? WALLPAPERS[0],
    [settings.wallpaper]
  );

  const updateSettings = useCallback((patch: Partial<OSSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // Ambil daftar projek lebih awal begitu desktop dimuat, supaya jendela
  // Projek dan Galeri Web langsung menampilkan semua projek saat dibuka.
  useEffect(() => {
    void loadPortfolioProjects();
    void loadGalleryProjects();
  }, []);

  // Simpan pengaturan desktop.
  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Penyimpanan tidak tersedia: pengaturan tetap berlaku sesi ini.
    }
  }, [settings]);

  // Volume: terapkan ke semua media di halaman.
  useEffect(() => {
    document.querySelectorAll<HTMLMediaElement>("video, audio").forEach((el) => {
      try {
        el.volume = settings.volume / 100;
      } catch {
        // Abaikan media yang belum siap.
      }
    });
  }, [settings.volume]);

  // RotateGate hanya aktif saat game (lihat RotateGate.tsx).
  useEffect(() => {
    if (gameActive) {
      document.documentElement.dataset.game = "1";
    } else {
      delete document.documentElement.dataset.game;
    }
    return () => {
      delete document.documentElement.dataset.game;
    };
  }, [gameActive]);

  // Fokus & buka aplikasi.
  const focusWindow = useCallback((id: string) => {
    setWindows((prev) => {
      const target = prev.find((w) => w.id === id);
      if (!target) return prev;
      const z = ++zRef.current;
      return prev.map((w) => (w.id === id ? { ...w, z } : w));
    });
    setFocusedId(id);
    setControlCenterOpen(false);
  }, []);

  const openApp = useCallback(
    (appId: AppId, originEl?: HTMLElement | null) => {
      setSpotlightOpen(false);
      setControlCenterOpen(false);
      const def = APP_BY_ID[appId];
      const existing = windows.find((w) => w.appId === appId && !w.closing);
      const z = ++zRef.current;
      if (existing) {
        setWindows((prev) =>
          prev
            .filter((w) => !(isMobile && w.id !== existing.id))
            .map((w) =>
              w.id === existing.id
                ? { ...w, minimized: false, minimizing: false, z, closing: false }
                : w
            )
        );
        setFocusedId(existing.id);
        return;
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(def.defaultSize.width, Math.max(320, vw - 32));
      const height = Math.min(def.defaultSize.height, Math.max(320, vh - 116));
      const offset = (cascadeRef.current++ % 5) * 28;
      const x = Math.max(12, Math.round((vw - width) / 2 - 30 + offset));
      const y = Math.max(42, Math.round((vh - height) / 2 - 20 + offset));
      const id = `${appId}-${Date.now()}`;
      const origin = originEl ? rectToOrigin(originEl.getBoundingClientRect()) : null;
      const win: WindowState = {
        id,
        appId,
        x,
        y,
        width,
        height,
        z,
        minimized: false,
        minimizing: false,
        maximized: false,
        closing: false,
        origin,
      };
      setWindows((prev) => [...(isMobile ? prev.filter((w) => w.appId === appId) : prev), win]);
      setFocusedId(id);
    },
    [windows, isMobile]
  );

  const closeWindow = useCallback(
    (id: string) => {
      const rest = windows.filter((w) => w.id !== id);
      if (focusedId === id) {
        const top = [...rest]
          .filter((w) => !w.minimized && !w.closing)
          .sort((a, b) => b.z - a.z)[0];
        setFocusedId(top ? top.id : null);
      }
      setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, closing: true } : w)));
      window.setTimeout(() => {
        setWindows((prev) => prev.filter((w) => w.id !== id));
      }, WINDOW_LEAVE_MS);
    },
    [windows, focusedId]
  );

  const minimizeWindow = useCallback(
    (id: string) => {
      const target = windows.find((w) => w.id === id);
      if (!target || target.minimized || target.minimizing || target.closing) return;
      const rest = windows.filter((w) => w.id !== id);
      if (focusedId === id) {
        const top = [...rest]
          .filter((w) => !w.minimized && !w.closing)
          .sort((a, b) => b.z - a.z)[0];
        setFocusedId(top ? top.id : null);
      }
      // Animasi genie ke ikon asal dulu, baru jendela disembunyikan.
      const instant =
        isMobile || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setWindows((prev) =>
        prev.map((w) => (w.id === id ? { ...w, minimizing: true } : w))
      );
      window.setTimeout(() => {
        setWindows((prev) =>
          prev.map((w) =>
            w.id === id && w.minimizing
              ? { ...w, minimizing: false, minimized: true, maximized: false }
              : w
          )
        );
      }, instant ? 0 : WINDOW_LEAVE_MS);
    },
    [windows, focusedId, isMobile]
  );

  const toggleMaximize = useCallback((id: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, maximized: !w.maximized } : w))
    );
    setFocusedId(id);
  }, []);

  const moveWindow = useCallback((id: string, x: number, y: number) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)));
  }, []);

  const handleDockClick = useCallback(
    (appId: AppId, originEl?: HTMLElement | null) => {
      const win = windows.find((w) => w.appId === appId && !w.closing);
      if (!win) {
        openApp(appId, originEl);
        return;
      }
      if (win.minimized) {
        const z = ++zRef.current;
        // Pulihkan dari ikon Dock yang diklik: animasi genie mulai dari ikon itu.
        const origin = originEl
          ? rectToOrigin(originEl.getBoundingClientRect())
          : win.origin ?? null;
        setWindows((prev) =>
          prev.map((w) =>
            w.id === win.id
              ? { ...w, minimized: false, minimizing: false, z, origin }
              : w
          )
        );
        setFocusedId(win.id);
        return;
      }
      openApp(appId);
    },
    [windows, openApp]
  );

  // Spotlight shortcut: Ctrl + K / Cmd + K.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (gameActive) return;
        setControlCenterOpen(false);
        setSpotlightOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [gameActive]);

  // Jalur mulai game SAMA seperti halaman lama (page.tsx).
  // Game dibuka sebagai jendela kecil di desktop. Kalau jendelanya masih
  // ada (minimize), jendela itu dibuka lagi supaya lanjut di posisi terakhir.
  const startGame = useCallback(() => {
    const existing = windows.find((w) => w.appId === "game" && !w.closing);
    if (!existing) {
      setGameMode("player");
      applyProgress(freshProgress());
      resetPaperUsed();
      resetPaper2Used();
      setPendingStart(null);
    }
    openApp("game");
  }, [windows, openApp]);

  const focusedWindow = windows.find((w) => w.id === focusedId && !w.minimized) ?? null;
  const desktopIcons = APPS.filter((app) => app.onDesktop);
  const openApps = Array.from(new Set(windows.filter((w) => !w.closing).map((w) => w.appId)));
  const minimizedApps = windows
    .filter((w) => w.minimized && !w.closing)
    .map((w) => w.appId);
  const focusedApp = focusedWindow ? focusedWindow.appId : null;
  const hasVisibleWindow = windows.some((w) => !w.minimized && !w.closing);

  return (
    <div
      className={`os-root os-boot ${isMobile ? "os-mobile" : ""} ${hasVisibleWindow ? "has-window" : ""} ${gameActive ? "os-playing" : ""}`}
      data-theme={settings.theme}
    >
      <div
        className={`os-wallpaper ${wallpaper.image ? "" : "os-wallpaper-tahoe"}`}
        style={{
          backgroundImage: wallpaper.image ? `url(${wallpaper.image})` : undefined,
          filter: `brightness(${(0.5 + 0.5 * settings.brightness / 100).toFixed(2)})`,
        }}
        aria-hidden="true"
      />

      <MenuBar
        focusedApp={focusedApp}
        controlCenterOpen={controlCenterOpen}
        onOpenApp={openApp}
        onOpenSpotlight={() => {
          setControlCenterOpen(false);
          setSpotlightOpen(true);
        }}
        onToggleControlCenter={() => setControlCenterOpen((open) => !open)}
      />

      <div
        className="os-desktop-area"
        onPointerDown={(event) => {
          if (event.target === event.currentTarget) setControlCenterOpen(false);
        }}
      >
        <div className="os-desktop-icons" aria-label="Desktop icons">
          {desktopIcons.map((app) => (
            <DesktopIcon key={app.id} app={app.id} onOpen={openApp} />
          ))}
        </div>

        {settings.showWidgets ? <Widgets isMobile={isMobile} onOpenApp={openApp} /> : null}

        <WindowManager
          windows={windows}
          focusedId={focusedId}
          isMobile={isMobile}
          gameRunning={gameActive}
          onFocus={focusWindow}
          onClose={closeWindow}
          onMinimize={minimizeWindow}
          onToggleMaximize={toggleMaximize}
          onMove={moveWindow}
          onOpenApp={openApp}
          onLaunchGame={startGame}
        />
      </div>

      <Dock
        openApps={openApps}
        minimizedApps={minimizedApps}
        focusedApp={focusedApp}
        onAppClick={handleDockClick}
      />

      {spotlightOpen ? (
        <SpotlightSearch
          open
          onClose={() => setSpotlightOpen(false)}
          onOpenApp={openApp}
        />
      ) : null}

      <ControlCenter
        open={controlCenterOpen}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setControlCenterOpen(false)}
      />

    </div>
  );
}
