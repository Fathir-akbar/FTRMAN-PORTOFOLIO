"use client";

import { EDUCATION, PROFILE, PROJECTS, SKILLS, pickLang } from "../data";
import { tt, useLang } from "../../lang";

function buildResumeText(lang: "id" | "en"): string {
  const line = "=".repeat(48);
  const isEn = lang === "en";
  const out: string[] = [];
  out.push(PROFILE.name.toUpperCase());
  out.push(pickLang(lang, PROFILE.role));
  out.push(`Email: ${PROFILE.email}`);
  out.push(`WhatsApp: ${PROFILE.whatsapp}`);
  out.push("Instagram: https://www.instagram.com/ftr_ak4/");
  out.push("GitHub: https://github.com/Fathir-akbar");
  out.push("");
  out.push(line);
  out.push(isEn ? "SUMMARY" : "RINGKASAN");
  out.push(line);
  out.push(pickLang(lang, PROFILE.bio));
  out.push("");
  out.push(line);
  out.push(isEn ? "SKILLS" : "SKILL");
  out.push(line);
  SKILLS.forEach((skill) => out.push(`- ${skill.name} (${skill.level}%)`));
  out.push("");
  out.push(line);
  out.push(isEn ? "EDUCATION" : "PENDIDIKAN");
  out.push(line);
  EDUCATION.forEach((item) => {
    out.push(`- ${item.title} - ${pickLang(lang, item.note)}${item.url ? ` (${item.url})` : ""}`);
  });
  out.push("");
  out.push(line);
  out.push(isEn ? "PROJECTS" : "PROJEK");
  out.push(line);
  PROJECTS.forEach((project) => {
    out.push(`- ${project.name} - ${project.link}`);
    out.push(`  ${isEn ? project.descriptionEn : project.descriptionId}`);
    out.push(`  ${isEn ? "Tech" : "Teknologi"}: ${project.tech.join(", ")}`);
  });
  out.push("");
  out.push(isEn ? "Generated from the FTRMAN portfolio content." : "Dibuat dari isi portofolio FTRMAN.");
  return out.join("\r\n");
}

export default function ResumeApp() {
  const lang = useLang();

  const download = () => {
    const blob = new Blob([buildResumeText(lang)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Fathir-Akbar-CV.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="os-app">
      <header className="os-app-head">
        <div>
          <h1 className="os-h1">Resume</h1>
          <p className="os-sub">{tt(lang, "CV Fathir Akbar.", "Fathir Akbar's CV.")}</p>
        </div>
        <button type="button" className="os-btn os-btn-primary" onClick={download}>
          {tt(lang, "Unduh CV", "Download CV")} ↓
        </button>
      </header>

      <article className="os-card os-resume">
        <div className="os-resume-head">
          <div>
            <h2 className="os-resume-name">{PROFILE.name}</h2>
            <p className="os-role">{pickLang(lang, PROFILE.role)}</p>
          </div>
          <div className="os-resume-contact">
            <a href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>
            <span>{PROFILE.whatsapp.replace("https://wa.me/", "WhatsApp +")}</span>
            <a href="https://github.com/Fathir-akbar" target="_blank" rel="noopener noreferrer">
              github.com/Fathir-akbar
            </a>
          </div>
        </div>

        <section className="os-section">
          <h3 className="os-resume-h">{tt(lang, "Ringkasan", "Summary")}</h3>
          <p className="os-body">{pickLang(lang, PROFILE.bio)}</p>
        </section>

        <section className="os-section">
          <h3 className="os-resume-h">Skills</h3>
          <div className="os-row os-gap-6 os-wrap">
            {SKILLS.map((skill) => (
              <span key={skill.name} className="os-chip os-chip-soft">
                {skill.name} · {skill.level}%
              </span>
            ))}
          </div>
        </section>

        <section className="os-section">
          <h3 className="os-resume-h">{tt(lang, "Pendidikan", "Education")}</h3>
          <ul className="os-list">
            {EDUCATION.map((item) => (
              <li key={item.title}>
                <span className="os-strong">{item.title}</span>
                <span className="os-muted"> — {pickLang(lang, item.note)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="os-section">
          <h3 className="os-resume-h">{tt(lang, "Projek", "Projects")}</h3>
          <ul className="os-list">
            {PROJECTS.map((project) => (
              <li key={project.name}>
                <span className="os-strong">{project.name}</span>
                <span className="os-muted"> — {lang === "en" ? project.descriptionEn : project.descriptionId}</span>{" "}
                <a href={project.link} target="_blank" rel="noopener noreferrer" className="os-link">
                  ↗
                </a>
              </li>
            ))}
          </ul>
        </section>

        <p className="os-note">
          {tt(
            lang,
            "File CV belum tersedia di projek, jadi resume ini dibuat dari isi portofolio FTRMAN.",
            "No CV file exists in the project, so this resume is built from the FTRMAN portfolio content."
          )}
        </p>
      </article>
    </div>
  );
}
