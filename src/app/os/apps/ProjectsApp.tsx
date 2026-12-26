"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { GITHUB_PROFILE, PROJECTS, type Project } from "../data";
import { tt, useLang } from "../../lang";
import {
  getCachedUploadedProjects as getCachedPortfolioProjects,
  loadUploadedProjects as loadPortfolioProjects,
  type UploadedProject,
} from "../../projects-store";
import {
  getCachedUploadedProjects as getCachedGalleryProjects,
  loadUploadedProjects as loadGalleryProjects,
  type GalleryProject,
} from "../../gallery-store";

function mapPortfolio(p: UploadedProject): Project {
  return {
    name: p.name,
    image: p.image,
    link: p.link,
    descriptionId: p.descriptionId || p.name,
    descriptionEn: p.descriptionEn || p.descriptionId || p.name,
    tech: p.tech && p.tech.length ? p.tech : ["Web"],
    github: p.github || undefined,
  };
}

function mapGallery(p: GalleryProject): Project {
  return {
    name: p.name,
    image: p.image,
    link: p.link,
    descriptionId: p.tag || p.name,
    descriptionEn: p.tagEn || p.tag || p.name,
    tech: p.tools && p.tools.length ? p.tools : ["Web"],
    github: undefined,
  };
}

export default function ProjectsApp() {
  const lang = useLang();
  // Cache sudah diisi saat desktop dimuat / setelah upload, jadi semua
  // projek langsung tampil begitu jendela dibuka.
  const [portfolioItems, setPortfolioItems] = useState<Project[]>(() =>
    getCachedPortfolioProjects().map(mapPortfolio),
  );
  const [galleryItems, setGalleryItems] = useState<Project[]>(() =>
    getCachedGalleryProjects().map(mapGallery),
  );

  useEffect(() => {
    let cancelled = false;

    const refreshPortfolio = async () => {
      try {
        const items = await loadPortfolioProjects();
        if (!cancelled) setPortfolioItems(items.map(mapPortfolio));
      } catch {
        // pertahankan cache yang ada
      }
    };

    const refreshGallery = async () => {
      try {
        const items = await loadGalleryProjects();
        if (!cancelled) setGalleryItems(items.map(mapGallery));
      } catch {
        // pertahankan cache yang ada
      }
    };

    void refreshPortfolio();
    void refreshGallery();

    // Polling lebih cepat (1 detik) supaya projek baru cepat muncul.
    const timer = setInterval(() => {
      void refreshPortfolio();
      void refreshGallery();
    }, 1000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshPortfolio();
        void refreshGallery();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("pageshow", onVisible);

    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }, []);

  const allProjects = [...portfolioItems, ...galleryItems, ...PROJECTS];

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
        {allProjects.map((project) => (
          <article key={`${project.name}-${project.image}`} className="os-project-card">
            <div className="os-project-shot">
              {project.image.startsWith("data:") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={project.image}
                  alt={project.name}
                  className="absolute inset-0 h-full w-full object-cover object-top"
                />
              ) : (
                <Image
                  src={project.image}
                  alt={project.name}
                  fill
                  sizes="(min-width: 720px) 360px, 90vw"
                  className="object-cover object-top"
                />
              )}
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