"use client";

import { useState } from "react";
import {
  siCss,
  siFigma,
  siHtml5,
  siJavascript,
  siNextdotjs,
  siReact,
  siTailwindcss,
} from "simple-icons";
import type { SimpleIcon } from "simple-icons";
import { SKILLS } from "../data";
import { tt, useLang } from "../../lang";

const ICONS: Record<string, SimpleIcon> = {
  figma: siFigma,
  html: siHtml5,
  css: siCss,
  javascript: siJavascript,
  tailwind: siTailwindcss,
  nextjs: siNextdotjs,
  react: siReact,
};

type Category = "all" | "design" | "frontend";

export default function SkillsApp() {
  const lang = useLang();
  const [category, setCategory] = useState<Category>("all");
  const visible = SKILLS.filter((skill) => category === "all" || skill.category === category);

  const filters: { id: Category; label: string }[] = [
    { id: "all", label: tt(lang, "Semua", "All") },
    { id: "design", label: tt(lang, "Desain", "Design") },
    { id: "frontend", label: tt(lang, "Frontend", "Frontend") },
  ];

  return (
    <div className="os-app">
      <header className="os-app-head">
        <div>
          <h1 className="os-h1">Skills</h1>
          <p className="os-sub">
            {tt(lang, "Teknologi yang aku pakai.", "Technologies I use.")}
          </p>
        </div>
        <div className="os-segment" role="tablist" aria-label="Skill category">
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={category === filter.id}
              className={`os-segment-btn ${category === filter.id ? "is-active" : ""}`}
              onClick={() => setCategory(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </header>

      <div className="os-skill-grid">
        {visible.map((skill, index) => {
          const icon = skill.icon ? ICONS[skill.icon] : undefined;
          return (
            <div key={skill.name} className="os-card os-skill-card">
              <div className="os-row os-gap-10">
                <span className="os-skill-icon">
                  {icon ? (
                    <svg role="img" aria-label={icon.title} viewBox="0 0 24 24" fill={`#${icon.hex}`}>
                      <path d={icon.path} />
                    </svg>
                  ) : skill.icon === "canva" ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local SVG logo
                    <img src="/images/skills/canva.svg" alt="Canva" />
                  ) : null}
                </span>
                <span className="os-strong">{skill.name}</span>
                <span className="os-skill-level">{skill.level}%</span>
              </div>
              <div className="os-skill-track">
                <span
                  className="os-skill-fill"
                  style={{
                    width: `${skill.level}%`,
                    animationDelay: `${index * 70}ms`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="os-grid os-grid-2 os-mt-16">
        <div className="os-card">
          <h2 className="os-h2">{tt(lang, "Desain", "Design")}</h2>
          <p className="os-body">
            {tt(lang, "Figma dan Canva untuk membuat tampilan dan aset desain.", "Figma and Canva for creating interfaces and design assets.")}
          </p>
        </div>
        <div className="os-card">
          <h2 className="os-h2">Frontend</h2>
          <p className="os-body">
            {tt(lang, "HTML, CSS, JavaScript, Tailwind CSS, React, dan Next.js.", "HTML, CSS, JavaScript, Tailwind CSS, React, and Next.js.")}
          </p>
          <p className="os-note">
            {tt(lang, "Skill backend belum tercantum di data portofolio.", "Backend skills are not listed in the portfolio data yet.")}
          </p>
        </div>
      </div>
    </div>
  );
}
