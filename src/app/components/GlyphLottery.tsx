"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

type GlyphLotteryProps = {
  text: string;
  isDark?: boolean;
  accentColor?: string;
  className?: string;
};

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%&*?";

export default function GlyphLottery({
  text,
  isDark = true,
  accentColor = "#ffa52d",
  className,
}: GlyphLotteryProps) {
  const chars = Array.from(text);
  const [glyphs, setGlyphs] = useState<string[]>(() => chars.map((c) => c));
  const [landed, setLanded] = useState<boolean[]>(() => chars.map(() => false));
  const [started, setStarted] = useState(false);
  const [runId, setRunId] = useState(0);
  const rootRef = useRef<HTMLHeadingElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const ink = isDark ? "#ffffff" : "#000000";

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    const spinSpeed = 18; // glyph changes per second
    const duration = 0.5; // seconds until first reel stops
    const stagger = 0.06; // seconds between stops
    const startTime = performance.now();
    let lastUpdate = -1;

    const stopTimes = chars.map((_, i) => (duration + i * stagger) * 1000);
    setLanded(chars.map(() => false));

    const tick = (now: number) => {
      const elapsed = now - startTime;
      if (elapsed - lastUpdate >= 1000 / spinSpeed) {
        lastUpdate = elapsed;
        setGlyphs(() => {
          const next = [...chars];
          for (let i = 0; i < chars.length; i++) {
            if (chars[i] === " ") continue;
            if (elapsed >= stopTimes[i]) {
              next[i] = chars[i];
            } else {
              next[i] = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
            }
          }
          return next;
        });
        setLanded(() => {
          const next = chars.map((c, i) => c !== " " && elapsed >= stopTimes[i]);
          return next;
        });
      }

      const allDone = chars.every(
        (c, i) => c === " " || elapsed >= stopTimes[i]
      );
      if (allDone) {
        setGlyphs(chars);
        setLanded(chars.map((c) => c !== " "));
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [started, text, runId]);

  const replay = () => {
    setStarted(true);
    setRunId((n) => n + 1);
  };

  return (
    <h2
      ref={rootRef}
      role="button"
      tabIndex={0}
      onClick={replay}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          replay();
        }
      }}
      title="Klik untuk ulang animasi"
      className={`cursor-pointer ${className ?? ""}`}
      style={
        {
          "--gl-ink": ink,
          "--gl-accent": accentColor,
          color: ink,
          fontWeight: 700,
          letterSpacing: "-0.03em",
          lineHeight: 1.1,
          margin: 0,
        } as CSSProperties
      }
    >
      {chars.map((c, i) => (
        <span
          key={i}
          className={`glyph-reel ${
            landed[i]
              ? "glyph-reel-lock"
              : started && c !== " "
                ? "glyph-reel-spin"
                : ""
          }`}
          aria-hidden={started && !landed[i] ? true : undefined}
        >
          {c === " " ? "\u00A0" : glyphs[i]}
        </span>
      ))}
    </h2>
  );
}