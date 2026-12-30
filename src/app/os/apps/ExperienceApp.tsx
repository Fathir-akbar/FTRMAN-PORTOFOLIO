"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { EDUCATION, PROJECTS, pickLang } from "../data";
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

type ExperienceProject = {
  name: string;
  link: string;
  descriptionId: string;
  descriptionEn: string;
};

function mapPortfolio(p: UploadedProject): ExperienceProject {
  return {
    name: p.name,
    link: p.link,
    descriptionId: p.descriptionId || p.name,
    descriptionEn: p.descriptionEn || p.descriptionId || p.name,
  };
}

function mapGallery(p: GalleryProject): ExperienceProject {
  return {
    name: p.name,
    link: p.link,
    descriptionId: p.tag || p.name,
    descriptionEn: p.tagEn || p.tag || p.name,
  };
}

export default function ExperienceApp() {
  const lang = useLang();
  // Projek hasil upload ikut tampil, sama seperti di jendela Projek.
  const [portfolioItems, setPortfolioItems] = useState<ExperienceProject[]>(() =>
    getCachedPortfolioProjects().map(mapPortfolio),
  );
  const [galleryItems, setGalleryItems] = useState<ExperienceProject[]>(() =>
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
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
  }, []);

  const allProjects: ExperienceProject[] = [...portfolioItems, ...galleryItems, ...PROJECTS];

  return (
    <div className="os-app">
      <header className="os-app-head">
        <div>
          <h1 className="os-h1">{tt(lang, "Pengalaman", "Experience")}</h1>
          <p className="os-sub">
            {tt(lang, "Pendidikan, kegiatan, dan karya yang sudah dibuat.", "Education, activities, and work so far.")}
          </p>
        </div>
      </header>

      <section className="os-section">
        <h2 className="os-h2">{tt(lang, "Pendidikan", "Education")}</h2>
        <div className="os-timeline">
          {EDUCATION.map((item) => (
            <article key={item.title} className="os-timeline-item">
              <div className="os-timeline-photo">
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </div>
              <div className="os-timeline-body">
                <h3 className="os-strong">{item.title}</h3>
                <p className="os-muted">{pickLang(lang, item.note)}</p>
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="os-link"
                  >
                    {item.url.replace(/^https?:\/\//, "").replace(/\/$/, "")} ↗
                  </a>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="os-section">
        <h2 className="os-h2">{tt(lang, "Kegiatan & Karya", "Activities & Work")}</h2>
        <div className="os-card">
          <ul className="os-list">
            {allProjects.map((project) => (
              <li key={`${project.name}-${project.link}`}>
                <a
                  href={project.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="os-link"
                >
                  {project.name}
                </a>
                <span className="os-muted">
                  {" "}
                  — {lang === "en" ? project.descriptionEn : project.descriptionId}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="os-section">
        <h2 className="os-h2">{tt(lang, "Prestasi", "Achievements")}</h2>
        <div className="os-card">
          <p className="os-body">
            {tt(
              lang,
              "Belum ada data prestasi atau penghargaan yang tercantum di portofolio.",
              "No achievements or awards are listed in the portfolio yet."
            )}
          </p>
        </div>
      </section>
    </div>
  );
}
