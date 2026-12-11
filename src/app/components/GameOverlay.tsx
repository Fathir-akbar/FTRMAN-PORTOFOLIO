"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";

// Overlay fullscreen buat mini game Phaser. Phaser di-dynamic import
// begitu overlay dibuka pertama kali — gak nambah bundle halaman utama.
// ESC membuka menu pause; pintu rumah di scene hanya dekorasi dummy.
// Interaksi: komputer di meja + E -> desktop ala Windows 11, dengan folder
// berisi Galeri Web & Skills serta Chrome; bingkai foto + E -> popup profil.

// Tipe minimal game Phaser (structural, biar gak perlu import runtime)
type GameHandle = {
  destroy: (removeCanvas: boolean, noReturn?: boolean) => void;
  scene: {
    getScene: (
      key: string
    ) => { scene: { pause: () => void; resume: () => void } } | null;
  };
  events: {
    on: (event: string, cb: () => void) => void;
    off: (event: string, cb: () => void) => void;
  };
};

const SCENE_KEY = "FtrmanRoom";

const ABOUT_SOCIALS = [
  { image: "/images/instagram.jpeg", label: "Instagram", href: "https://www.instagram.com/ftr_ak4/" },
  { image: "/images/Github.jpeg", label: "GitHub", href: "https://github.com/Fathir-akbar" },
  { image: "/images/email.jpeg", label: "Email", href: "mailto:fathir.akbar123321@gmail.com" },
];

// Data asli dari section Skills & My Project (yg udah dihapus dr halaman
// utama — sekarang tinggal di dalem game: 2 aplikasi di desktop komputer).
const SKILL_ITEMS: { name: string; level: number }[] = [
  { name: "Figma", level: 95 },
  { name: "Canva", level: 90 },
  { name: "HTML", level: 85 },
  { name: "CSS", level: 80 },
  { name: "JavaScript", level: 30 },
  { name: "Tailwind CSS", level: 20 },
  { name: "Next.js", level: 20 },
  { name: "React", level: 20 },
];

// Isi aplikasi Galeri Web: screenshot web portofolio yang sudah jadi.
const GALLERY_ITEMS: {
  name: string;
  tag: string;
  image: string;
  link: string;
}[] = [
  {
    name: "Space",
    tag: "Landing page bertema angkasa",
    image: "/images/space.png",
    link: "https://fathir-tugas-frontend-8.netlify.app/",
  },
  {
    name: "Tic Tac Toe",
    tag: "Game klasik di browser",
    image: "/images/tiktak.png",
    link: "https://tic-tac-toe-fathir-tugas.netlify.app/",
  },
  {
    name: "Bakery",
    tag: "Website toko roti",
    image: "/images/bakery.png",
    link: "https://tugas-frontend-11-12.netlify.app/",
  },
  {
    name: "Kucing",
    tag: "Galeri kucing",
    image: "/images/kucing.png",
    link: "https://fathir-akbar-tugas-11-b.netlify.app/",
  },
  {
    name: "Orins",
    tag: "Company profile",
    image: "/images/orins.png",
    link: "https://orins-company-profile.vercel.app/",
  },
];

type GameOverlayProps = { onClose: () => void };

type ChromeAddressResult = { url: string } | { error: string };

function resolveChromeAddress(address: string): ChromeAddressResult {
  const value = address.trim();
  if (!value) {
    return { error: "Masukkan alamat web atau kata pencarian." };
  }

  const hasHttpScheme = /^https?:\/\//i.test(value);
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !hasHttpScheme) {
    return { error: "Browser ini hanya mendukung alamat HTTP dan HTTPS." };
  }

  const looksLikeWebAddress =
    /^(localhost|(?:[\w-]+\.)+[a-z]{2,}|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?(?:\/\S*)?$/i.test(
      value
    );
  const destination =
    hasHttpScheme || looksLikeWebAddress
      ? hasHttpScheme
        ? value
        : `https://${value}`
      : `https://www.google.com/search?q=${encodeURIComponent(value)}`;

  try {
    const url = new URL(destination);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { error: "Browser ini hanya mendukung alamat HTTP dan HTTPS." };
    }
    return { url: url.href };
  } catch {
    return { error: "Alamat web tidak valid." };
  }
}

