"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { WindowState } from "./types";
import { geniePath, readGenieGeometry } from "./genie";
import {
  canUseFullscreen,
  exitAppFullscreen,
  isElementFullscreen,
  requestElementFullscreen,
} from "../game/fullscreen";
import { tt, useLang } from "../lang";

const GENIE_MS = 430;
const SETTLE_MS = 180;
const CLOSE_MS = 340;

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type ApplicationWindowProps = {
  win: WindowState;
  title: string;
  focused: boolean;
  isMobile: boolean;
  onFocus: (id: string) => void;
  onClose: (id: string) => void;
  onMinimize: (id: string) => void;
  onToggleMaximize: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  children: ReactNode;
};

export default function ApplicationWindow({
  win,
  title,
  focused,
  isMobile,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onMove,
  children,
}: ApplicationWindowProps) {
  const lang = useLang();
  const sectionRef = useRef<HTMLElement | null>(null);
  const genieRef = useRef<{ raf: number; t: number; active: boolean }>({
    raf: 0,
    t: 1,
    active: false,
  });
  const closeStartedRef = useRef(false);
  // Jendela game bisa masuk mode layar besar (Fullscreen API).
  const [fullscreenOn, setFullscreenOn] = useState(false);
  useEffect(() => {
    const sync = () => setFullscreenOn(isElementFullscreen(sectionRef.current));
    sync();
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);
  // Game yang baru dibuka langsung masuk mode layar besar.
  useEffect(() => {
    if (win.appId !== "game") return;
    if (!canUseFullscreen()) return;
    requestElementFullscreen(sectionRef.current);
    // Hanya saat jendela game pertama kali dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  // Animasi genie saat jendela dibuka (atau dipulihkan dari Dock): bentuk jendela memanjang dari ikon yang diklik.
  useLayoutEffect(() => {
    const el = sectionRef.current;
    if (!el || isMobile || reducedMotion() || win.minimized || win.minimizing) return;
    closeStartedRef.current = false;
    const genie = genieRef.current;
    cancelAnimationFrame(genie.raf);
    el.style.transform = "";
    const geometry = readGenieGeometry(el, win.appId, win.origin);
    el.classList.add("is-genie");
    el.dataset.genie = "true";
    el.style.animation = "none";
    genie.active = true;
    genie.t = 0;
    const setClip = (t: number) => {
      el.style.clipPath = `path("${geniePath(geometry.width, geometry.height, geometry.dockX, geometry.dockY, t)}")`;
    };
    // Langsung bentuk kecil di ikon sebelum frame pertama: tidak ada kilatan jendela penuh.
    setClip(0);
    el.style.opacity = "0.15";
    el.style.setProperty("--os-content-opacity", "0");
    const start = performance.now();
    const frame = (now: number) => {
      const elapsed = now - start;
      const x = Math.min(1, elapsed / GENIE_MS);
      const e = 1 - Math.pow(1 - x, 3);
      genie.t = e;
      if (x < 1) {
        setClip(e);
      } else {
        el.style.clipPath = "";
      }
      el.style.opacity = String(Math.min(1, 0.15 + e * 1.1));
      // Isi aplikasi muncul saat bentuk jendela hampir penuh.
      el.style.setProperty("--os-content-opacity", String(Math.min(1, e * 1.3)));
      if (elapsed > GENIE_MS) {
        // Settle pegas halus setelah bentuk penuh (redaman kecil, tanpa pantulan berlebih).
        const s = Math.min(1, (elapsed - GENIE_MS) / SETTLE_MS);
        const bump = Math.sin(Math.PI * s) * (1 - s) * 0.008;
        el.style.transform = `scale(${(1 + bump).toFixed(4)})`;
        if (s >= 1) {
          el.style.transform = "";
          el.style.opacity = "";
          el.style.removeProperty("--os-content-opacity");
          return;
        }
      }
      genie.raf = requestAnimationFrame(frame);
    };
    genie.raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(genie.raf);
  }, [isMobile, win.appId, win.origin, win.minimized, win.minimizing]);

  // Animasi genie saat jendela ditutup/dikecilkan: bentuknya tersedot kembali ke ikon asal.
  useLayoutEffect(() => {
    const el = sectionRef.current;
    if (!(win.closing || win.minimizing) || closeStartedRef.current) return;
    closeStartedRef.current = true;
    const genie = genieRef.current;
    if (!el || isMobile || reducedMotion() || !genie.active) return;
    el.style.animation = "none";
    cancelAnimationFrame(genie.raf);
    el.style.transform = "";
    const geometry = readGenieGeometry(el, win.appId, win.origin);
    const from = Math.max(0.05, genie.t);
    const start = performance.now();
    const frame = (now: number) => {
      const x = Math.max(0, Math.min(1, (now - start) / CLOSE_MS));
      const eased = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
      const e = from * (1 - eased);
      genie.t = e;
      el.style.clipPath = `path("${geniePath(geometry.width, geometry.height, geometry.dockX, geometry.dockY, e)}")`;
      el.style.opacity = String(Math.min(1, e * 2.4));
      if (x < 1) {
        genie.raf = requestAnimationFrame(frame);
      } else {
        el.style.opacity = "0";
      }
    };
    genie.raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(genie.raf);
  }, [win.closing, win.minimizing, isMobile, win.appId, win.origin]);

  const startDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (isMobile || win.maximized) return;
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("button")) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: win.x,
      originY: win.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onDragMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const minVisible = 96;
    const nextX = Math.min(
      Math.max(drag.originX + event.clientX - drag.startX, -win.width + minVisible),
      vw - minVisible
    );
    const nextY = Math.min(
      Math.max(drag.originY + event.clientY - drag.startY, 34),
      vh - 64
    );
    onMove(win.id, Math.round(nextX), Math.round(nextY));
  };

  const endDrag = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  // Tombol hijau: jendela game langsung memenuhi seluruh layar (layar besar).
  // Jendela lain tetap maximize biasa di dalam desktop.
  const handleMaxButton = () => {
    if (win.appId === "game") {
      if (fullscreenOn) {
        exitAppFullscreen();
        return;
      }
      if (canUseFullscreen() && sectionRef.current) {
        requestElementFullscreen(sectionRef.current);
        return;
      }
    }
    onToggleMaximize(win.id);
  };

  const positionStyle =
    isMobile || win.maximized
      ? { zIndex: win.z }
      : {
          left: win.x,
          top: win.y,
          width: win.width,
          height: win.height,
          zIndex: win.z,
        };

  return (
    <section
      ref={sectionRef}
      className={[
        "os-window",
        win.appId === "game" ? "os-window-game" : "",
        focused ? "is-focused" : "",
        win.maximized ? "is-maximized" : "",
        fullscreenOn ? "is-fullscreen" : "",
        win.closing ? "is-closing" : "",
        isMobile ? "is-mobile" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={positionStyle}
      hidden={win.minimized}
      role="dialog"
      aria-label={title}
      aria-modal={false}
      onPointerDown={() => onFocus(win.id)}
    >
      <header
        className="os-win-titlebar"
        onPointerDown={startDrag}
        onPointerMove={onDragMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => {
          if (!isMobile) onToggleMaximize(win.id);
        }}
      >
        <div className="os-traffic">
          <button
            type="button"
            className="os-traffic-btn os-traffic-close"
            aria-label={tt(lang, "Tutup jendela", "Close window")}
            onClick={() => onClose(win.id)}
          >
            <span aria-hidden="true">×</span>
          </button>
          <button
            type="button"
            className="os-traffic-btn os-traffic-min"
            aria-label={tt(lang, "Kecilkan jendela", "Minimize window")}
            onClick={() => onMinimize(win.id)}
          >
            <span aria-hidden="true">−</span>
          </button>
          <button
            type="button"
            className="os-traffic-btn os-traffic-max"
            aria-label={
              win.appId === "game"
                ? fullscreenOn
                  ? tt(lang, "Keluar layar besar", "Exit full screen")
                  : tt(lang, "Layar besar", "Full screen")
                : win.maximized
                  ? tt(lang, "Kembalikan jendela", "Restore window")
                  : tt(lang, "Perbesar jendela", "Maximize window")
            }
            onClick={handleMaxButton}
          >
            <span aria-hidden="true">⤢</span>
          </button>
        </div>
        <div className="os-win-title">{title}</div>
        <div className="os-win-spacer" aria-hidden="true" />
      </header>
      <div className="os-win-body">{children}</div>
    </section>
  );
}
