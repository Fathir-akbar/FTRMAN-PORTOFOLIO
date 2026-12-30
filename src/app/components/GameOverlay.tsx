"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import Image from "next/image";
import {
  DEFAULT_GALLERY_ITEMS,
  getCachedUploadedProjects,
  loadUploadedProjects,
  type GalleryProject,
} from "../gallery-store";
import { tt, useLang, setLang, type Lang } from "../lang";
import { touchInput, resetTouchInput } from "../game/touchInput";
import { setMusicBlocked, setMusicPaused, stopMusic } from "../game/music";
import {
  createSave,
  deleteSave,
  getSaveByName,
  isPlayerMode,
  listSaves,
  nextSaveName,
  overwriteSave,
  SECOND_SAVE_NAME,
  setGameMode,
  upsertNamedSave,
  type SaveSlot,
} from "../game/saveData";
import {
  applyProgress,
  freshProgress,
  hasStoryStarted,
  markStoryStarted,
  resetPaper2Used,
  resetPaperUsed,
  snapshotProgress,
} from "../game/progress";
import {
  canUseFullscreen,
  exitAppFullscreen,
  isFullscreenActive,
  lockEscapeKey,
  requestAppFullscreen,
  requestElementFullscreen,
  unlockKeyboard,
} from "../game/fullscreen";

// Overlay fullscreen buat mini game Phaser. Phaser di-dynamic import
// begitu overlay dibuka pertama kali — gak nambah bundle halaman utama.
// ESC membuka menu pause; pintu rumah di scene luar bisa dipakai masuk lagi.
// Menu bis di scene luar juga memakai ESC (waktu terbuka, pause tidak jalan).
// Interaksi: komputer di meja + F -> desktop ala Windows 11, dengan folder
// berisi Galeri Web & Skills serta Chrome; bingkai foto + E -> popup profil.

// Tipe minimal game Phaser (structural, biar gak perlu import runtime)
type GameHandle = {
  destroy: (removeCanvas: boolean, noReturn?: boolean) => void;
  scene: {
    getScene: (key: string) => {
      scene: {
        pause: () => void;
        resume: () => void;
        start: (key: string, data?: Record<string, unknown>) => void;
      };
      sys: { settings: { status: number; active: boolean } };
    } | null;
    pause: (key?: string) => unknown;
    resume: (key?: string) => unknown;
  };
  events: {
    on: (event: string, cb: (...args: never[]) => void) => void;
    off: (event: string, cb: (...args: never[]) => void) => void;
    emit: (event: string, ...args: never[]) => void;
  };
};

const SCENE_KEY = "FtrmanRoom";
const SCENE_KEYS = [
  "FtrmanRoom",
  "House",
  "Sawah",
  "Malang",
  "MalangStory",
  "MalamStory",
  "TempatKosong",  "Kota",
  "Sekolah",
  "Lorong",
  "LabScene",
] as const;
// Status scene Phaser dari Phaser.Scenes: RUNNING = 5, PAUSED = 6
// (node_modules/phaser/src/scene/const.js). Scene aktif yang benar-benar
// jalan berstatus RUNNING; scene lain yang pernah dibuat bisa saja
// berstatus selain PAUSED (mis. SHUTDOWN/destroyed), jadi deteksi scene
// aktif wajib cek RUNNING, bukan sekadar tidak PAUSED.
const PHASER_RUNNING = 5;
const PHASER_PAUSED = 6;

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

// Isi aplikasi Galeri Web: projek bawaan + projek hasil upload dari
// halaman /upload-galeri (database bersama, lihat gallery-store).

type GameOverlayProps = {
  onClose: () => void;
  startSceneKey?: string;
  /** Game sedang di-minimize (disembunyikan, tetap hidup di belakang). */
  minimized?: boolean;
  /** Sembunyikan game ke desktop tanpa menghancurkannya. */
  onMinimize?: () => void;
  /** Tampil di dalam jendela OS kecil (bukan overlay layar penuh). */
  windowed?: boolean;
};

type ChromeAddressResult = { url: string } | { error: string };

function resolveChromeAddress(address: string, lang: Lang): ChromeAddressResult {
  const value = address.trim();
  if (!value) {
    return { error: tt(lang, "Masukkan alamat web atau kata pencarian.", "Enter a web address or search terms.") };
  }

  const hasHttpScheme = /^https?:\/\//i.test(value);
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !hasHttpScheme) {
    return { error: tt(lang, "Browser ini hanya mendukung alamat HTTP dan HTTPS.", "This browser only supports HTTP and HTTPS addresses.") };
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
      return { error: tt(lang, "Browser ini hanya mendukung alamat HTTP dan HTTPS.", "This browser only supports HTTP and HTTPS addresses.") };
    }
    return { url: url.href };
  } catch {
    return { error: tt(lang, "Alamat web tidak valid.", "Invalid web address.") };
  }
}