export default function GameOverlay({ onClose }: GameOverlayProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<GameHandle | null>(null);
  const [closing, setClosing] = useState(false);
  const [showControlsIntro, setShowControlsIntro] = useState(true);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [computerOpen, setComputerOpen] = useState(false);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [chromeOpen, setChromeOpen] = useState(false);
  // Desktop Windows: aplikasi yang lagi kebuka + panel Start
  const [openApp, setOpenApp] = useState<"gallery" | "skills" | null>(null);
  const [startOpen, setStartOpen] = useState(false);
  const [chromeAddress, setChromeAddress] = useState("");
  const [chromeUrl, setChromeUrl] = useState<string | null>(null);
  const [chromeError, setChromeError] = useState("");
  const [chromeHistory, setChromeHistory] = useState<string[]>([]);
  const [chromeHistoryIndex, setChromeHistoryIndex] = useState(-1);
  const [chromeReloadToken, setChromeReloadToken] = useState(0);
  // Pratinjau screenshot web (jendela ala Snipping Tool)
  const [preview, setPreview] = useState<(typeof GALLERY_ITEMS)[number] | null>(
    null
  );
  const [clock, setClock] = useState<{ time: string; date: string } | null>(
    null
  );
  const anyPopupOpen = aboutOpen || computerOpen || pauseOpen;

  const close = useCallback(() => {
    setClosing(true);
    // Tunggu animasi fade-out 0.3s (sinkron dgn CSS) baru unmount
    window.setTimeout(onClose, 300);
  }, [onClose]);

  // Input pertama hanya menutup instruksi; kontrol game mulai pada input berikutnya.
  useEffect(() => {
    if (!showControlsIntro) return;

    const dismissIntro = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      setShowControlsIntro(false);
    };

    window.addEventListener("keydown", dismissIntro, true);
    return () => window.removeEventListener("keydown", dismissIntro, true);
  }, [showControlsIntro]);

  // ESC menutup panel/jendela yang aktif terlebih dahulu, lalu pause game.
  // E juga buat mematikan komputer (scene lagi pause, jadi Phaser gak dengar).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (aboutOpen) {
          setAboutOpen(false);
        } else if (chromeOpen) {
          setChromeOpen(false);
        } else if (explorerOpen) {
          setExplorerOpen(false);
        } else if (preview) {
          setPreview(null);
        } else if (computerOpen && startOpen) {
          setStartOpen(false);
        } else if (computerOpen && openApp) {
          setOpenApp(null);
        } else if (computerOpen) {
          setComputerOpen(false);
        } else if (pauseOpen) {
          setPauseOpen(false);
        } else {
          setPauseOpen(true);
        }
        return;
      }
      const target = e.target;
      const isEditingText =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement);
      if (
        computerOpen &&
        !isEditingText &&
        (e.key === "e" || e.key === "E")
      ) {
        setComputerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    aboutOpen,
    chromeOpen,
    computerOpen,
    explorerOpen,
    openApp,
    pauseOpen,
    startOpen,
    preview,
  ]);

  // Buka aplikasi desktop (pratinjau yang lagi kebuka ikut ditutup)
  const openApplication = (app: "gallery" | "skills") => {
    setOpenApp(app);
    setPreview(null);
    setStartOpen(false);
    setExplorerOpen(false);
    setChromeOpen(false);
  };

  const toggleExplorer = () => {
    setExplorerOpen((isOpen) => !isOpen);
    setOpenApp(null);
    setPreview(null);
    setStartOpen(false);
    setChromeOpen(false);
  };

  const toggleChrome = () => {
    setChromeOpen((isOpen) => !isOpen);
    setOpenApp(null);
    setPreview(null);
    setStartOpen(false);
    setExplorerOpen(false);
  };

  const submitChromeAddress = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = resolveChromeAddress(chromeAddress);
    if ("error" in result) {
      setChromeError(result.error);
      return;
    }

    const nextHistory = chromeHistory.slice(0, chromeHistoryIndex + 1);
    nextHistory.push(result.url);
    setChromeHistory(nextHistory);
    setChromeHistoryIndex(nextHistory.length - 1);
    setChromeUrl(result.url);
    setChromeAddress(result.url);
    setChromeError("");
  };

  const moveChromeHistory = (direction: -1 | 1) => {
    const nextIndex = chromeHistoryIndex + direction;
    if (nextIndex < 0 || nextIndex >= chromeHistory.length) return;

    const nextUrl = chromeHistory[nextIndex];
    setChromeHistoryIndex(nextIndex);
    setChromeUrl(nextUrl);
    setChromeAddress(nextUrl);
    setChromeError("");
  };

  // Jam taskbar (ngikutin waktu asli, kayak Windows beneran)
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setClock({
        time: now.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        }),
        date: now.toLocaleDateString("en-US", {
          month: "2-digit",
          day: "2-digit",
          year: "numeric",
        }),
      });
    };
    tick();
    const id = window.setInterval(tick, 20_000);
    return () => window.clearInterval(id);
  }, []);

  // Kunci scroll halaman belakang + bootstrap Phaser di dalam host div
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    let cancelled = false;

    (async () => {
      const [{ createFtrmanRoomGame }] = await Promise.all([
        import("../game/FtrmanRoomScene"),
      ]);
      if (cancelled || !hostRef.current) return;
      const game = createFtrmanRoomGame(hostRef.current) as GameHandle;
      gameRef.current = game;
      // Scene minta popup dibuka saat player berinteraksi dengan objek.
      game.events.on("ftrman:open-about", () => setAboutOpen(true));
      game.events.on("ftrman:open-computer", () => {
        // Desktop balik ke kondisi awal: 2 ikon app, panel Start ketutup
        setOpenApp(null);
        setPreview(null);
        setStartOpen(false);
        setComputerOpen(true);
      });
    })();

    return () => {
      cancelled = true;
      gameRef.current?.destroy(true);
      gameRef.current = null;
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Popup kebuka -> pause scene; nutup -> resume lagi
  useEffect(() => {
    const scene = gameRef.current?.scene.getScene(SCENE_KEY);
    if (!scene) return;
    if (anyPopupOpen) {
      scene.scene.pause();
    } else {
      scene.scene.resume();
    }
  }, [anyPopupOpen]);

  return (
    <div
      className={`game-overlay ${closing ? "game-overlay-closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="FTRMAN mini game"
    >
      {/* Host canvas Phaser (di-stretch penuh layar via CSS) */}
      <div ref={hostRef} className="game-overlay-host" />

      {showControlsIntro && (
        <div
          className="game-controls-intro"
          onPointerDown={() => setShowControlsIntro(false)}
          role="status"
          aria-label="WASD = move, SHIFT = run, E = interact. Press any key to continue."
        >
          <div className="game-controls-card">
            <div className="game-controls-row">
              <span className="game-controls-wasd" aria-label="WASD">
                <kbd className="game-keycap">W</kbd>
                <kbd className="game-keycap">A</kbd>
                <kbd className="game-keycap">S</kbd>
                <kbd className="game-keycap">D</kbd>
              </span>
              <span className="game-controls-label">= MOVE</span>
            </div>
            <div className="game-controls-row">
              <kbd className="game-keycap game-keycap-wide">SHIFT</kbd>
              <span className="game-controls-label">= RUN</span>
            </div>
            <div className="game-controls-row">
              <kbd className="game-keycap">E</kbd>
              <span className="game-controls-label">= INTERACT</span>
            </div>
            <span className="game-controls-continue">PRESS ANY KEY TO CONTINUE</span>
          </div>
        </div>
      )}

      {/* ===== Popup profil about (tekan E deket bingkai foto) ===== */}
      {aboutOpen && (
        <div
          className="game-popup"
          role="dialog"
          aria-modal="true"
          aria-label="Profil Fathir Akbar"
          onClick={() => setAboutOpen(false)} // klik backdrop = tutup
        >
          <div
            className="game-popup-card"
            onClick={(e) => e.stopPropagation()} // klik dlm kartu gak nutup
          >
            <button
              type="button"
              className="game-popup-close"
              onClick={() => setAboutOpen(false)}
              aria-label="Tutup profil"
            >
              ✕
            </button>
            <div className="game-popup-photo">
              <Image
                src="/images/about-me-FTRMAN.png"
                alt="Fathir Akbar"
                width={96}
                height={120}
                className="h-full w-full object-contain"
              />
            </div>
            <h3 className="game-popup-name">Fathir Akbar</h3>
            <p className="game-popup-role">PELAJAR · WEB DEV · DESAIN</p>
            <p className="game-popup-bio">
              Hallo! Aku Fathir Akbar, seorang pelajar yang suka belajar dunia
              IT, terutama website, pemrograman, dan desain. Aku juga senang
              membantu orang lain dengan skill yang aku punya.
            </p>
            <div className="game-popup-socials">
              {ABOUT_SOCIALS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target={social.href.startsWith("mailto") ? undefined : "_blank"}
                  rel={social.href.startsWith("mailto") ? undefined : "noopener noreferrer"}
                  aria-label={social.label}
                  className="game-popup-social"
                >
                  <Image
                    src={social.image}
                    alt={social.label}
                    width={28}
                    height={28}
                    className="h-full w-full object-cover"
                  />
                </a>
              ))}
            </div>
            <p className="game-popup-key">[E] tutup · klik luar juga bisa</p>
          </div>
        </div>
      )}

      {/* ===== Komputer: desktop ala Windows 11 (Galeri Web + Skills) ===== */}
      {computerOpen && (
        <div
          className="game-popup game-computer"
          role="dialog"
          aria-modal="true"
          aria-label="Komputer FTRMAN"
          onClick={() => setComputerOpen(false)} // klik luar monitor = matikan
        >
          <div
            className="game-monitor"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="game-monitor-screen win-desktop">
              <div className="win-wallpaper" aria-hidden="true" />

              {/* Dua shortcut aplikasi di desktop */}
              <div className="win-icons">
                <button
                  type="button"
                  className="win-icon"
                  onClick={() => openApplication("gallery")}
                >
                  <span className="win-icon-tile win-tile-gallery">
                    <IconGallery />
                  </span>
                  <span className="win-icon-label">Galeri Web</span>
                </button>
                <button
                  type="button"
                  className="win-icon"
                  onClick={() => openApplication("skills")}
                >
                  <span className="win-icon-tile win-tile-skills">
                    <IconSkills />
                  </span>
                  <span className="win-icon-label">Skills</span>
                </button>
              </div>

              {/* Jendela Galeri Web: screenshot web portofolio */}
              {openApp === "gallery" && (
                <section className="win-app win-app-gallery" aria-label="Aplikasi Galeri Web">
                  <div className="win-titlebar">
                    <span className="win-titlebar-icon win-tile-gallery">
                      <IconGallery />
                    </span>
                    <span className="win-titlebar-title">
                      Galeri Web — Portofolio
                    </span>
                    <div className="win-titlebar-controls">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenApp(null);
                          setStartOpen(false);
                        }}
                        aria-label="Tutup jendela"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="win-app-body">
                    <p className="win-app-head">Galeri Web</p>
                    <p className="win-app-sub">
                      Klik gambarnya buat lihat pratinjau, lalu tekan Buka web.
                    </p>
                    <ul className="win-gallery">
                      {GALLERY_ITEMS.map((item) => (
                        <li key={item.name}>
                          <button
                            type="button"
                            className="win-gallery-card"
                            onClick={() => setPreview(item)}
                          >
                            <span className="win-gallery-shot">
                              <Image
                                src={item.image}
                                alt={`Cuplikan web ${item.name}`}
                                width={1918}
                                height={948}
                                sizes="(max-width: 720px) 70vw, 220px"
                                className="win-gallery-img"
                              />
                            </span>
                            <span className="win-gallery-meta">
                              <span className="win-gallery-name">{item.name}</span>
                              <span className="win-gallery-tag">{item.tag}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              )}

              {/* Jendela Skills: bar level teknologi */}
              {openApp === "skills" && (
                <section className="win-app win-app-skills" aria-label="Aplikasi Skills">
                  <div className="win-titlebar">
                    <span className="win-titlebar-icon win-tile-skills">
                      <IconSkills />
                    </span>
                    <span className="win-titlebar-title">Skills</span>
                    <div className="win-titlebar-controls">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenApp(null);
                          setStartOpen(false);
                        }}
                        aria-label="Tutup jendela"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="win-app-body">
                    <p className="win-app-head">Skills</p>
                    <p className="win-app-sub">
                      Teknologi yang aku pakai buat bikin web.
                    </p>
                    <ul className="win-skill-list">
                      {SKILL_ITEMS.map((skill, index) => (
                        <li key={skill.name} className="win-skill">
                          <div className="win-skill-top">
                            <span>{skill.name}</span>
                            <span>{skill.level}%</span>
                          </div>
                          <div className="win-skill-track">
                            <span
                              style={{
                                width: `${skill.level}%`,
                                animationDelay: `${index * 60}ms`,
                              }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              )}

              {explorerOpen && (
                <section
                  className="win-app win-app-explorer"
                  aria-label="Folder aplikasi"
                >
                  <div className="win-titlebar">
                    <span className="win-titlebar-icon win-tile-explorer">
                      <IconExplorer />
                    </span>
                    <span className="win-titlebar-title">Folder</span>
                    <div className="win-titlebar-controls">
                      <button
                        type="button"
                        onClick={() => setExplorerOpen(false)}
                        aria-label="Tutup folder"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="win-explorer-toolbar">
                    <span aria-hidden="true">←</span>
                    <span aria-hidden="true">↑</span>
                    <div className="win-explorer-path">Desktop&nbsp; › &nbsp;Apps</div>
                  </div>
                  <div className="win-explorer-content">
                    <button
                      type="button"
                      className="win-explorer-item"
                      onClick={() => openApplication("gallery")}
                    >
                      <span className="win-icon-tile win-tile-gallery">
                        <IconGallery />
                      </span>
                      <span>Galeri Web</span>
                    </button>
                    <button
                      type="button"
                      className="win-explorer-item"
                      onClick={() => openApplication("skills")}
                    >
                      <span className="win-icon-tile win-tile-skills">
                        <IconSkills />
                      </span>
                      <span>Skills</span>
                    </button>
                  </div>
                </section>
              )}

              {chromeOpen && (
                <section className="win-app win-app-chrome" aria-label="Google Chrome">
                  <div className="win-titlebar">
                    <span className="win-titlebar-icon win-tile-chrome">
                      <IconChrome />
                    </span>
                    <span className="win-titlebar-title">
                      {chromeUrl ? new URL(chromeUrl).hostname : "Tab Baru"} — Google Chrome
                    </span>
                    <div className="win-titlebar-controls">
                      <button
                        type="button"
                        onClick={() => setChromeOpen(false)}
                        aria-label="Tutup Chrome"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="win-chrome-toolbar">
                    <button
                      type="button"
                      className="win-chrome-control"
                      onClick={() => moveChromeHistory(-1)}
                      disabled={chromeHistoryIndex <= 0}
                      aria-label="Kembali"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      className="win-chrome-control"
                      onClick={() => moveChromeHistory(1)}
                      disabled={chromeHistoryIndex >= chromeHistory.length - 1}
                      aria-label="Maju"
                    >
                      →
                    </button>
                    <button
                      type="button"
                      className="win-chrome-control"
                      onClick={() => setChromeReloadToken((token) => token + 1)}
                      aria-label="Muat ulang"
                    >
                      ↻
                    </button>
                    <form
                      className="win-chrome-address"
                      onSubmit={submitChromeAddress}
                    >
                      <IconSearch />
                      <input
                        type="text"
                        value={chromeAddress}
                        onChange={(event) => setChromeAddress(event.target.value)}
                        placeholder="Telusuri Google atau ketik URL"
                        aria-label="Telusuri Google atau ketik URL"
                      />
                      <button type="submit" aria-label="Buka alamat">
                        ↵
                      </button>
                    </form>
                    {chromeUrl && (
                      <a
                        className="win-chrome-external"
                        href={chromeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Buka halaman di tab baru"
                        title="Buka halaman di tab baru"
                      >
                        <IconExternal />
                      </a>
                    )}
                  </div>
                  {chromeError && (
                    <p className="win-chrome-error" role="alert">
                      {chromeError}
                    </p>
                  )}
                  <div className="win-chrome-content">
                    {chromeUrl ? (
                      <iframe
                        key={`${chromeUrl}-${chromeReloadToken}`}
                        src={chromeUrl}
                        title={`Halaman ${chromeUrl}`}
                        sandbox="allow-forms allow-scripts allow-popups allow-popups-to-escape-sandbox"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="win-chrome-home">
                        <span className="win-chrome-home-logo">
                          <IconChrome />
                        </span>
                        <h2>Google Chrome</h2>
                        <p>Telusuri web atau masukkan alamat di kolom atas.</p>
                        <small>
                          Beberapa situs membatasi tampilan di dalam browser. Gunakan
                          tombol buka tab baru jika halaman tidak muncul.
                        </small>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* ===== Pratinjau gambar galeri (jendela ala Snipping Tool) ===== */}
              {preview && (
                <section
                  className="win-app win-app-preview"
                  aria-label={`Pratinjau ${preview.name}`}
                >
                  <div className="win-titlebar">
                    <span className="win-titlebar-icon win-tile-gallery">
                      <IconGallery />
                    </span>
                    <span className="win-titlebar-title">
                      {preview.name} — {preview.tag}
                    </span>
                    <div className="win-titlebar-controls">
                      <button
                        type="button"
                        onClick={() => setPreview(null)}
                        aria-label="Tutup pratinjau"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  <div className="win-preview-bar">
                    <span className="win-preview-new">
                      <IconPlus />
                      New
                    </span>
                    <span className="win-preview-seg">
                      <span className="is-active">
                        <IconCamera />
                      </span>
                      <span>
                        <IconVideo />
                      </span>
                    </span>
                    <span className="win-preview-tool">
                      <IconRotate />
                    </span>
                    <span className="win-preview-tool">
                      <IconEyeOff />
                    </span>
                    <span className="win-preview-gap" />
                    <a
                      className="win-preview-open"
                      href={preview.link}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Buka web
                      <IconExternal />
                    </a>
                  </div>

                  <div className="win-preview-body">
                    <Image
                      src={preview.image}
                      alt={`Pratinjau web ${preview.name}`}
                      width={1918}
                      height={948}
                      sizes="(max-width: 720px) 92vw, 820px"
                      className="win-preview-img"
                    />
                  </div>

                  <div className="win-preview-tools" aria-hidden="true">
                    <span className="is-active">
                      <IconCrop />
                    </span>
                    <span>
                      <IconPen />
                    </span>
                    <span>
                      <IconHighlighter />
                    </span>
                    <span>
                      <IconEraser />
                    </span>
                    <span>
                      <IconCopy />
                    </span>
                    <span>
                      <IconUndo />
                    </span>
                    <span>
                      <IconRedo />
                    </span>
                  </div>
                </section>
              )}

              {/* Panel Start */}
              {startOpen && (
                <div className="win-start" role="menu">
                  <p className="win-start-head">FTR-OS 11</p>
                  <div className="win-start-apps">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openApplication("gallery")}
                    >
                      <span className="win-icon-tile win-tile-gallery">
                        <IconGallery />
                      </span>
                      Galeri Web
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openApplication("skills")}
                    >
                      <span className="win-icon-tile win-tile-skills">
                        <IconSkills />
                      </span>
                      Skills
                    </button>
                  </div>
                  <p className="win-start-note">2 aplikasi terpasang</p>
                </div>
              )}

              {/* Taskbar ala Windows 11 */}
              <div className="win-taskbar">
                <button
                  type="button"
                  className={`win-tb-start ${startOpen ? "is-active" : ""}`}
                  onClick={() => setStartOpen((v) => !v)}
                  aria-label="Start"
                  aria-expanded={startOpen}
                >
                  <span className="win-logo" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                  </span>
                </button>

                <span className="win-tb-search" aria-hidden="true">
                  <IconSearch />
                  <span>Search</span>
                </span>

                <span className="win-tb-divider" aria-hidden="true" />

                <div className="win-tb-apps">
                  <button
                    type="button"
                    className={`win-tb-btn ${explorerOpen ? "is-open" : ""}`}
                    onClick={toggleExplorer}
                    title="Folder"
                    aria-label="Buka Folder"
                  >
                    <span className="win-tb-tile win-tile-explorer">
                      <IconExplorer />
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`win-tb-btn ${openApp === "skills" ? "is-open" : ""}`}
                    onClick={() => openApplication("skills")}
                    title="Skills"
                    aria-label="Buka aplikasi Skills"
                  >
                    <span className="win-tb-tile win-tile-skills">
                      <IconSkills />
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`win-tb-btn ${openApp === "gallery" ? "is-open" : ""}`}
                    onClick={() => openApplication("gallery")}
                    title="Galeri Web"
                    aria-label="Buka aplikasi Galeri Web"
                  >
                    <span className="win-tb-tile win-tile-gallery">
                      <IconGallery />
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`win-tb-btn ${chromeOpen ? "is-open" : ""}`}
                    onClick={toggleChrome}
                    title="Google Chrome"
                    aria-label="Buka Google Chrome"
                  >
                    <span className="win-tb-tile win-tile-chrome">
                      <IconChrome />
                    </span>
                  </button>
                </div>

                <div className="win-tb-tray">
                  <span className="win-tb-icon-btn" aria-hidden="true">
                    <IconChevronUp />
                  </span>
                  <span className="win-tb-icon-btn win-hide-sm" aria-hidden="true">
                    <IconKeyboard />
                  </span>
                  <span className="win-tray-text win-hide-sm">IND</span>
                  <span className="win-tb-icon-btn" aria-hidden="true">
                    <IconWifi />
                  </span>
                  <span className="win-tb-icon-btn" aria-hidden="true">
                    <IconVolume />
                  </span>
                  <span className="win-tray-battery">
                    <IconBattery />
                    <span className="win-hide-sm">100%</span>
                  </span>
                  <span className="win-tray-clock">
                    <span>{clock?.time ?? "2:29 PM"}</span>
                    <span>{clock?.date ?? "12/11/2026"}</span>
                  </span>
                  <span className="win-tb-icon-btn" aria-hidden="true">
                    <IconBell />
                  </span>
                </div>
              </div>
            </div>
            <p className="game-monitor-hint">
              [E] / ESC matikan komputer · klik di luar monitor juga bisa
            </p>
          </div>
        </div>
            )}

      {pauseOpen && (
        <div
          className="game-pause-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Menu pause"
        >
          <section className="game-pause-panel">
            <p className="game-pause-eyebrow">FTRMAN ROOM · 01</p>
            <h2 className="game-pause-title">PAUSE</h2>
            <p className="game-pause-copy">Permainan sedang dijeda.</p>
            <div className="game-pause-actions">
              <button
                type="button"
                className="game-pause-button game-pause-button-primary"
                onClick={() => setPauseOpen(false)}
              >
                Lanjut
              </button>
              <button
                type="button"
                className="game-pause-button"
                onClick={close}
              >
                Keluar
              </button>
            </div>
            <p className="game-pause-hint">TEKAN ESC UNTUK MELANJUTKAN</p>
          </section>
          <div className="game-pause-blur" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

// ===== Ikon-ikon desktop Windows (SVG inline, tanpa aset luar) =====

function IconGallery() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" fill="#ffffff" opacity="0.94" />
      <path
        d="M4.8 16.6l4.3-5 3.5 3.9 2.6-2.9 4 4"
        fill="none"
        stroke="#1a63d8"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8.2" cy="9.2" r="1.4" fill="#1a63d8" />
    </svg>
  );
}

function IconSkills() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 7.5L4.5 12L9 16.5" />
      <path d="M15 7.5L19.5 12L15 16.5" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#c9cdd4" strokeWidth="2" strokeLinecap="round">
      <circle cx="10.5" cy="10.5" r="5.5" />
      <path d="M15 15l4.5 4.5" />
    </svg>
  );
}

function IconExplorer() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 7.5h7l2 2.5h9v8.5a1.5 1.5 0 01-1.5 1.5H4.5A1.5 1.5 0 013 18.5V7.5z" fill="#ffcf4a" />
      <path d="M3 10.5h18v8a1.5 1.5 0 01-1.5 1.5H4.5A1.5 1.5 0 013 18.5v-8z" fill="#f5b722" />
      <path d="M5 15.5h14" stroke="#ffffff" strokeWidth="1.4" opacity="0.75" />
    </svg>
  );
}

function IconChrome() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#fbbc04" />
      <path d="M12 12h11A11 11 0 004.1 3.2l5.5 9.5" fill="#ea4335" />
      <path d="M12 12l-5.5 9.5A11 11 0 0023 12H12" fill="#34a853" />
      <circle cx="12" cy="12" r="4.4" fill="#4285f4" stroke="#ffffff" strokeWidth="1.5" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function IconCamera() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8.5h3l1.6-2.5h8.8L18 8.5h3a1 1 0 011 1v9a1 1 0 01-1 1H3a1 1 0 01-1-1v-9a1 1 0 011-1z" />
      <circle cx="12" cy="14" r="3.6" />
    </svg>
  );
}

function IconVideo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.5" y="6.5" width="12.5" height="11" rx="2" />
      <path d="M15 11l6-3.2v8.4L15 13" />
    </svg>
  );
}

function IconRotate() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 12a8 8 0 11-2.7-6" />
      <path d="M20 4v4.5h-4.5" />
    </svg>
  );
}

function IconEyeOff() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 3.5l17 17" />
      <path d="M9.9 5.6A9.4 9.4 0 0112 5.4c5 0 8.7 4.4 8.7 6.1 0 1-.9 2.4-2.4 3.7M6.3 7.4C4.5 9 3.3 10.7 3.3 11.5c0 1.7 3.7 6.1 8.7 6.1 1.3 0 2.5-.3 3.5-.8" />
    </svg>
  );
}

function IconExternal() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13.5 4.5H20V11" />
      <path d="M20 4.5l-8.5 8.5" />
      <path d="M18 14.5V19a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h4.5" />
    </svg>
  );
}

function IconCrop() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 2.5V17a1 1 0 001 1h14.5" />
      <path d="M2.5 7H17a1 1 0 011 1v14.5" />
    </svg>
  );
}

function IconPen() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20l4-1L20 7a2 2 0 000-2.8L19.8 4a2 2 0 00-2.8 0L5 16l-1 4z" />
      <path d="M14.5 6.5l3 3" />
    </svg>
  );
}

function IconHighlighter() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 18.5h5l9-9-4-4-9 9v4z" />
      <path d="M3 21.5h18" opacity="0.55" />
    </svg>
  );
}

function IconEraser() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 20H5l-2.5-2.5a1.5 1.5 0 010-2.1l9-9a1.5 1.5 0 012.1 0l4.9 4.9a1.5 1.5 0 010 2.1L13.5 20H9z" />
      <path d="M8 11l5.5 5.5" />
    </svg>
  );
}

function IconCopy() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8.5" y="8.5" width="12" height="12" rx="1.5" />
      <path d="M15.5 5.5V4a1 1 0 00-1-1H4a1 1 0 00-1 1v10.5a1 1 0 001 1h1.5" />
    </svg>
  );
}

function IconUndo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 6L4 11l5 5" />
      <path d="M4 11h9a6 6 0 016 6v2" />
    </svg>
  );
}

function IconRedo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 6l5 5-5 5" />
      <path d="M20 11h-9a6 6 0 00-6 6v2" />
    </svg>
  );
}

function IconChevronUp() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#e6e9ee" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 14.5L12 8.5l6 6" />
    </svg>
  );
}

function IconKeyboard() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#e6e9ee" strokeWidth="1.6" strokeLinejoin="round">
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <path d="M6 9.5h1M9.5 9.5h1M13 9.5h1M16.5 9.5h1M6 12.5h1M9.5 12.5h1M13 12.5h1M16.5 12.5h1M8 15.5h8" strokeLinecap="round" />
    </svg>
  );
}

function IconWifi() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#e6e9ee" strokeWidth="1.8" strokeLinecap="round">
      <path d="M3.5 9.2a12.5 12.5 0 0117 0" />
      <path d="M6.6 12.6a8 8 0 0110.8 0" />
      <path d="M9.6 16a4 4 0 014.8 0" />
      <circle cx="12" cy="19" r="1.1" fill="#e6e9ee" stroke="none" />
    </svg>
  );
}

function IconVolume() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="#e6e9ee" stroke="#e6e9ee" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M4 9.5h3.2L12 5.8v12.4L7.2 14.5H4z" strokeLinecap="round" />
      <path d="M15 9a4.4 4.4 0 010 6" fill="none" strokeLinecap="round" />
      <path d="M17.5 6.5a7.6 7.6 0 010 11" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function IconBattery() {
  return (
    <svg viewBox="0 0 30 24" aria-hidden="true" fill="none" stroke="#e6e9ee" strokeWidth="1.6">
      <rect x="2" y="7" width="22" height="10" rx="2" />
      <rect x="5" y="9.5" width="16" height="5" rx="1" fill="#7bd88f" stroke="none" />
      <path d="M25.5 10.5v3" strokeLinecap="round" />
    </svg>
  );
}

function IconBell() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#e6e9ee" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 16.5V11a6 6 0 1112 0v5.5l1.5 1.5h-15z" />
      <path d="M10 20a2 2 0 004 0" />
    </svg>
  );
}
