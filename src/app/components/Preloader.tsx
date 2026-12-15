"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "../lang";

// Alur opening:
// 1. Fase "loading": loading screen lama — video kecil di pojok kanan bawah,
//    label "Loading..." di kiri vid, garis progres preload di dasar layar.
// 2. Loading web beres -> Fase "intro": opening-website.mp4 full-screen
//    (diputar 1x).
// 3. Vid intro habis -> Fase "enter": gambar ftrmanvol1.png full-screen +
//    tulisan "Press Enter or Space to Enter" di bawah layar; klik/tap,
//    tombol Enter, atau tombol Spasi untuk masuk.
const CORNER_VIDEO = "/video/loading.mp4"; // video kecil pojok saat loading
const INTRO_VIDEO = "/video/opening-website.mp4"; // intro full-screen setelah loading
const ENTER_IMAGE = "/images/ftrmanvol1.png"; // gambar gate masuk

// 2 video opening: PRIORITAS utama saat loading — dibuffer duluan biar pas
// diputar full-screen gak kejedot buffering. Urutannya = urutan diputar.
const VIDEO_PRELOADS = [
  "/video/loading.mp4", // corner video saat loading
  "/video/opening-website.mp4", // intro full-screen
];

// Gambar2 yang dipakai hero/about/project/navbar/social + logo: diunduh di
// background selama loading, jadi begitu masuk kebanyakan udah ke-cache.
const PRELOAD_ASSETS = [
  "/images/ftrmanvol1.png", // gambar gate masuk
  "/images/meteor-malam.png",
  "/images/FTR.png",
  "/images/FTR-WHITEMODE.png",
  "/images/FTRMAN-LOGO.png",
  "/images/instagram.jpeg",
  "/images/Github.jpeg",
  "/images/email.jpeg",
  "/images/skills/canva.svg",
];

// Awal game saja: aset scene pertama (kamar FtrmanRoom), bukan seluruh game.
// Ditunggu selama loading supaya pas game dibuka langsung tampil.
const GAME_START_ASSETS = [
  "/images/about-me-FTRMAN.png",
  "/images/win11-monitor.png",
  "/images/mujaer.png",
  "/images/catfoto.png",
  "/images/samurai.png",
  "/images/omen.png",
  "/images/boleh.png",
  "/images/FTRMAN-action.png",
  "/images/meme-prabowo.png",
  "/images/hero-walk-right.png",
  "/images/hero-walk-left.png",
  "/images/hero-run-right.png",
  "/images/hero-run-left.png",
];

// Catatan: gambar2 project (space/tiktak/bakery/kucing/orins) gak di-preload
// lagi — section My Project udah dihapus dr halaman utama (pindah ke dalem
// mini game sebagai popup list, jadi gambarnya gak kepake).

// Jaring pengaman: kalau ada video lambat/gagal, tetap lanjut (sisanya
// selesai dibuffer di background, gak menggantung preloader)
const ASSET_TIMEOUT_MS = 12000;

// Loading tampil minimal selama ini biar corner-nya sempat terlihat
const MIN_LOAD_MS = 1800;

// Jeda setelah semua siap sebelum mulai video intro
const HOLD_MS = 400;

// Durasi fade-out preloader saat masuk (harus sinkron dgn CSS 0.55s)
const LEAVE_MS = 550;

type Phase =
  | "loading" // loading screen lama: corner video + label + garis progres
  | "intro" // opening-website.mp4 full-screen, diputar sekali
  | "enter"; // gambar ftrmanvol1.png + klik untuk masuk

