"use client";

import Image from "next/image";
import { EDUCATION, PROFILE, SOCIALS, pickLang } from "../data";
import { tt, useLang } from "../../lang";

export default function AboutApp() {
  const lang = useLang();
  return (
    <div className="os-app">
      <div className="os-about-hero">
        <div className="os-about-photo">
          <Image
            src={PROFILE.image}
            alt={PROFILE.name}
            fill
            sizes="180px"
            className="object-contain"
          />
        </div>
        <div className="os-about-intro">
          <p className="os-eyebrow">{PROFILE.nickname} · FTRMAN OS</p>
          <h1 className="os-h1">{PROFILE.name}</h1>
          <p className="os-role">{pickLang(lang, PROFILE.role)}</p>
          <p className="os-body">{pickLang(lang, PROFILE.bio)}</p>
          <div className="os-row os-gap-8 os-wrap">
            {SOCIALS.map((social) => (
              <a
                key={social.label}
                href={social.href}
                target={social.href.startsWith("mailto") ? undefined : "_blank"}
                rel={social.href.startsWith("mailto") ? undefined : "noopener noreferrer"}
                className="os-chip os-chip-link"
              >
                {social.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      <div className="os-grid os-grid-2">
        <section className="os-card">
          <h2 className="os-h2">{tt(lang, "Fokus & Minat", "Focus & Interests")}</h2>
          <ul className="os-list">
            <li>{tt(lang, "Website & tampilan web", "Websites & web interfaces")}</li>
            <li>{tt(lang, "Pemrograman", "Programming")}</li>
            <li>{tt(lang, "Desain", "Design")}</li>
            <li>{tt(lang, "Membantu orang lain dengan skill yang aku punya", "Helping others with the skills I have")}</li>
          </ul>
        </section>

        <section className="os-card">
          <h2 className="os-h2">{tt(lang, "Pendidikan", "Education")}</h2>
          <ul className="os-list os-education-mini">
            {EDUCATION.map((item) => (
              <li key={item.title}>
                <span className="os-strong">{item.title}</span>
                <span className="os-muted"> — {pickLang(lang, item.note)}</span>
              </li>
            ))}
          </ul>
          <p className="os-note">
            {tt(lang, "Lihat aplikasi Pengalaman untuk detail sekolah dan projek.", "Open the Experience app for school details and projects.")}
          </p>
        </section>
      </div>
    </div>
  );
}