export default function GameOverlay({ onClose, startSceneKey, minimized = false, onMinimize, windowed = false }: GameOverlayProps) {
  const lang = useLang();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chromeAddressRef = useRef<HTMLInputElement | null>(null);
  const gameRef = useRef<GameHandle | null>(null);
  const [closing, setClosing] = useState(false);
  // Opening + disclaimer muncul pas game dibuka dari aplikasi game (tombol
  // Mainkan), bukan saat pemain menekan pintu kamar. Urutan: opening dulu,
  // baru disclaimer (keduanya jalan otomatis).
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  // Intro tambahan "made with" + logo Freebuff antara opening dan disclaimer.
  const [showMadeWith, setShowMadeWith] = useState(false);
  // Instruksi kontrol tampil setelah opening + disclaimer selesai.
  const [showControlsIntro, setShowControlsIntro] = useState(false);
  // Pertanyaan konfirmasi sebelum masuk mode cerita (pintu kamar).
  const [storyQuestionOpen, setStoryQuestionOpen] = useState(false);
  // Daftar simpanan untuk mode cerita (pintu kamar).
  const [storyConfirmOpen, setStoryConfirmOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  // Animasi opening ftr-mempersembahkan.png (fade in/out full screen).
  const [storyIntro, setStoryIntro] = useState(() => isPlayerMode());
  // Durasi opening tetap 5 detik.
  const [storyIntroDuration, setStoryIntroDuration] = useState(5);
  // Daftar simpanan di menu pause untuk memuat simpanan lama.
  const [loadOpen, setLoadOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const pausePanelRef = useRef<HTMLElement | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Tombol fullscreen di menu pause hanya ada kalau browser mendukung.
  const [fullscreenSupported, setFullscreenSupported] = useState(false);
  const [fullscreenOn, setFullscreenOn] = useState(false);
  const intentionalExitRef = useRef(false);
  const wasFullscreenRef = useRef(false);
  // Di jendela OS, layar besar = jendela game itu sendiri yang di-fullscreen.
  const requestGameFullscreen = () => {
    const winEl = windowed
      ? hostRef.current?.closest<HTMLElement>(".os-window") ?? null
      : null;
    if (winEl) requestElementFullscreen(winEl);
    else requestAppFullscreen();
  };
  useEffect(() => {
    setFullscreenSupported(canUseFullscreen());
    const sync = () => {
      const active = isFullscreenActive();
      // Esc browser keluar fullscreen: jangan biarkan layar besar hilang;
      // masuk pause mode dan coba masuk fullscreen lagi.
      if (wasFullscreenRef.current && !active && !intentionalExitRef.current && !closing) {
        requestGameFullscreen();
        setPauseOpen(true);
      }
      wasFullscreenRef.current = active;
      setFullscreenOn(active);
    };
    wasFullscreenRef.current = isFullscreenActive();
    sync();
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);
  // Selagi layar besar (fullscreen) aktif, kunci tombol Esc supaya browser
  // tidak langsung keluar fullscreen, tapi Esc tetap bisa membuka pause.
  useEffect(() => {
    if (fullscreenOn) lockEscapeKey();
    else unlockKeyboard();
    return () => unlockKeyboard();
  }, [fullscreenOn]);
  useEffect(() => {
    if (!pauseOpen) {
      setSettingsOpen(false);
      setLoadOpen(false);
    } else {
      setSaveSlots(listSaves());
    }
  }, [pauseOpen]);
  // Segarkan daftar simpanan saat dialog konfirmasi cerita dibuka.
  useEffect(() => {
    if (storyConfirmOpen) {
      setSaveSlots(listSaves());
      setConfirmDeleteId(null);
    }
  }, [storyConfirmOpen]);
  // Menu bis di scene luar lagi terbuka: ESC dipakai buat menutup menu itu,
  // bukan buat membuka pause.
  const [busMenuOpen, setBusMenuOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  // Popup TV (hanya bisa dibuka setelah TV di kamar menyala)
  const [tvOpen, setTvOpen] = useState(false);
  const [computerOpen, setComputerOpen] = useState(false);
  // Popup kertas save: scene mengirim scene+spawnX saat kertas diambil.
  const [savePaper, setSavePaper] = useState<{ scene: string; spawnX?: number; paper?: number } | null>(null);
  // Nama simpanan tidak diketik pemain: game yang memberi nama otomatis
  // ("malam meteor", lalu "malam meteor 2", dst.).
  const [saveName, setSaveName] = useState(nextSaveName());
  const [saveSlots, setSaveSlots] = useState<SaveSlot[]>([]);
  const [savedNote, setSavedNote] = useState("");
  const [autoSaveVisible, setAutoSaveVisible] = useState(false);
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
  const [preview, setPreview] = useState<GalleryProject | null>(null);
  const [clock, setClock] = useState<{ time: string; date: string } | null>(
    null
  );
  // Mulai dari cache supaya semua projek langsung tampil saat Galeri Web dibuka.
  const [galleryItems, setGalleryItems] = useState<GalleryProject[]>(() => [
    ...getCachedUploadedProjects(),
    ...DEFAULT_GALLERY_ITEMS,
  ]);
  // Ambil data terbaru lebih awal saat overlay game dimuat.
  useEffect(() => {
    let cancelled = false;
    void loadUploadedProjects().then((shared) => {
      if (cancelled) return;
      setGalleryItems([...shared, ...DEFAULT_GALLERY_ITEMS]);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  // Baca ulang projek hasil upload dari database bersama tiap Galeri Web dibuka.
  // Upload di halaman /upload-galeri langsung terlihat pengunjung lain.
  useEffect(() => {
    if (openApp !== "gallery") return;
    let cancelled = false;
    void loadUploadedProjects().then((shared) => {
      if (cancelled) return;
      setGalleryItems([...shared, ...DEFAULT_GALLERY_ITEMS]);
    });
    return () => {
      cancelled = true;
    };
  }, [openApp]);
  const anyPopupOpen =
    aboutOpen ||
    computerOpen ||
    tvOpen ||
    pauseOpen ||
    !!savePaper ||
    storyQuestionOpen ||
    storyConfirmOpen ||
    showDisclaimer ||
    showMadeWith ||
    storyIntro;
  // Scene aktif terakhir yang dilaporkan scene Phaser. Pause/resume harus
  // menyentuh scene ini, bukan selalu FtrmanRoom: kalau pemain lagi di luar
  // rumah (House/Sawah), pause di FtrmanRoom tidak berpengaruh dan scene
  // aktif tetap jalan — atau sebaliknya resume keliru bisa menjalankan
  // scene yang salah. Ref tidak memicu render.
  const activeSceneRef = useRef<string>(SCENE_KEY);
  // Waktu popup TV/foto/komputer dibuka. Tap F di HP yang membuka popup
  // tidak boleh ikut menutup popup itu lewat klik backdrop: penutup
  // backdrop ditahan 600 ms sesudah popup dibuka.
  const popupOpenedAtRef = useRef(0);
  const openPopup = (kind: "about" | "tv" | "computer") => {
    activeSceneRef.current = (() => {
      const g = gameRef.current;
      if (!g) return SCENE_KEY;
      for (const k of SCENE_KEYS) {
        const sc = g.scene.getScene(k);
        if (sc && sc.sys.settings.status === PHASER_RUNNING) return k;
      }
      return activeSceneRef.current;
    })();
    popupOpenedAtRef.current = performance.now();
    if (kind === "about") setAboutOpen(true);
    else if (kind === "tv") setTvOpen(true);
    else {
      setOpenApp(null);
      setPreview(null);
      setStartOpen(false);
      setComputerOpen(true);
    }
  };

  // ===== Tombol sentuh HP (jalan / lari / interact / menu bis / pause) =====
  // Scene Phaser membaca touchInput tiap frame; React yang menulisnya
  // dari tombol di bawah. Tombol cuma tampil di HP landscape (CSS).
  useEffect(() => {
    // Popup/pause/intro terbuka: lepas semua tombol supaya tidak nyangkut.
    if (anyPopupOpen || showDisclaimer || showMadeWith || showControlsIntro) resetTouchInput();
  }, [anyPopupOpen, showDisclaimer, showMadeWith, showControlsIntro]);

  useEffect(() => {
    // Jaga-jaga: jari terlepas di luar tombol (pointerup di window).
    const releaseHeld = () => {
      touchInput.left = false;
      touchInput.right = false;
      touchInput.runLeft = false;
      touchInput.runRight = false;
      touchInput.interactHeld = false;
    };
    window.addEventListener("pointerup", releaseHeld);
    window.addEventListener("pointercancel", releaseHeld);
    return () => {
      window.removeEventListener("pointerup", releaseHeld);
      window.removeEventListener("pointercancel", releaseHeld);
      resetTouchInput();
    };
  }, []);

  // Pencet tombol jalan dua kali cepat (< 300 ms) = lari ke arah itu.
  // Pencet sekali = jalan biasa. Lari mati kalau tombol dilepas atau
  // tombol arah sebaliknya ditekan.
  const lastWalkPressRef = useRef<{ left: number; right: number }>({ left: 0, right: 0 });
  const pressWalkLeft = () => {
    const now = performance.now();
    const isDouble = now - lastWalkPressRef.current.left < 300;
    lastWalkPressRef.current.left = now;
    touchInput.left = true;
    if (isDouble) {
      touchInput.runLeft = true;
      touchInput.runRight = false;
    } else {
      touchInput.runLeft = false;
    }
    touchInput.runRight = false;
  };
  const pressWalkRight = () => {
    const now = performance.now();
    const isDouble = now - lastWalkPressRef.current.right < 300;
    lastWalkPressRef.current.right = now;
    touchInput.right = true;
    if (isDouble) {
      touchInput.runRight = true;
      touchInput.runLeft = false;
    } else {
      touchInput.runRight = false;
    }
    touchInput.runLeft = false;
  };
  const releaseWalkLeft = () => {
    touchInput.left = false;
    touchInput.runLeft = false;
  };
  const releaseWalkRight = () => {
    touchInput.right = false;
    touchInput.runRight = false;
  };

// Tutup popup TV: scene dikasih tahu supaya sub di bawah karakter muncul.
  const closeTv = useCallback(() => {
    setTvOpen(false);
    gameRef.current?.events.emit("ftrman:tv-closed");
  }, []);

  // Keluar dari game = otomatis minimize: game disembunyikan ke desktop, tapi
  // Phaser tetap hidup supaya posisi terakhir pemain tidak hilang saat game
  // dibuka lagi lewat Games > Mainkan.
  const close = useCallback(() => {
    setPauseOpen(false);
    setSettingsOpen(false);
    setLoadOpen(false);
    resetTouchInput();
    intentionalExitRef.current = true;
    exitAppFullscreen();
    window.setTimeout(() => {
      intentionalExitRef.current = false;
    }, 500);
    onMinimize?.();
  }, [onMinimize]);

  // Kembali ke menu utama: mulai lagi dari ruangan awal (kamar) dengan
  // cerita dari awal, seperti baru membuka game.
  const goToMainMenu = useCallback(() => {
    setPauseOpen(false);
    setSettingsOpen(false);
    setLoadOpen(false);
    setSavePaper(null);
    setStoryConfirmOpen(false);
    setStoryQuestionOpen(false);
    setAboutOpen(false);
    setTvOpen(false);
    setComputerOpen(false);
    setBusMenuOpen(false);
    resetTouchInput();
    setGameMode("player");
    applyProgress(freshProgress());
    resetPaperUsed();
    resetPaper2Used();
    const g = gameRef.current;
    if (!g) return;
    for (const k of SCENE_KEYS) {
      const sc = g.scene.getScene(k);
      if (sc && sc.sys.settings.status === PHASER_RUNNING) {
        activeSceneRef.current = k;
        break;
      }
    }
    const cur = activeSceneRef.current;
    const sc = g.scene.getScene(cur);
    g.scene.resume(cur);
    sc?.scene.start("FtrmanRoom");
    activeSceneRef.current = "FtrmanRoom";
  }, []);

  // Selagi disclaimer/intro/instruksi terbuka, tombol apa pun tidak boleh
  // masuk ke game. Input pertama saat instruksi tampil hanya menutupnya.
  useEffect(() => {
    if (storyQuestionOpen || storyConfirmOpen) return;
    if (!showControlsIntro && !showDisclaimer && !showMadeWith && !storyIntro) return;
    const blocking = showControlsIntro && !showDisclaimer && !showMadeWith && !storyIntro;

    const dismissIntro = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (blocking) setShowControlsIntro(false);
    };

    window.addEventListener("keydown", dismissIntro, true);
    return () => window.removeEventListener("keydown", dismissIntro, true);
  }, [showControlsIntro, showDisclaimer, showMadeWith, storyQuestionOpen, storyConfirmOpen, storyIntro]);

  // ESC menutup panel/jendela yang aktif terlebih dahulu, lalu pause game.
  // F juga buat mematikan komputer (scene lagi pause, jadi Phaser gak dengar).
  useEffect(() => {
    if (minimized) return;
    const onKey = (e: KeyboardEvent) => {
      // Disclaimer/konfirmasi/intro masih terbuka: jangan buka pause atau popup.
      if (showDisclaimer || showMadeWith || storyQuestionOpen || storyConfirmOpen || storyIntro) return;
      if (e.key === "Escape") {
        e.preventDefault();
        // Menu bis terbuka: Esc menutup menu bis lewat scene, lalu pause
        // dibuka di sini. Scene juga bisa kirim ftrman:open-pause; keduanya
        // hanya menyetel pauseOpen=true, jadi tidak dobel masalahnya.
        if (busMenuOpen) {
          gameRef.current?.events.emit("ftrman:close-bus-menu");
          setBusMenuOpen(false);
          setPauseOpen(true);
          return;
        }
        if (savePaper) {
          setSavePaper(null);
        } else if (aboutOpen) {
          setAboutOpen(false);
        } else if (tvOpen) {
          closeTv();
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
        !chromeOpen &&
        !isEditingText &&
        (e.key === "f" || e.key === "F")
      ) {
        setComputerOpen(false);
      }
      if (tvOpen && !isEditingText && (e.key === "f" || e.key === "F")) {
        closeTv();
      }
      if (
        aboutOpen &&
        !isEditingText &&
        (e.key === "f" || e.key === "F")
      ) {
        setAboutOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    aboutOpen,
    busMenuOpen,
    chromeOpen,
    computerOpen,
    explorerOpen,
    openApp,
    pauseOpen,
    minimized,
    startOpen,
    preview,
    tvOpen,
    savePaper,
    showDisclaimer,
    showMadeWith,
    storyConfirmOpen,
    storyIntro,
    closeTv,
  ]);

  // Menu pause: panah atas/bawah memilih tombol, Enter/Space menjalankan.
  useEffect(() => {
    if (!pauseOpen) return;
    const panel = pausePanelRef.current;
    if (!panel) return;
    const getButtons = () =>
      Array.from(panel.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));

    // Fokus ke tombol pertama supaya panah langsung jalan.
    const focusFirst = window.requestAnimationFrame(() => {
      const buttons = getButtons();
      if (buttons.length && !panel.contains(document.activeElement)) {
        buttons[0].focus({ preventScroll: true });
      }
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const buttons = getButtons();
      if (!buttons.length) return;
      e.preventDefault();
      e.stopPropagation();
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const step = e.key === "ArrowDown" ? 1 : -1;
      const next = current === -1 ? 0 : (current + step + buttons.length) % buttons.length;
      buttons[next].focus({ preventScroll: true });
    };

    window.addEventListener("keydown", onKey, true);
    return () => {
      window.cancelAnimationFrame(focusFirst);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [pauseOpen]);

  // Simpan keadaan sekarang: baru (nama dari kertas) atau timpa slot lama.
  // Kalau titik ini sudah tersimpan, timpa simpanan titik itu sendiri —
  // jangan buat "malam meteor 2", "malam meteor 3", dst. supaya kertas
  // tidak menumpuk simpanan yang sama.
  const slotAtPaperPoint = () =>
    saveSlots.find(
      (slot) =>
        savePaper &&
        slot.scene === savePaper.scene &&
        slot.spawnX === savePaper.spawnX
    );
  const saveToSlot = (existingId?: string) => {
    if (!savePaper || !isPlayerMode()) return;
    const progress = snapshotProgress();
    if (existingId) {
      overwriteSave(existingId, savePaper.scene, savePaper.spawnX, progress);
    } else if (savePaper.paper === 2) {
      upsertNamedSave(SECOND_SAVE_NAME, savePaper.scene, savePaper.spawnX, progress);
    } else {
      const samePoint = slotAtPaperPoint();
      if (samePoint) {
        overwriteSave(samePoint.id, savePaper.scene, savePaper.spawnX, progress);
      } else {
        createSave(saveName, savePaper.scene, savePaper.spawnX, progress);
      }
    }
    setSaveSlots(listSaves());
    setSavedNote(tt(lang, "game sudah di save.", "game already saved."));
    gameRef.current?.events.emit(savePaper.paper === 2 ? "ftrman:paper2-saved" : "ftrman:paper-saved");
    window.setTimeout(() => {
      setSavePaper(null);
      setSavedNote("");
    }, 450);
  };

  // Pemain menekan pintu kamar (game baru): minta konfirmasi dulu, lalu
  // langsung masuk cerita (disclaimer + intro sudah lewat saat game dibuka).
  const confirmStory = () => {
    setStoryConfirmOpen(false);
    if (isPlayerMode() && !hasStoryStarted()) {
      markStoryStarted();
    }
    gameRef.current?.events.emit("ftrman:story-start");
  };

  // Intro "made with" Freebuff (otomatis): tampil 3,5 detik. Disclaimer
  // sudah mulai muncul 0,6 detik sebelum made-with habis supaya nyambung
  // tanpa layar hitam kosong di antaranya (crossfade).
  useEffect(() => {
    if (!showMadeWith) return;
    const startDisclaimer = window.setTimeout(() => setShowDisclaimer(true), 2900);
    const endMadeWith = window.setTimeout(() => setShowMadeWith(false), 3500);
    return () => {
      window.clearTimeout(startDisclaimer);
      window.clearTimeout(endMadeWith);
    };
  }, [showMadeWith]);

  // Disclaimer selesai (otomatis): tampilkan instruksi kontrol.
  useEffect(() => {
    if (!showDisclaimer) return;
    const id = window.setTimeout(() => {
      setShowDisclaimer(false);
      window.setTimeout(() => {
        setShowControlsIntro(true);
      }, 140);
    }, 7000);
    return () => window.clearTimeout(id);
  }, [showDisclaimer]);

  // Opening + suara: ps2_start_up.mp3 diputar selama opening tampil.
  // Opening 5 detik; made-with sudah mulai muncul 0,8 detik sebelum opening
  // habis supaya tidak ada jeda layar hitam (crossfade).
  useEffect(() => {
    if (!storyIntro) return undefined;
    const audio = new Audio("/audio/ps2_start_up.mp3");
    let finished = false;
    let madeWithStarted = false;
    let fallback: number | null = null;
    let overlap: number | null = null;
    let clearIntro: number | null = null;
    const startMadeWith = () => {
      if (madeWithStarted) return;
      madeWithStarted = true;
      if (overlap !== null) window.clearTimeout(overlap);
      setShowMadeWith(true);
    };
    const finish = () => {
      if (finished) return;
      finished = true;
      if (fallback !== null) window.clearTimeout(fallback);
      startMadeWith();
      clearIntro = window.setTimeout(() => setStoryIntro(false), 600);
    };
    // Opening selalu 5 detik (audio ikut dipotong kalau lebih panjang).
    fallback = window.setTimeout(finish, 5000);
    overlap = window.setTimeout(startMadeWith, 4200);
    audio.addEventListener("ended", finish);
    audio.addEventListener("error", finish);
    audio.play().catch(() => {});
    return () => {
      finished = true;
      if (fallback !== null) window.clearTimeout(fallback);
      if (overlap !== null) window.clearTimeout(overlap);
      if (clearIntro !== null) window.clearTimeout(clearIntro);
      audio.removeEventListener("ended", finish);
      audio.removeEventListener("error", finish);
      audio.pause();
    };
  }, [storyIntro]);

  // Backsong: jangan putar lagu latar selama opening/made with/disclaimer tampil.
  useEffect(() => {
    setMusicBlocked(storyIntro || showMadeWith || showDisclaimer);
  }, [storyIntro, showMadeWith, showDisclaimer]);
  // Game di-minimize: lagu latar berhenti, lanjut lagi saat dibuka.
  useEffect(() => {
    setMusicPaused(minimized);
  }, [minimized]);

  // Muat simpanan lama dari menu pause: lompat ke scene simpanan, tanpa
  // disclaimer/intro karena ceritanya sudah pernah dimulai.
  const loadSaveSlot = (save: SaveSlot) => {
    setGameMode("player");
    applyProgress(save.progress);
    resetPaperUsed();
    resetPaper2Used();
    setPauseOpen(false);
    setLoadOpen(false);
    setSettingsOpen(false);
    setSavePaper(null);
    setStoryIntro(false);
    setShowMadeWith(false);
    setShowDisclaimer(false);
    setStoryConfirmOpen(false);
    setAboutOpen(false);
    setTvOpen(false);
    setComputerOpen(false);
    setBusMenuOpen(false);
    setSaveSlots(listSaves());
    const g = gameRef.current;
    if (!g) return;
    const cur = activeSceneRef.current;
    const sc = g.scene.getScene(cur);
    g.scene.resume(cur);
    sc?.scene.start(save.scene, { spawnX: save.spawnX });
    activeSceneRef.current = save.scene;
  };

  // Buka aplikasi desktop (pratinjau yang lagi kebuka ikut ditutup)
  const openApplication = (app: "gallery" | "skills") => {    setOpenApp(app);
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

  // Fokus ke kolom alamat Chrome: keyboard langsung bisa dipakai buat ngetik.
  useEffect(() => {
    if (chromeOpen) chromeAddressRef.current?.focus();
  }, [chromeOpen]);

  const submitChromeAddress = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = resolveChromeAddress(chromeAddress, lang);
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
      const game = createFtrmanRoomGame(hostRef.current, startSceneKey) as GameHandle;
      gameRef.current = game;
      // Scene minta popup dibuka saat player berinteraksi dengan objek.
      game.events.on("ftrman:bus-menu", (open: boolean) => setBusMenuOpen(open));
      // Scene luar minta pause dibuka (Esc di menu bis). Ini satu-satunya
      // jalur pause dari menu bis selain Esc overlay di bawah.
      game.events.on("ftrman:open-pause", () => setPauseOpen(true));
      game.events.on("ftrman:open-about", () => openPopup("about"));
      game.events.on("ftrman:open-tv", () => openPopup("tv"));
      game.events.on("ftrman:open-computer", () => openPopup("computer"));
      game.events.on("ftrman:confirm-story", () => {
        setStoryQuestionOpen(true);
        popupOpenedAtRef.current = performance.now();
      });
            game.events.on("ftrman:saves-changed", () => {
        setSaveSlots(listSaves());
      });
      game.events.on("ftrman:auto-saved", () => {
        setAutoSaveVisible(true);
        window.setTimeout(() => setAutoSaveVisible(false), 2500);
      });
      game.events.on(
        "ftrman:open-save-paper",
        (data: { scene: string; spawnX?: number; paper?: number }) => {
          if (!isPlayerMode()) return;
          setSavePaper(data);
          setSaveName(data.paper === 2 ? SECOND_SAVE_NAME : nextSaveName());
          setSaveSlots(listSaves());
          setSavedNote("");
          popupOpenedAtRef.current = performance.now();
        }
      );
    })();

    return () => {
      cancelled = true;
      stopMusic();
      gameRef.current?.destroy(true);
      gameRef.current = null;
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Popup kebuka -> pause scene AKTIF; nutup -> resume lagi.
  // Game di-minimize juga pause scene AKTIF (posisi terakhir tetap).
  // Pakai SceneManager.pause(key)/resume(key) (antrean Phaser), bukan
  // scene.pause() langsung: pause() langsung menyetel status PAUSED tapi
  // resume() kemudian bisa tidak jalan kalau statusnya sudah bukan
  // PAUSED (mis. scene diganti scene.start). Dengan membaca status dari
  // sys.settings kita hanya resume scene yang memang sedang PAUSED.
  useEffect(() => {
    const mgr = gameRef.current?.scene;
    if (!mgr) return;
    if (anyPopupOpen || minimized) {
      // Segarkan scene aktif: hanya scene berstatus RUNNING yang jalan.
      for (const k of SCENE_KEYS) {
        const sc = mgr.getScene(k);
        if (sc && sc.sys.settings.status === PHASER_RUNNING) {
          activeSceneRef.current = k;
          break;
        }
      }
      mgr.pause(activeSceneRef.current);
    } else {
      const k = activeSceneRef.current;
      const sc = mgr.getScene(k);
      if (sc && sc.sys.settings.status === PHASER_PAUSED) {
        mgr.resume(k);
      }
    }
  }, [anyPopupOpen, minimized]);

  // Urutan intro (opening -> made with -> disclaimer -> kontrol) dijaga
  // tetap tertutup layar hitam, jadi karakter game tidak kelihatan dulu.
  const introSequenceActive =
    storyIntro || showMadeWith || showDisclaimer || showControlsIntro;

  return (
    <div
      className={`game-overlay ${windowed ? "game-overlay-windowed" : ""} ${closing ? "game-overlay-closing" : ""} ${minimized ? "game-overlay-minimized" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="FTRMAN mini game"
    >
      {/* Host canvas Phaser (di-stretch penuh layar via CSS) */}
      <div ref={hostRef} className="game-overlay-host" />

      {/* Selubung hitam yang menutup game selama semua intro tampil. */}
      <div
        className={`game-intro-cover${introSequenceActive ? " is-active" : ""}`}
        aria-hidden="true"
      />

      {autoSaveVisible && (
        <div
          style={{
            position: "fixed",
            top: "16px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 50,
            padding: "8px 16px",
            background: "rgba(0,0,0,0.75)",
            color: "#fff",
            borderRadius: "8px",
            fontSize: "14px",
            pointerEvents: "none",
          }}
        >
          {tt(lang, "game auto save", "game auto save")}
        </div>
      )}

      {/* ===== Tombol pause HP: pojok kiri atas, khusus HP landscape ===== */}
      {!showControlsIntro && !anyPopupOpen && !busMenuOpen && (
        <button
          type="button"
          className="game-touch-btn game-touch-pause-corner"
          aria-label={tt(lang, "Jeda", "Pause")}
          onClick={() => setPauseOpen(true)}
        >
          ☰
        </button>
      )}

      {/* ===== Tombol F HP saat popup terbuka: tekan F untuk menutup ===== */}
      {!showControlsIntro && (aboutOpen || tvOpen || computerOpen || savePaper) && (
        <button
          type="button"
          className="game-touch-btn game-touch-f-close"
          aria-label={tt(lang, "Tutup dengan F", "Close with F")}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            e.preventDefault();
            // Popup dibuka scene; tap ini menutup popup yang sedang terbuka.
            if (aboutOpen) setAboutOpen(false);
            else if (tvOpen) closeTv();
            else if (savePaper) setSavePaper(null);
            else if (computerOpen) setComputerOpen(false);
          }}
        >
          F
        </button>
      )}

      {/* ===== Tombol sentuh HP: cuma tampil di HP landscape (CSS) ===== */}
      {!showControlsIntro && !anyPopupOpen && !busMenuOpen && (
          <div className="game-touch-controls" aria-label="Kontrol sentuh">
            <button
              type="button"
              className="game-touch-btn"
              aria-label={tt(lang, "Jalan ke kiri", "Move left")}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => { e.preventDefault(); pressWalkLeft(); }}
              onPointerUp={() => releaseWalkLeft()}
              onPointerCancel={() => releaseWalkLeft()}
              onPointerLeave={() => releaseWalkLeft()}
            >
              ◀
            </button>
            <button
              type="button"
              className="game-touch-btn"
              aria-label={tt(lang, "Jalan ke kanan", "Move right")}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => { e.preventDefault(); pressWalkRight(); }}
              onPointerUp={() => releaseWalkRight()}
              onPointerCancel={() => releaseWalkRight()}
              onPointerLeave={() => releaseWalkRight()}
            >
              ▶
            </button>
            <div className="game-touch-controls-right">
              <button
                type="button"
                className="game-touch-btn game-touch-btn-main"
                aria-label={tt(lang, "Interact", "Interact")}
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  e.preventDefault();
                  touchInput.interactPressed = true;
                  touchInput.interactHeld = true;
                }}
                onPointerUp={() => { touchInput.interactHeld = false; }}
                onPointerCancel={() => { touchInput.interactHeld = false; }}
                onPointerLeave={() => { touchInput.interactHeld = false; }}
              >
                F
              </button>
            </div>
          </div>
      )}

      {storyQuestionOpen && (
        <div
          className="game-mode-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={tt(lang, "Mode cerita", "Story mode")}
          onClick={() => {
            if (performance.now() - popupOpenedAtRef.current > 600)
              setStoryQuestionOpen(false);
          }}
        >
          <div className="game-mode-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="game-mode-close"
              onClick={() => setStoryQuestionOpen(false)}
              aria-label={tt(lang, "Tutup", "Close")}
            >
              ✕
            </button>
            <h2 className="game-mode-title">
              {tt(lang, "apakah anda yakin ingin ke mode cerita?", "are you sure you want to go to story mode?")}
            </h2>
            <div className="game-mode-actions">
              <button
                type="button"
                className="game-mode-btn game-mode-btn-primary"
                onClick={() => {
                  setStoryQuestionOpen(false);
                  setStoryConfirmOpen(true);
                  popupOpenedAtRef.current = performance.now();
                }}
              >
                <span className="game-mode-btn-name">
                  {tt(lang, "Ya", "Yes")}
                </span>
              </button>
              <button
                type="button"
                className="game-mode-btn"
                onClick={() => setStoryQuestionOpen(false)}
              >
                <span className="game-mode-btn-name">
                  {tt(lang, "Tidak", "No")}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {storyConfirmOpen && (
        <div
          className="game-mode-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={tt(lang, "Mode cerita", "Story mode")}
          onClick={() => setStoryConfirmOpen(false)}
        >
          <div className="game-mode-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="game-mode-close"
              onClick={() => setStoryConfirmOpen(false)}
              aria-label={tt(lang, "Tutup", "Close")}
            >
              ✕
            </button>
            <h2 className="game-mode-title">
              {tt(lang, "Simpanan kamu", "Your saves")}
            </h2>
            <div className="game-mode-actions">
              <button
                type="button"
                className="game-mode-btn game-mode-btn-primary"
                onClick={confirmStory}
              >
                <span className="game-mode-btn-name">
                  {tt(lang, "New Game", "New Game")}
                </span>
                <span className="game-mode-btn-note">
                  {tt(lang, "Mulai dari awal di kamar.", "Start over in the room.")}
                </span>
              </button>
              {saveSlots.length === 0 ? (
                <p className="game-mode-empty">
                  {tt(lang, "Belum ada simpanan. Mainkan sebagai Player dulu, lalu ambil kertas melayang di depan bis setelah ngobrol dengan Fathir buat menyimpan.", "No saves yet. Play as Player first, then take the floating paper in front of the bus after talking to Fathir to save.")}
                </p>
              ) : (
                saveSlots.map((save) => (
                  <div key={save.id} className="game-mode-save">
                    <div className="game-mode-save-info">
                      <span className="game-mode-save-name">{save.name}</span>
                      <span className="game-mode-save-meta">
                        {new Date(save.updatedAt).toLocaleString(lang === "en" ? "en-US" : "id-ID")}
                        {" · "}
                        {save.scene === "House"
                          ? tt(lang, "Depan rumah", "House front")
                          : save.scene}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="game-mode-save-play"
                      onClick={() => loadSaveSlot(save)}
                    >
                      {tt(lang, "Mainkan", "Play")}
                    </button>
                    <button
                      type="button"
                      className="game-mode-save-delete"
                      onClick={() => {
                        if (confirmDeleteId === save.id) {
                          deleteSave(save.id);
                          setSaveSlots(listSaves());
                          setConfirmDeleteId(null);
                        } else {
                          setConfirmDeleteId(save.id);
                        }
                      }}
                    >
                      {confirmDeleteId === save.id
                        ? tt(lang, "Yakin hapus?", "Sure?")
                        : tt(lang, "Hapus", "Delete")}
                    </button>
                  </div>
                ))
              )}
              <button
                type="button"
                className="game-mode-back"
                onClick={() => setStoryConfirmOpen(false)}
              >
                ← {tt(lang, "Kembali", "Back")}
              </button>
            </div>
          </div>
        </div>
      )}

      {storyIntro && (
        <div
          className="game-story-intro"
          style={{ "--story-intro-duration": `${storyIntroDuration}s` } as CSSProperties}
          role="dialog"
          aria-modal="true"
          aria-label="FTR mempersembahkan"
        >
          <img
            src="/images/ftr-mempersembahkan.png"
            alt="FTR mempersembahkan"
            draggable={false}
          />
        </div>
      )}

      {showMadeWith && (
        <div
          className="game-made-with"
          role="dialog"
          aria-modal="true"
          aria-label={tt(lang, "Dibuat dengan Freebuff", "Made with Freebuff")}
        >
          <p className="game-made-with-label">MADE WITH</p>
          <img
            src="/images/freebuff-logo.png"
            alt="Freebuff"
            draggable={false}
          />
        </div>
      )}

      {showDisclaimer && (
        <div
          className="game-controls-intro game-disclaimer"
          role="dialog"
          aria-modal="true"
          aria-label={tt(lang, "Pemberitahuan game fiksi", "Fiction game notice")}
        >
          <div className="game-disclaimer-card">
            <p className="game-disclaimer-warning">
              {tt(
                lang,
                "PERINGATAN: GAME INI FIKSI",
                "WARNING: THIS GAME IS FICTION"
              )}
            </p>
            <p className="game-disclaimer-text">
              {tt(
                lang,
                "Semua cerita, tokoh, tempat, dan kejadian di game ini hanya fiksi. Ceritanya aku buat untuk hiburan, bukan kejadian nyata, dan tidak berhubungan dengan orang atau tempat yang sebenarnya. Kalau ada nama atau tempat yang mirip, itu hanya kebetulan. Portofolio dan data diri di dalam game ini tetap asli.",
                "All stories, characters, places, and events in this game are fiction. I made the story for entertainment, it is not real, and it does not relate to real people or places. If a name or place looks similar, that is only a coincidence. The portfolio and personal data inside this game are real."
              )}
            </p>
          </div>
        </div>
      )}

      {showControlsIntro && !showDisclaimer && (
        <div
          className="game-controls-intro"
          onPointerDown={() => setShowControlsIntro(false)}
          role="status"
          aria-label="WASD = move, SHIFT = run, F = interact. Press any key to continue."
        >
          <div className="game-controls-card">
            <div className="game-controls-row game-kb-row">
              <span className="game-controls-wasd" aria-label="WASD">
                <kbd className="game-keycap">W</kbd>
                <kbd className="game-keycap">A</kbd>
                <kbd className="game-keycap">S</kbd>
                <kbd className="game-keycap">D</kbd>
              </span>
              <span className="game-controls-label">= MOVE</span>
            </div>
            <div className="game-controls-row game-kb-row">
              <kbd className="game-keycap game-keycap-wide">SHIFT</kbd>
              <span className="game-controls-label">= RUN</span>
            </div>
            <div className="game-controls-row game-kb-row">
              <kbd className="game-keycap">F</kbd>
              <span className="game-controls-label">= INTERACT</span>
            </div>
            <div className="game-controls-row game-touch-row">
              <span className="game-controls-touchbtns" aria-hidden="true">
                <span className="game-controls-touchbtn">◀</span>
                <span className="game-controls-touchbtn">▶</span>
              </span>
              <span className="game-controls-label">= MOVE</span>
            </div>
            <div className="game-controls-row game-touch-row">
              <span className="game-controls-touchbtns" aria-hidden="true">
                <span className="game-controls-touchbtn">◀◀</span>
                <span className="game-controls-touchbtn">▶▶</span>
              </span>
              <span className="game-controls-label">= RUN (2x TAP)</span>
            </div>
            <div className="game-controls-row game-touch-row">
              <kbd className="game-keycap">F</kbd>
              <span className="game-controls-label">= INTERACT</span>
            </div>
            <span className="game-controls-continue game-kb-row">PRESS ANY KEY TO CONTINUE</span>
            <span className="game-controls-continue game-touch-row">TAP TO CONTINUE</span>
          </div>
        </div>
      )}

      {/* ===== Popup profil about (tekan E deket bingkai foto) ===== */}
      {aboutOpen && (
        <div
          className="game-popup"
          role="dialog"
          aria-modal="true"
          aria-label={tt(lang, "Profil Fathir Akbar", "Fathir Akbar's profile")}
          onClick={() => {
            // Tap yang membuka popup (tombol F HP) tidak boleh langsung
            // menutup popup ini lewat backdrop.
            if (performance.now() - popupOpenedAtRef.current > 600)
              setAboutOpen(false);
          }} // klik backdrop = tutup (sesudah jeda buka)
        >
          <div
            className="game-popup-card"
            onClick={(e) => e.stopPropagation()} // klik dlm kartu gak nutup
          >
            <button
              type="button"
              className="game-popup-close"
              onClick={() => setAboutOpen(false)}
              aria-label={tt(lang, "Tutup profil", "Close profile")}
            >
              ✕
            </button>
            <div className="game-popup-photo">
              <Image
                src="/images/ftrmanstyle.png"
                alt="Fathir Akbar"
                width={96}
                height={120}
                className="h-full w-full object-contain"
              />
            </div>
            <h3 className="game-popup-name">Fathir Akbar</h3>
            <p className="game-popup-role">{tt(lang, "PELAJAR · WEB DEV · DESAIN", "STUDENT · WEB DEV · DESIGN")}</p>
            <p className="game-popup-bio">
              {tt(lang, "Hallo! Aku Fathir Akbar, seorang pelajar yang suka belajar dunia IT, terutama website, pemrograman, dan desain. Aku juga senang membantu orang lain dengan skill yang aku punya.", "Hello! I'm Fathir Akbar, a student who loves learning about IT, especially websites, programming, and design. I also enjoy helping others with the skills I have.")}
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
            <p className="game-popup-key">{tt(lang, "[F] tutup · klik luar juga bisa", "[F] close · click outside also works")}</p>
          </div>
        </div>
      )}

      {/* ===== Kertas save: kertas melayang terbuka jadi mode simpan ===== */}
      {savePaper && (
        <div
          className="game-popup"
          role="dialog"
          aria-modal="true"
          aria-label={tt(lang, "Save Game", "Save Game")}
          onClick={() => {
            if (performance.now() - popupOpenedAtRef.current > 600)
              setSavePaper(null);
          }}
        >
          <div className="game-save-paper" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="game-save-paper-close"
              onClick={() => setSavePaper(null)}
              aria-label={tt(lang, "Tutup kertas", "Close paper")}
            >
              ✕
            </button>
            <p className="game-save-paper-title">
              {tt(lang, "SAVE GAME", "SAVE GAME")}
            </p>
            <p className="game-save-paper-note">
              {savePaper.paper === 2
                ? getSaveByName(SECOND_SAVE_NAME)
                  ? tt(lang, "game sudah di save.", "game already saved.")
                  : tt(lang, "Simpan sekarang. Lain kali kamu bisa lanjut dari sini, tidak dari awal lagi.", "Save now. Next time you can continue from here, not from the start again.")
                : slotAtPaperPoint()
                  ? tt(lang, "game sudah di save.", "game already saved.")
                  : tt(lang, "Simpan sekarang. Lain kali kamu bisa lanjut dari sini, tidak dari awal lagi.", "Save now. Next time you can continue from here, not from the start again.")}
            </p>
            <div className="game-save-paper-form">
              <p className="game-save-paper-label">
                {tt(lang, "Nama simpanan", "Save name")}
              </p>
              <p className="game-save-paper-name">{saveName}</p>
              <button
                type="button"
                className="game-save-paper-submit"
                onClick={() => saveToSlot()}
              >
                {tt(lang, "Simpan", "Save")}
              </button>
            </div>
            {savedNote && (
              <p className="game-save-paper-saved" role="status">
                {savedNote}
              </p>
            )}
            {saveSlots.length > 0 && (
              <div className="game-save-paper-old">
                <p className="game-save-paper-old-title">
                  {tt(lang, "Timpa simpanan lama:", "Overwrite an old save:")}
                </p>
                <ul>
                  {saveSlots.map((slot) => (
                    <li key={slot.id}>
                      <span className="game-save-paper-old-name">
                        {slot.name}
                        <small>
                          {new Date(slot.updatedAt).toLocaleString(lang === "en" ? "en-US" : "id-ID")}
                        </small>
                      </span>
                      <button
                        type="button"
                        onClick={() => saveToSlot(slot.id)}
                      >
                        {tt(lang, "Timpa", "Overwrite")}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="game-save-paper-hint">
              {tt(lang, "[F] / ESC tutup · klik luar juga bisa", "[F] / ESC close · click outside also works")}
            </p>
          </div>
        </div>
      )}

      {/* ===== TV tembok: fokus ke layar berita (aktif setelah balik dari luar) ===== */}
      {tvOpen && (
        <div
          className="game-popup"
          role="dialog"
          aria-modal="true"
          aria-label={tt(lang, "TV ruangan", "Room TV")}
          onClick={() => {
            if (performance.now() - popupOpenedAtRef.current > 600) closeTv();
          }} // klik luar TV = matikan (sesudah jeda buka)
        >
          <div className="game-tv-set" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="game-popup-close game-tv-close"
              onClick={closeTv}
              aria-label={tt(lang, "Tutup TV", "Close TV")}
            >
              <span className="game-close-icon" aria-hidden="true">✕</span>
              <span className="game-close-label">{tt(lang, "Tutup TV", "Close TV")}</span>
            </button>
            <Image
              src={tt(
                lang,
                "/images/berita-meteor.png",
                "/images/berita-meteor-inggris.png"
              )}
              alt={tt(lang, "Siaran berita hujan meteor", "Meteor shower news broadcast")}
              width={1672}
              height={941}
              className="h-full w-full object-contain"
              priority
            />
            <p className="game-popup-key game-tv-key">{tt(lang, "[F] matikan TV", "[F] turn off TV")}</p>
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
          onClick={() => {
            if (performance.now() - popupOpenedAtRef.current > 600)
              setComputerOpen(false);
          }} // klik luar monitor = matikan (sesudah jeda buka)
        >
          <button
            type="button"
            className="game-close-labeled"
            onClick={(e) => {
              e.stopPropagation();
              setComputerOpen(false);
            }}
            aria-label={tt(lang, "Tutup Komputer", "Close Computer")}
          >
            {tt(lang, "Tutup Komputer", "Close Computer")}
          </button>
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
                        aria-label={tt(lang, "Tutup jendela", "Close window")}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="win-app-body">
                    <p className="win-app-head">Galeri Web</p>
                    <p className="win-app-sub">
                      {tt(lang, "Klik gambarnya buat lihat pratinjau, lalu tekan Buka web.", "Click an image to preview it, then press Open web.")}
                    </p>
                    <ul className="win-gallery">
                      {galleryItems.map((item) => (
                        <li key={item.id ? `upload-${item.id}` : `${item.name}-${item.image}`}>
                          <button
                            type="button"
                            className="win-gallery-card"
                            onClick={() => setPreview(item)}
                          >
                            <span className="win-gallery-shot">
                              {item.image.startsWith("data:image/") ? (
                                // eslint-disable-next-line @next/next/no-img-element -- data URL upload tidak boleh lewat optimizer Next (gambar besar bisa gagal tampil)
                                <img
                                  src={item.image}
                                  alt={`${tt(lang, "Cuplikan web", "Web screenshot")} ${item.name}`}
                                  width={1918}
                                  height={948}
                                  className="win-gallery-img"
                                />
                              ) : (
                                <Image
                                  src={item.image}
                                  alt={`${tt(lang, "Cuplikan web", "Web screenshot")} ${item.name}`}
                                  width={1918}
                                  height={948}
                                  sizes="(max-width: 720px) 70vw, 180px"
                                  className="win-gallery-img"
                                />
                              )}
                            </span>
                            <span className="win-gallery-meta">
                              <span className="win-gallery-name">{item.name}</span>
                              <span className="win-gallery-tag">{lang === "en" && item.tagEn ? item.tagEn : item.tag}</span>
                              {item.tools && item.tools.length > 0 ? (
                                <span className="win-gallery-tag">🛠 {item.tools.join(" · ")}</span>
                              ) : null}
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
                        aria-label={tt(lang, "Tutup jendela", "Close window")}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="win-app-body">
                    <p className="win-app-head">Skills</p>
                    <p className="win-app-sub">
                      {tt(lang, "Teknologi yang aku pakai buat bikin web.", "Technologies I use to build websites.")}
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
                        aria-label={tt(lang, "Tutup folder", "Close folder")}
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
                      {chromeUrl ? new URL(chromeUrl).hostname : tt(lang, "Tab Baru", "New Tab")} — Google Chrome
                    </span>
                    <div className="win-titlebar-controls">
                      <button
                        type="button"
                        onClick={() => setChromeOpen(false)}
                        aria-label={tt(lang, "Tutup Chrome", "Close Chrome")}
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
                      aria-label={tt(lang, "Kembali", "Back")}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      className="win-chrome-control"
                      onClick={() => moveChromeHistory(1)}
                      disabled={chromeHistoryIndex >= chromeHistory.length - 1}
                      aria-label={tt(lang, "Maju", "Forward")}
                    >
                      →
                    </button>
                    <button
                      type="button"
                      className="win-chrome-control"
                      onClick={() => setChromeReloadToken((token) => token + 1)}
                      aria-label={tt(lang, "Muat ulang", "Reload")}
                    >
                      ↻
                    </button>
                    <form
                      className="win-chrome-address"
                      onSubmit={submitChromeAddress}
                    >
                      <IconSearch />
                      <input
                        ref={chromeAddressRef}
                        type="text"
                        value={chromeAddress}
                        onChange={(event) => setChromeAddress(event.target.value)}
                        placeholder={tt(lang, "Telusuri Google atau ketik URL", "Search Google or type a URL")}
                        aria-label={tt(lang, "Telusuri Google atau ketik URL", "Search Google or type a URL")}
                      />
                      <button type="submit" aria-label={tt(lang, "Buka alamat", "Open address")}>
                        ↵
                      </button>
                    </form>
                    {chromeUrl && (
                      <a
                        className="win-chrome-external"
                        href={chromeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={tt(lang, "Buka halaman di tab baru", "Open page in a new tab")}
                        title={tt(lang, "Buka halaman di tab baru", "Open page in a new tab")}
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
                        title={`${tt(lang, "Halaman", "Page")} ${chromeUrl}`}
                        sandbox="allow-forms allow-scripts allow-popups allow-popups-to-escape-sandbox"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="win-chrome-home">
                        <span className="win-chrome-home-logo">
                          <IconChrome />
                        </span>
                        <h2>Google Chrome</h2>
                        <p>{tt(lang, "Telusuri web atau masukkan alamat di kolom atas.", "Search the web or enter an address above.")}</p>
                        <small>
                          {tt(lang, "Beberapa situs membatasi tampilan di dalam browser. Gunakan tombol buka tab baru jika halaman tidak muncul.", "Some sites limit display inside this browser. Use the open-in-new-tab button if the page does not appear.")}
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
                      {preview.name} — {lang === "en" && preview.tagEn ? preview.tagEn : preview.tag}
                    </span>
                    <div className="win-titlebar-controls">
                      <button
                        type="button"
                        onClick={() => setPreview(null)}
                        aria-label={tt(lang, "Tutup pratinjau", "Close preview")}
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
                      href={preview.link || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-disabled={!preview.link}
                      onClick={(e) => {
                        if (!preview.link) e.preventDefault();
                      }}
                    >
                      {tt(lang, "Buka web", "Open web")}
                      <IconExternal />
                    </a>
                  </div>

                  <div className="win-preview-body">
                    {preview.image.startsWith("data:image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element -- data URL upload tidak boleh lewat optimizer Next (gambar besar bisa gagal tampil)
                      <img
                        src={preview.image}
                        alt={`${tt(lang, "Pratinjau web", "Web preview")} ${preview.name}`}
                        width={1918}
                        height={948}
                        className="win-preview-img"
                      />
                    ) : (
                      <Image
                        src={preview.image}
                        alt={`${tt(lang, "Pratinjau web", "Web preview")} ${preview.name}`}
                        width={1918}
                        height={948}
                        sizes="(max-width: 720px) 92vw, 820px"
                        className="win-preview-img"
                      />
                    )}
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
                  <p className="win-start-note">                      {tt(lang, "2 aplikasi terpasang", "2 apps installed")}</p>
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
                    title={tt(lang, "Buka Folder", "Open Folder")}
                    aria-label={tt(lang, "Buka Folder", "Open Folder")}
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
                    aria-label={tt(lang, "Buka aplikasi Skills", "Open Skills app")}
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
                    aria-label={tt(lang, "Buka aplikasi Galeri Web", "Open Galeri Web app")}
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
                    aria-label={tt(lang, "Buka Google Chrome", "Open Google Chrome")}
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
              {tt(lang, "[F] / ESC matikan komputer · klik di luar monitor juga bisa", "[F] / ESC turn off computer · click outside the monitor also works")}
            </p>
          </div>
        </div>
            )}

      {pauseOpen && (
        <div
          className="game-pause-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={tt(lang, "Menu pause", "Pause menu")}
        >
          <section className="game-pause-panel" ref={pausePanelRef}>
            <p className="game-pause-eyebrow">FTRMAN ROOM · 01</p>
            <h2 className="game-pause-title">PAUSE</h2>
            <p className="game-pause-copy">{tt(lang, "Permainan sedang dijeda.", "The game is paused.")}</p>
            <div className="game-pause-actions">
              <button
                type="button"
                className="game-pause-button game-pause-button-primary"
                onClick={() => setPauseOpen(false)}
              >
                {tt(lang, "Lanjut", "Resume")}
              </button>
              <button
                type="button"
                className="game-pause-button"
                aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen((v) => !v)}
              >
                {tt(lang, "Setting", "Settings")}
              </button>
              {settingsOpen && (
                <div
                  className="game-pause-settings"
                  role="group"
                  aria-label={tt(lang, "Bahasa", "Language")}
                >
                  <p className="game-pause-settings-label">
                    {tt(lang, "Bahasa", "Language")}
                  </p>
                  <button
                    type="button"
                    className={`game-pause-button game-pause-button-lang${lang === "id" ? " is-active" : ""}`}
                    aria-pressed={lang === "id"}
                    onClick={() => setLang("id")}
                  >
                    Bahasa Indonesia
                  </button>
                  <button
                    type="button"
                    className={`game-pause-button game-pause-button-lang${lang === "en" ? " is-active" : ""}`}
                    aria-pressed={lang === "en"}
                    onClick={() => setLang("en")}
                  >
                    English
                  </button>
                </div>
              )}
              <button
                type="button"
                className="game-pause-button"
                aria-expanded={loadOpen}
                onClick={() => {
                  setSaveSlots(listSaves());
                  setLoadOpen((v) => !v);
                }}
              >
                {tt(lang, "Muat Simpanan", "Load Save")}
              </button>
              {loadOpen && (
                <div
                  className="game-pause-settings"
                  role="group"
                  aria-label={tt(lang, "Simpanan", "Saves")}
                >
                  {saveSlots.length === 0 ? (
                    <p className="game-pause-settings-label">
                      {tt(lang, "Belum ada simpanan.", "No saves yet.")}
                    </p>
                  ) : (
                    saveSlots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        className="game-pause-button game-pause-button-lang"
                        onClick={() => loadSaveSlot(slot)}
                      >
                        {slot.name} · {slot.scene}
                      </button>
                    ))
                  )}
                </div>
              )}
              {fullscreenSupported && (
                <button
                  type="button"
                  className="game-pause-button"
                  onClick={() => {
                    if (fullscreenOn) {
                      intentionalExitRef.current = true;
                      exitAppFullscreen();
                      window.setTimeout(() => {
                        intentionalExitRef.current = false;
                      }, 500);
                    } else requestGameFullscreen();
                  }}
                >
                  {fullscreenOn
                    ? tt(lang, "Keluar Full Screen", "Exit Full Screen")
                    : tt(lang, "Full Screen", "Full Screen")}
                </button>
              )}
              <button
                type="button"
                className="game-pause-button"
                onClick={goToMainMenu}
              >
                {tt(lang, "Menu Utama", "Main Menu")}
              </button>
              <button
                type="button"
                className="game-pause-button"
                onClick={close}
              >
                {tt(lang, "Keluar", "Exit")}
              </button>
            </div>
            <p className="game-pause-hint">
              {tt(lang, "PANAH UNTUK MEMILIH · ENTER UNTUK JALAN · ESC UNTUK MELANJUTKAN", "ARROWS TO CHOOSE · ENTER TO SELECT · ESC TO RESUME")}
            </p>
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