export default function Preloader() {
  const [visible, setVisible] = useState(true);
  const [phase, setPhase] = useState<Phase>("loading");
  const [leaving, setLeaving] = useState(false);
  const [videosReady, setVideosReady] = useState(false); // 2 video opening beres dibuffer
  const [videosDone, setVideosDone] = useState(0); // video yang sudah beres dibuffer

  const startedAtRef = useRef(0);
  const skippedAtRef = useRef(0); // waktu skip terakhir (anti klik tembus)

  // Skip: langsung lompat ke gate masuk (gambar + klik).
  // Tombolnya cuma tampil di fase intro (video opening).
  const handleSkipIntro = useCallback(() => {
    skippedAtRef.current = Date.now(); // klik tombol gak boleh ikut masuk
    setPhase("enter");
  }, []);

  /* ===== Preload saat loading =====
     PRIORITAS 1: 2 video opening dibuffer duluan (ditunggu sampai
     canplaythrough) — progresnya jadi bahan loading strip bawah, dan
     video2 inilah yang ditunggu sebelum lanjut ke intro.
     PRIORITAS 2: gambar2 + font halaman diunduh di background tanpa
     ditunggu — begitu masuk situs, kebanyakan udah ke-cache. */
  useEffect(() => {
    startedAtRef.current = Date.now();
    let cancelled = false;
    let done = 0;
    let finished = false;
    let imageDone = 0;
    const gameStartAssets = [
      ...GAME_START_ASSETS,
      // Berita TV sesuai bahasa aktif.
      t("/images/berita-meteor.png", "/images/berita-meteor-inggris.png"),
    ];
    const totalTasks = VIDEO_PRELOADS.length + gameStartAssets.length;
    const tickImage = () => {
      if (cancelled || finished) return;
      imageDone += 1;
      setVideosDone(done + imageDone);
      if (done + imageDone >= totalTasks) finishVideos();
    };

    const finishVideos = () => {
      if (finished || cancelled) return;
      finished = true;
      setVideosReady(true);
    };

    const tickVideo = () => {
      if (cancelled || finished) return;
      done += 1;
      setVideosDone(done + imageDone);
      if (done + imageDone >= totalTasks) finishVideos();
    };

    // Buffer video paling awal (urutan = urutan pemutaran). <video> detached
    // dengan preload=auto mengisi media cache yang sama dgn player aslinya.
    const cleanups = VIDEO_PRELOADS.map((src) => {
      const vid = document.createElement("video");
      vid.preload = "auto";
      vid.muted = true;
      let timer: number | null = null;
      const onDone = () => {
        if (timer !== null) window.clearTimeout(timer);
        timer = null;
        vid.removeEventListener("canplaythrough", onDone);
        vid.removeEventListener("error", onDone);
        tickVideo(); // video gagal load juga dihitung, jangan nyangkutin
      };
      // Jaring pengaman per video: buffer yang kelamaan gak boleh nahan loading
      timer = window.setTimeout(onDone, ASSET_TIMEOUT_MS);
      vid.addEventListener("canplaythrough", onDone, { once: true });
      vid.addEventListener("error", onDone, { once: true });
      vid.src = src;
      vid.load();
      return () => {
        if (timer !== null) window.clearTimeout(timer);
        vid.removeEventListener("canplaythrough", onDone);
        vid.removeEventListener("error", onDone);
      };
    });

    // Aset awal game: diunduh paralel dan ditunggu (dengan batas waktu).
    const imageCleanups = gameStartAssets.map((src) => {
      const img = new Image();
      let timer: number | null = null;
      const onDone = () => {
        if (timer !== null) window.clearTimeout(timer);
        timer = null;
        img.onload = null;
        img.onerror = null;
        tickImage();
      };
      timer = window.setTimeout(onDone, ASSET_TIMEOUT_MS);
      img.onload = onDone;
      img.onerror = onDone;
      img.src = src;
      return () => {
        if (timer !== null) window.clearTimeout(timer);
        img.onload = null;
        img.onerror = null;
      };
    });

    // Gambar + font: background doang, gak nahan transisi loading -> intro
    PRELOAD_ASSETS.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.catch(() => {});
    }

    return () => {
      cancelled = true;
      cleanups.forEach((cleanup) => cleanup());
      imageCleanups.forEach((cleanup) => cleanup());
    };
  }, []);

  // Loading -> intro: tunggu 2 video opening BERES dibuffer DAN durasi
  // minimal biar loading screen-nya keburu terlihat, lalu mulai video
  // intro full-screen. Gambar/font gak nahan transisi ini.
  useEffect(() => {
    if (phase !== "loading" || !videosReady) return undefined;
    const remain = Math.max(
      0,
      MIN_LOAD_MS - (Date.now() - startedAtRef.current)
    );
    const t = window.setTimeout(() => setPhase("intro"), remain + HOLD_MS);
    return () => window.clearTimeout(t);
  }, [phase, videosReady]);

  // Masuk ke situs: fade-out preloader lalu unmount. Gate-nya murni
  // klik/tap di mana pun.
  const handleEnter = useCallback(() => {
    if (phase !== "enter" || leaving) return;
    // Klik tombol skip gak boleh langsung ikut masuk.
    if (Date.now() - skippedAtRef.current < 500) return;
    setLeaving(true);
    window.setTimeout(() => setVisible(false), LEAVE_MS);
  }, [phase, leaving]);

  // Klik di mana pun saat gambar gate masuk tampil = masuk.
  useEffect(() => {
    if (phase !== "enter" || leaving) return undefined;
    window.addEventListener("pointerdown", handleEnter);
    return () => window.removeEventListener("pointerdown", handleEnter);
  }, [phase, leaving, handleEnter]);

  // Tombol Enter atau Spasi juga masuk dari fase gambar gate.
  useEffect(() => {
    if (phase !== "enter" || leaving) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      if (event.repeat) return;
      handleEnter();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [phase, leaving, handleEnter]);

  // Kunci scroll halaman belakang selama preloader tampil (loading + video
  // opening + gate masuk). Kunci lepas begitu pengguna masuk (preloader
  // unmount) atau saat fade-out selesai.
  useEffect(() => {
    if (!visible) return undefined;
    const prevHtml = document.documentElement.style.overflow;
    const prevBody = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
    };
  }, [visible]);

  if (!visible) return null;

  // Loading strip = progres buffering 2 video opening (yang ditunggu)
  const percent = videosReady
    ? 100
    : Math.min(100, Math.round((videosDone / (VIDEO_PRELOADS.length + GAME_START_ASSETS.length + 1)) * 100));

  return (
    <div
      className={`preloader ${leaving ? "preloader-leaving" : ""}`}
      role="status"
      aria-label="Loading FTRMAN portfolio"
      onContextMenu={(e) => e.preventDefault()} // tekan-tahan di mana pun gak buka menu
    >
      {/* ===== Fase 1: loading screen ala game ===== */}
      {phase === "loading" && (
        <>
          <div className="preloader-loadwrap">
            <div className="preloader-loading">
              <span>Loading</span>
              <span className="preloader-dots">...</span>
            </div>
            <video
              className="preloader-corner-video"
              src={CORNER_VIDEO}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              // Jaring pengaman: kalau atribut loop diabaikan browser
              // (biasanya gara2 codec), putar ulang manual begitu selesai.
              onEnded={(e) => {
                e.currentTarget.currentTime = 0;
                e.currentTarget.play().catch(() => {});
              }}
            />
          </div>
          {/* Loading strip: mengikuti progres preload aset asli */}
          <div className="preloader-progress">
            <span style={{ width: `${percent}%` }} />
          </div>
        </>
      )}

      {/* ===== Fase 2: video intro full-screen (diputar sekali) ===== */}      {phase === "intro" && (
        <video
          key="intro-video"
          className="preloader-video-full"
          src={INTRO_VIDEO}
          autoPlay
          muted
          playsInline
          preload="auto"
          // Vid intro habis -> nyambung ke gambar gate masuk
          onEnded={() => setPhase("enter")}
          onError={() => setPhase("enter")}
        />
      )}

      {/* ===== Fase 3: gambar ftrmanvol1.png full-screen + teks ajakan ===== */}
      {phase === "enter" && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key="enter-image"
            className="preloader-video-full preloader-enter-image"
            src={ENTER_IMAGE}
            alt="FTRMAN Vol 1"
            draggable={false}
          />
          <p className="preloader-enter-hint">Press Enter or Space to Enter</p>
        </>
      )}

      {/* ===== Tombol skip: hanya saat video opening (fase intro) ===== */}
      {phase === "intro" && !leaving && (
        <button
          type="button"
          className="preloader-skip"
          onClick={handleSkipIntro}
          // Jangan biarkan klik tombol tembus ke listener layar.
          onPointerDown={(e) => e.stopPropagation()}
          aria-label="Skip video opening"
        >
          skip
        </button>
      )}
    </div>
  );
}
