"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { APPS, type AppId } from "./apps";
import AppIcon from "./AppIcon";
import { PROJECTS, SKILLS } from "./data";
import { tt, useLang } from "../lang";

type SpotlightProps = {
  open: boolean;
  onClose: () => void;
  onOpenApp: (appId: AppId) => void;
};

type ResultItem = {
  key: string;
  kind: "app" | "project" | "skill";
  title: string;
  subtitle: string;
  haystack: string;
  appId: AppId;
  iconApp: AppId;
};

export default function SpotlightSearch({ open, onClose, onOpenApp }: SpotlightProps) {
  const lang = useLang();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    if (!open) return undefined;
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(id);
  }, [open]);

  const results = useMemo<ResultItem[]>(() => {
    const appResults: ResultItem[] = APPS.map((app) => ({
      key: `app-${app.id}`,
      kind: "app",
      title: app.id === "games" ? "FTRMAN Games" : app.name.en,
      subtitle: tt(lang, "Aplikasi", "Application"),
      haystack: `${app.name.en} ${app.name.id} ${app.keywords.join(" ")}`.toLowerCase(),
      appId: app.id,
      iconApp: app.id,
    }));

    const projectResults: ResultItem[] = PROJECTS.map((project) => ({
      key: `project-${project.name}`,
      kind: "project",
      title: project.name,
      subtitle: tt(lang, "Projek", "Project"),
      haystack: `${project.name} ${project.descriptionId} ${project.descriptionEn} ${project.tech.join(" ")}`.toLowerCase(),
      appId: "projects",
      iconApp: "projects",
    }));

    const skillResults: ResultItem[] = SKILLS.map((skill) => ({
      key: `skill-${skill.name}`,
      kind: "skill",
      title: skill.name,
      subtitle: tt(lang, "Skill", "Skill") + ` · ${skill.level}%`,
      haystack: `${skill.name} skill ${skill.level}%`.toLowerCase(),
      appId: "skills",
      iconApp: "skills",
    }));

    const term = query.trim().toLowerCase();
    const all = [...appResults, ...projectResults, ...skillResults];
    if (!term) return appResults;
    return all.filter((item) => item.haystack.includes(term));
  }, [query, lang]);

  if (!open) return null;

  const activeIndex = Math.min(selected, Math.max(0, results.length - 1));

  const choose = (item: ResultItem | undefined) => {
    if (!item) return;
    onOpenApp(item.appId);
    onClose();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelected(results.length === 0 ? 0 : (activeIndex + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelected(
        results.length === 0 ? 0 : (activeIndex - 1 + results.length) % results.length
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(results[activeIndex]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="os-spotlight-overlay"
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="os-spotlight"
        role="dialog"
        aria-modal="true"
        aria-label={tt(lang, "Pencarian Spotlight", "Spotlight search")}
        onKeyDown={onKeyDown}
      >
        <div className="os-spotlight-input-row">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="5.5" />
            <path d="M15 15l4.5 4.5" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelected(0);
            }}
            placeholder={tt(lang, "Cari aplikasi, projek, atau skill...", "Search apps, projects, or skills...")}
            aria-label={tt(lang, "Cari", "Search")}
            spellCheck={false}
            autoComplete="off"
          />
          <kbd className="os-spotlight-kbd">esc</kbd>
        </div>

        {results.length === 0 ? (
          <p className="os-spotlight-empty">
            {tt(lang, "Tidak ada hasil untuk", "No results for")} “{query.trim()}”
          </p>
        ) : (
          <ul className="os-spotlight-results" role="listbox">
            {results.map((item, index) => (
              <li key={item.key} role="option" aria-selected={index === activeIndex}>
                <button
                  type="button"
                  className={`os-spotlight-item ${index === activeIndex ? "is-selected" : ""}`}
                  onMouseEnter={() => setSelected(index)}
                  onClick={() => choose(item)}
                >
                  <AppIcon app={item.iconApp} size={30} />
                  <span className="os-spotlight-item-text">
                    <span className="os-strong">{item.title}</span>
                    <span className="os-muted">{item.subtitle}</span>
                  </span>
                  {index === activeIndex ? (
                    <span className="os-spotlight-enter">↵</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="os-spotlight-foot">
          <span>↑ ↓ {tt(lang, "pilih", "select")}</span>
          <span>↵ {tt(lang, "buka", "open")}</span>
          <span>esc {tt(lang, "tutup", "close")}</span>
        </div>
      </div>
    </div>
  );
}
