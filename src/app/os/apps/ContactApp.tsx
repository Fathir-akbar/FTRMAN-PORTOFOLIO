"use client";

import Image from "next/image";
import { siWhatsapp } from "simple-icons";
import { PROFILE, SOCIALS } from "../data";
import { tt, useLang } from "../../lang";

export default function ContactApp() {
  const lang = useLang();
  return (
    <div className="os-app">
      <header className="os-app-head">
        <div>
          <h1 className="os-h1">{tt(lang, "Kontak", "Contact")}</h1>
          <p className="os-sub">
            {tt(lang, "Hubungi aku lewat email, WhatsApp, atau media sosial.", "Reach me by email, WhatsApp, or social media.")}
          </p>
        </div>
      </header>

      <div className="os-card os-contact-card">
        <p className="os-body">
          {tt(
            lang,
            "Kami percaya bahwa setiap proyek adalah peluang untuk tumbuh bersama. Mari bekerja sama dan wujudkan ide Anda menjadi kenyataan!",
            "We believe every project is a chance to grow together. Let's work together and turn your idea into reality!"
          )}
        </p>
        <div className="os-row os-gap-8 os-wrap os-mt-12">
          <a href={`mailto:${PROFILE.email}`} className="os-btn os-btn-primary">
            {tt(lang, "Email Saya", "Email Me")} ↗
          </a>
          <a
            href={PROFILE.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="os-btn os-btn-ghost"
          >
            WhatsApp ↗
          </a>
        </div>
      </div>

      <div className="os-contact-grid">
        {SOCIALS.map((social) => (
          <a
            key={social.label}
            href={social.href}
            target={social.href.startsWith("mailto") ? undefined : "_blank"}
            rel={social.href.startsWith("mailto") ? undefined : "noopener noreferrer"}
            className="os-card os-contact-item"
          >
            <span className="os-contact-icon">
              {social.image ? (
                <Image src={social.image} alt="" width={36} height={36} className="h-full w-full object-cover" />
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true" fill={`#${siWhatsapp.hex}`}>
                  <path d={siWhatsapp.path} />
                </svg>
              )}
            </span>
            <span className="os-contact-text">
              <span className="os-strong">{social.label}</span>
              <span className="os-muted os-break">
                {social.icon === "email"
                  ? PROFILE.email
                  : social.icon === "whatsapp"
                    ? "+62 857-1953-4353"
                    : social.href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
              </span>
            </span>
            <span className="os-muted">↗</span>
          </a>
        ))}
      </div>
    </div>
  );
}
