"use client";

import Image from "next/image";
import { EDUCATION, PROJECTS, pickLang } from "../data";
import { tt, useLang } from "../../lang";

export default function ExperienceApp() {
  const lang = useLang();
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
            {PROJECTS.map((project) => (
              <li key={project.name}>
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
