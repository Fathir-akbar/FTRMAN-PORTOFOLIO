"use client";

import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import GameOverlay from "./components/GameOverlay";
import { requestAppFullscreen } from "./game/fullscreen";
import BackToTop from "./components/BackToTop";
import Contact from "./components/Contact";
import Rating from "./components/Rating";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import Preloader from "./components/Preloader";
import Reveal from "./components/Reveal";
import WarpText from "./components/WarpText";
import { tt, useLang } from "./lang";
import { setGameMode, setPendingStart } from "./game/saveData";
import {
  applyProgress,
  freshProgress,
  resetPaperUsed,
  resetPaper2Used,
} from "./game/progress";

const SOCIALS = [
  {
    image: "/images/instagram.jpeg",
    label: "Instagram",
    href: "https://www.instagram.com/ftr_ak4/",
  },
  {
    image: "/images/Github.jpeg",
    label: "GitHub",
    href: "https://github.com/Fathir-akbar",
  },
  {
    image: "/images/email.jpeg",
    label: "Email",
    href: "mailto:fathir.akbar123321@gmail.com",
  },
];

const subscribeToSystemTheme = (onChange: () => void) => {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

const getSystemTheme = () =>
  window.matchMedia("(prefers-color-scheme: dark)").matches;

const getServerTheme = () => true; // dark default while prerendering

export default function Home() {
  const lang = useLang();
  const systemDark = useSyncExternalStore(
    subscribeToSystemTheme,
    getSystemTheme,
    getServerTheme
  );
  const [manualDark, setManualDark] = useState<boolean | null>(null);
  const [gameOpen, setGameOpen] = useState(false);
  const darkMode = manualDark ?? systemDark;
  // Pencet PLAY langsung masuk ke kamar. Cerita (disclaimer + intro) baru
  // dimulai lewat pintu di kamar.
  const startGame = () => {
    setGameMode("player");
    applyProgress(freshProgress());
    resetPaperUsed();
    resetPaper2Used();
    setPendingStart(null);
    requestAppFullscreen();
    setGameOpen(true);
  };
  const playLabel = tt(
    lang,
    "Mau melihat portofolio saya lebih lengkap? Pencet tombol PLAY ini",
    "Want to see my full portfolio? Press this PLAY button"
  );

  return (
    <main
      className={`relative isolate min-h-screen transition-colors duration-500 ${darkMode ? "bg-black" : "bg-[#f4f5ef]"}`}
    >
      <Preloader />
      <Navbar
        darkMode={darkMode}
        onToggleTheme={() => setManualDark((current) => !(current ?? systemDark))}
      />
      <div className="fixed left-5 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-3 sm:flex">
        {SOCIALS.map((social) => (
          <a
            key={social.label}
            href={social.href}
            target={social.href.startsWith("mailto") ? undefined : "_blank"}
            rel={social.href.startsWith("mailto") ? undefined : "noopener noreferrer"}
            aria-label={social.label}
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-white/60 bg-black/20 backdrop-blur-sm transition-transform hover:scale-110"
          >
            <Image
              src={social.image}
              alt={social.label}
              width={40}
              height={40}
              className="h-full w-full object-cover"
            />
          </a>
        ))}
        {/* Tombol PLAY bulat di posisi paling bawah (bekas Kodein) */}
        <div className="relative flex items-center">
          <button
            type="button"
            onClick={startGame}
            aria-label="PLAY"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#ffbe63]/80 bg-gradient-to-b from-[#34352f] to-[#1a1c18] text-sm text-[#f4f5ef] shadow-[0_10px_24px_-12px_rgba(0,0,0,0.9)] transition-transform hover:scale-110"
          >
            ▶
          </button>
          <span className="pointer-events-none absolute left-full top-1/2 ml-3 w-max max-w-[190px] -translate-y-1/2 font-mono text-[11px] leading-snug text-white/90 mix-blend-difference">
            {playLabel}
          </span>
        </div>
      </div>
      {/* Versi HP: tombol PLAY bulat di kiri bawah */}
      <div className="fixed bottom-5 left-4 z-40 flex items-center sm:hidden">
        <button
          type="button"
          onClick={startGame}
          aria-label="PLAY"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#ffbe63]/80 bg-gradient-to-b from-[#34352f] to-[#1a1c18] font-mono text-[10px] font-bold tracking-wider text-[#f4f5ef] shadow-[0_10px_24px_-12px_rgba(0,0,0,0.9)]"
        >
          ▶
        </button>
        <span className="pointer-events-none ml-2 w-max max-w-[150px] font-mono text-[10px] leading-snug text-white/90 mix-blend-difference">
          {playLabel}
        </span>
      </div>
      <section
        id="hero"
        className="isolate relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 text-center"
      >
        <div className="fixed inset-0 z-0 bg-[url('/images/meteor-malam.png')] bg-cover bg-center bg-no-repeat" />
        <div className="absolute inset-0 z-10 bg-black/55" />
        <h1 className="sr-only">FATHIR</h1>
        <WarpText
          text="FATHIR"
          color="#ffffff"
          refraction={0}
          fontSize="clamp(4.5rem, 12vw, 8rem)"
          className="relative z-20"
        />
        <p className="relative z-20 -mt-12 font-mono text-[11px] tracking-wide text-white/60 sm:-mt-14 sm:text-xs">
          {tt(
            lang,
            "\"bukan gambar dari kimi no nawa\"",
            "\"not an image from kimi no nawa\""
          )}
        </p>
      </section>
      <section
        id="about"
        className={`relative z-10 w-full overflow-hidden pt-14 md:pt-20 ${darkMode ? "bg-black text-white" : "bg-[#f4f5ef] text-black"}`}
      >
        <Reveal>
          <div className="grid items-stretch md:grid-cols-2">
            {/* Foto full-bleed; sisi kanannya dipotong miring (bawah kiri -> kanan atas) */}
            <div className="relative aspect-[4/5] w-full md:aspect-auto md:min-h-[90vh] md:[clip-path:polygon(0_0,100%_0,80%_100%,0_100%)] md:[-webkit-mask-image:linear-gradient(102deg,black_60%,transparent_78%)] md:[mask-image:linear-gradient(102deg,black_60%,transparent_78%)]">
              <Image
                src="/images/ftrmanstyle.png"
                alt="Fathir Akbar"
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="origin-left -translate-x-40 scale-150 object-contain object-left"
              />
            </div>
            <div className="flex flex-col justify-center px-6 py-16 text-center md:py-20 md:pl-10 md:text-left lg:pl-16">
              <h2 className="mb-6 text-3xl font-bold">{tt(lang, "Tentang Aku", "About Me")}</h2>
              <p
                className={
                  darkMode
                    ? "leading-relaxed text-white/70"
                    : "leading-relaxed text-black/65"
                }
              >
                {tt(
                  lang,
                  "Hallo! Aku Fathir Akbar, seorang pelajar yang suka belajar dunia IT, terutama website, pemrograman, dan desain. Aku juga senang membantu orang lain dengan skill yang aku punya.",
                  "Hello! I'm Fathir Akbar, a student who loves learning about IT, especially websites, programming, and design. I also enjoy helping others with the skills I have."
                )}
              </p>
            </div>
          </div>
        </Reveal>
      </section>
      <Contact />
      <Rating darkMode={darkMode} hidden={gameOpen} />
      <Footer />
      <BackToTop darkMode={darkMode} />
      {gameOpen && <GameOverlay onClose={() => setGameOpen(false)} />}
    </main>
  );
}
