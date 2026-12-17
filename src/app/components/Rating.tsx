"use client";

import { createPortal } from "react-dom";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { submitRating } from "../rating-store";
import { tt, useLang } from "../lang";
import Reveal from "./Reveal";
import GlyphLottery from "./GlyphLottery";

type DropStar = {
  x: number;
  y: number;
  rot: number;
  vx: number;
  vy: number;
  vr: number;
  landed: boolean;
};

const STAR_HALF = 24;

export default function Rating({
  darkMode = true,
  hidden = false,
}: {
  darkMode?: boolean;
  hidden?: boolean;
}) {
  const lang = useLang();
  const isDark = darkMode;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const starRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseCenters = useRef<{ x: number; y: number }[]>([]);
  const [offsets, setOffsets] = useState<({ x: number; y: number } | null)[]>(
    Array(5).fill(null)
  );
  const [rated, setRated] = useState(false);
  const [burst, setBurst] = useState<({ dx: number; dy: number; rot: number } | null)[] | null>(null);
  const [drops, setDrops] = useState<DropStar[] | null>(null);
  const dropsRef = useRef<DropStar[] | null>(null);
  const dropBaseRef = useRef<{ x: number; y: number }[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const dragRef = useRef<{
    index: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    lastX: number;
    lastY: number;
    lastT: number;
    vx: number;
    vy: number;
  } | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [selected, setSelected] = useState(0);
  const [showThanks, setShowThanks] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    },
    []
  );

  const captureBase = () => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    baseCenters.current = starRefs.current.map((el) => {
      if (!el) return { x: 0, y: 0 };
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2 - rect.left, y: r.top + r.height / 2 - rect.top };
    });
  };

  const step = (now: number) => {
    const current = dropsRef.current;
    if (!current) return;
    const prev = lastTimeRef.current || now;
    lastTimeRef.current = now;
    const dt = Math.min((now - prev) / 1000, 0.032);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const next = current.map((s, i) => {
      if (s.landed) return s;
      let { x, y, rot, vx, vy, vr } = s;
      let landed = false;
      const base = dropBaseRef.current[i] ?? { x: 0, y: 0 };
      const minX = STAR_HALF - base.x;
      const maxX = vw - STAR_HALF - base.x;
      const minY = STAR_HALF - base.y;
      const floor = vh - STAR_HALF - base.y;
      vy += 2200 * dt;
      x += vx * dt;
      y += vy * dt;
      rot += vr * dt;
      if (x < minX) {
        x = minX;
        vx = Math.abs(vx) * 0.4;
      } else if (x > maxX) {
        x = maxX;
        vx = -Math.abs(vx) * 0.4;
      }
      if (y < minY) {
        y = minY;
        vy = Math.abs(vy) * 0.35;
      }
      if (y >= floor) {
        y = floor;
        if (Math.abs(vy) > 260) {
          vy = -vy * 0.32;
          vx *= 0.55;
          vr *= 0.5;
        } else {
          landed = true;
          vy = 0;
          vx = 0;
        }
      }
      return { x, y, rot, vx, vy, vr, landed };
    });
    dropsRef.current = next;
    setDrops(next);
    if (next.some((s) => !s.landed)) {
      rafRef.current = requestAnimationFrame(step);
    } else {
      rafRef.current = null;
    }
  };

  const startDrop = () => {
    if (!rated || dropsRef.current || burst) return;
    dropBaseRef.current = starRefs.current.map((el) => {
      if (!el) return { x: 0, y: 0 };
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    const initial: DropStar[] = Array.from({ length: 5 }, () => ({
      x: 0,
      y: 0,
      rot: 0,
      vx: (Math.random() * 2 - 1) * 150,
      vy: (Math.random() * 2 - 1) * 60,
      vr: (Math.random() * 2 - 1) * 320,
      landed: false,
    }));
    dropsRef.current = initial;
    setDrops(initial);
    lastTimeRef.current = 0;
    rafRef.current = requestAnimationFrame(step);
  };

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (rated) {
      startDrop();
      return;
    }
    const container = containerRef.current;
    if (!container) return;
    if (baseCenters.current.length === 0) captureBase();
    const rect = container.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const threshold = 130;
    const maxPush = 200;
    setOffsets(() => {
      const next: ({ x: number; y: number } | null)[] = Array(5).fill(null);
      for (let i = 0; i < 3; i++) {
        const base = baseCenters.current[i];
        if (!base) continue;
        const dx = mx - base.x;
        const dy = my - base.y;
        const dist = Math.hypot(dx, dy);
        if (dist === 0 || dist >= threshold) continue;
        const strength = 1 - dist / threshold;
        const mag = maxPush * (0.35 + 0.65 * strength);
        next[i] = { x: -(dx / dist) * mag, y: -(dy / dist) * mag };
      }
      return next;
    });
  };

  const handleContainerLeave = () => {
    if (rated) return;
    setOffsets(Array(5).fill(null));
  };

  const handleContainerEnter = () => {
    if (rated) startDrop();
  };

  const handleStarDown = (index: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    const current = dropsRef.current;
    if (!current) return;
    const star = current[index];
    if (!star) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      index,
      startX: event.clientX,
      startY: event.clientY,
      originX: star.x,
      originY: star.y,
      lastX: event.clientX,
      lastY: event.clientY,
      lastT: performance.now(),
      vx: 0,
      vy: 0,
    };
    const held = current.map((s, i) => (i === index ? { ...s, vx: 0, vy: 0, vr: 0, landed: true } : s));
    dropsRef.current = held;
    setDrops(held);
    setDragIndex(index);
  };

  const handleStarMove = (index: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    const current = dropsRef.current;
    if (!drag || drag.index !== index || !current) return;
    const now = performance.now();
    const dt = Math.max((now - drag.lastT) / 1000, 0.001);
    drag.vx = (event.clientX - drag.lastX) / dt;
    drag.vy = (event.clientY - drag.lastY) / dt;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastT = now;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const base = dropBaseRef.current[index] ?? { x: 0, y: 0 };
    const minX = STAR_HALF - base.x;
    const maxX = window.innerWidth - STAR_HALF - base.x;
    const minY = STAR_HALF - base.y;
    const maxY = window.innerHeight - STAR_HALF - base.y;
    const next = current.map((s, i) => {
      if (i !== index) return s;
      return {
        ...s,
        x: Math.max(minX, Math.min(maxX, drag.originX + dx)),
        y: Math.max(minY, Math.min(maxY, drag.originY + dy)),
        vx: 0,
        vy: 0,
        vr: 0,
        landed: true,
      };
    });
    dropsRef.current = next;
    setDrops(next);
  };

  const handleStarUp = (index: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (drag?.index !== index) return;
    dragRef.current = null;
    setDragIndex(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const current = dropsRef.current;
    if (!current) return;
    const stale = performance.now() - drag.lastT > 120;
    const clamp = (v: number) => Math.max(-1600, Math.min(1600, v));
    const vx = stale ? 0 : clamp(drag.vx * 0.8);
    const vy = stale ? 0 : clamp(drag.vy * 0.8);
    const thrown = Math.hypot(vx, vy) > 60;
    const next = current.map((s, i) =>
      i === index
        ? { ...s, vx: thrown ? vx : 0, vy: thrown ? vy : 0, vr: thrown ? vx * 0.4 : 0, landed: !thrown }
        : s
    );
    dropsRef.current = next;
    setDrops(next);
    if (thrown && rafRef.current === null) {
      lastTimeRef.current = 0;
      rafRef.current = requestAnimationFrame(step);
    }
  };

  const handleRate = async (stars: number) => {
    if (rated || submitting) return;
    setSubmitting(true);
    const ok = await submitRating(stars);
    setSubmitting(false);
    if (ok) {
      setRated(true);
      setSelected(stars);
      setOffsets(Array(5).fill(null));
      setShowThanks(true);
      const scatter = Array.from({ length: 5 }, () => {
        const angle = Math.random() * Math.PI * 2;
        const dist = 90 + Math.random() * 130;
        return {
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist - 30,
          rot: (Math.random() * 2 - 1) * 150,
        };
      });
      setBurst(scatter);
      setTimeout(() => setBurst(null), 1800);
      setTimeout(() => setShowThanks(false), 4000);
    }
  };

  const svgClass = (index: number, clickable = false) =>
    `h-12 w-12 ${
      rated
        ? index + 1 <= selected
          ? "fill-[#ffa52d]"
          : "fill-none"
        : clickable
          ? "fill-none hover:fill-[#ffa52d]"
          : "fill-none"
    }`;

  const svgStyle = {
    stroke: isDark ? "#ffffff" : "#000000",
    strokeWidth: 1.5,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
  };

  return (
    <section
      id="rating"
      className={`relative z-10 overflow-hidden px-6 py-20 text-center ${
        isDark ? "bg-black text-white" : "bg-white text-black"
      }`}
    >
      <Reveal>
        <div className="mx-auto max-w-2xl p-8">
          <GlyphLottery
            text="RATTING WEB SAYA!"
            isDark={isDark}
            accentColor="#ffa52d"
            className="mb-4 text-4xl sm:text-5xl"
          />
          <p className={`mb-8 text-base ${isDark ? "text-white/60" : "text-black/60"}`}>
            {tt(lang, "Seberapa suka kamu dengan web ini?", "How much do you like this website?")}
          </p>

          <div
            ref={containerRef}
            onMouseMove={handleMouseMove}
            onMouseEnter={handleContainerEnter}
            onMouseLeave={handleContainerLeave}
            className="relative mx-auto flex h-44 items-start justify-center gap-5 pt-10"
          >
            {submitting || showThanks ? (
              <div
                role="status"
                className={`absolute -top-2 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold text-[#141318] shadow-lg ${
                  submitting ? "bg-[#ffa52d]" : "bg-[#7bd88f]"
                }`}
              >
                {submitting
                  ? tt(lang, "Tunggu sebentar...", "Please wait a moment...")
                  : tt(lang, "terimakasih telah meratting web ini :)", "terimakasih telah meratting web ini :)")}
              </div>
            ) : null}

            {drops
              ? [0, 1, 2, 3, 4].map((index) => (
                  <span
                    key={index}
                    aria-hidden="true"
                    className="inline-block h-12 w-12 shrink-0"
                  />
                ))
              : [0, 1, 2, 3, 4].map((index) => {
                  const offset = offsets[index];
                  const clickable = index >= 3 && !rated;
                  const scatter = burst?.[index];
                  return (
                    <button
                      key={index}
                      ref={(el) => {
                        starRefs.current[index] = el;
                      }}
                      type="button"
                      disabled={submitting || !clickable}
                      onClick={() => clickable && handleRate(index + 1)}
                      aria-label={`${index + 1} ${tt(lang, "bintang", "stars")}`}
                      className={`select-none transition-transform duration-150 ease-out ${
                        scatter ? "star-scatter " : ""
                      }${clickable ? "cursor-pointer hover:scale-110" : "cursor-default"}`}
                      style={
                        {
                          ...(scatter
                            ? { "--dx": `${scatter.dx}px`, "--dy": `${scatter.dy}px`, "--rot": `${scatter.rot}deg` }
                            : {}),
                          transform: offset
                            ? `translate(${offset.x}px, ${offset.y}px)`
                            : "translate(0,0)",
                        } as CSSProperties
                      }
                    >
                      <svg viewBox="0 0 24 24" className={svgClass(index, clickable)} style={svgStyle}>
                        <path d="M12 2 L15.09 8.26 L22 9.27 L17 14.14 L18.18 21.02 L12 17.77 L5.82 21.02 L7 14.14 L2 9.27 L8.91 8.26 Z" />
                      </svg>
                    </button>
                  );
                })}
          </div>
        </div>
      </Reveal>

      {drops && !hidden
        ? createPortal(
            <div className="pointer-events-none fixed inset-0 z-[70]">
          {drops.map((drop, index) => {
            const base = dropBaseRef.current[index] ?? { x: 0, y: 0 };
            const dragging = dragIndex === index;
            return (
              <button
                key={index}
                type="button"
                aria-label={`${index + 1} ${tt(lang, "bintang", "stars")}`}
                onPointerDown={handleStarDown(index)}
                onPointerMove={handleStarMove(index)}
                onPointerUp={handleStarUp(index)}
                onPointerCancel={handleStarUp(index)}
                className="pointer-events-auto absolute cursor-grab touch-none select-none active:cursor-grabbing"
                style={{
                  left: base.x + drop.x,
                  top: base.y + drop.y,
                  transform: `translate(-50%, -50%) rotate(${drop.rot}deg)`,
                  zIndex: dragging ? 30 : 10,
                }}
              >
                <svg viewBox="0 0 24 24" className={svgClass(index)} style={svgStyle}>
                  <path d="M12 2 L15.09 8.26 L22 9.27 L17 14.14 L18.18 21.02 L12 17.77 L5.82 21.02 L7 14.14 L2 9.27 L8.91 8.26 Z" />
                </svg>
              </button>
            );
          })}
            </div>,
            document.body
          )
        : null}
    </section>
  );
}
