"use client";

import { useEffect } from "react";
import { tt, useLang } from "../lang";

// Peringatan mode potret khusus HP/tablet: tampil penuh (layar hitam)
// selama layar masih tegak + pointer kasar (sentuh) + lebar kecil.
// Tampilan dikendalikan CSS di globals.css (media query .rotate-gate),
// jadi langsung muncul tanpa flash. Di sini cuma kunci scroll halaman
// selama peringatan tampil — begitu user memiringkan HP (atau membuka
// di PC), kunci lepas otomatis lewat listener media query.
const PORTRAIT_MOBILE_QUERY =
  "(pointer: coarse) and (orientation: portrait) and (max-width: 1024px)";

export default function RotateGate() {
  const lang = useLang();

  useEffect(() => {
    const media = window.matchMedia(PORTRAIT_MOBILE_QUERY);
    // Peringatan putar layar hanya untuk game (butuh landscape). Desktop
    // FTRMAN OS versi HP tetap bisa dipakai tegak.
    const applyLock = () => {
      const gameActive = document.documentElement.dataset.game === "1";
      const lock = media.matches && gameActive;
      document.documentElement.style.overflow = lock ? "hidden" : "";
      document.body.style.overflow = lock ? "hidden" : "";
    };
    applyLock();
    media.addEventListener("change", applyLock);
    const observer = new MutationObserver(applyLock);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-game"],
    });
    return () => {
      media.removeEventListener("change", applyLock);
      observer.disconnect();
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <div className="rotate-gate" role="alert" aria-live="assertive">
      {/* Gambar instruksi: HP tegak yang berputar jadi miring, berulang */}
      <div className="rotate-gate-scene" aria-hidden="true">
        <svg
          className="rotate-gate-arrow"
          viewBox="0 0 140 140"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M28 52a48 48 0 0 1 58-26"
            stroke="#ffa52d"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path d="M70 16l18 6-8 17z" fill="#ffa52d" />
        </svg>
        <div className="rotate-gate-phone">
          <span className="rotate-gate-notch" />
          <span className="rotate-gate-line rotate-gate-line-wide" />
          <span className="rotate-gate-line" />
          <span className="rotate-gate-line rotate-gate-line-short" />
        </div>
      </div>

      <h2 className="rotate-gate-title">
        {tt(lang, "Tidurkan HP Kamu", "Rotate Your Phone")}
      </h2>
      <p className="rotate-gate-text">
        {tt(
          lang,
          "Putar HP ke mode landscape (miring dulu). Website baru jalan setelah HP tidur.",
          "Turn your phone to landscape mode first. The website works only after you rotate your phone."
        )}
      </p>
    </div>
  );
}
