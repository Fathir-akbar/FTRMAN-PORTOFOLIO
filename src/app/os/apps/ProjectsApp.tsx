"use client";

import Image from "next/image";
import { GITHUB_PROFILE, PROJECTS } from "../data";
import { tt, useLang } from "../../lang";

export default function ProjectsApp() {
  const lang = useLang();
  return (
    <div className="os-app">
      <header className="os-app-head">
        <div>
          <h1 className="os-h1">{tt(lang, "Projek Saya", "My Projects")}</h1>
          <p className="os-sub">
            {tt(lang, "Kumpulan projek web yang sudah dibuat.", "A collection of web projects I have built.")}
          </p>
        </div>
        <a
          href={GITHUB_PROFILE}
          target="_blank"
          rel="noopener noreferrer"
          className="os-btn os-btn-ghost"
        >
          GitHub ↗
        </a>
      </header>

      <div className="os-project-grid">
        {PROJECTS.map((project) => (
          <article key={project.name} className="os-project-card">
            <div className="os-project-shot">
              <Image
                src={project.image}
                alt={project.name}
                fill
                sizes="(min-width: 720px) 360px, 90vw"
                className="object-cover object-top"
              />
            </div>
            <div className="os-project-body">
              <h2 className="os-h2">{project.name}</h2>
              <p className="os-body os-project-desc">
                {lang === "en" ? project.descriptionEn : project.descriptionId}
              </p>
              <div className="os-row os-gap-6 os-wrap">
                {project.tech.map((tech) => (
                  <span key={tech} className="os-chip os-chip-soft">
                    {tech}
                  </span>
                ))}
              </div>
              <div className="os-row os-gap-8 os-wrap os-project-actions">
                <a
                  href={project.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="os-btn os-btn-primary"
                >
                  {tt(lang, "Kunjungi website", "Visit website")} ↗
                </a>
                <a
                  href={project.github ?? GITHUB_PROFILE}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="os-btn os-btn-ghost"
                  title={project.github ? "GitHub repository" : "GitHub profile (repository link not listed)"}
                >
                  GitHub ↗
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
