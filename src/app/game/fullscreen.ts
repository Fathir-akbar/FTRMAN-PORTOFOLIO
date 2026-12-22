// Bantuan Fullscreen API untuk mode game. Browser HP (mis. iOS Safari) yang
// tidak mendukung fullscreen untuk elemen halaman akan mengembalikan false,
// jadi tombol fullscreen tidak ditampilkan di sana.

type FullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

export function canUseFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  const d = document as FullscreenDocument;
  const enabled = d.fullscreenEnabled ?? d.webkitFullscreenEnabled;
  if (enabled === false) return false;
  const el = document.documentElement as FullscreenElement;
  return (
    typeof el.requestFullscreen === "function" ||
    typeof el.webkitRequestFullscreen === "function"
  );
}

export function isFullscreenActive(): boolean {
  if (typeof document === "undefined") return false;
  const d = document as FullscreenDocument;
  return !!(d.fullscreenElement || d.webkitFullscreenElement);
}

export function isElementFullscreen(el: HTMLElement | null): boolean {
  if (typeof document === "undefined" || !el) return false;
  const d = document as FullscreenDocument;
  return d.fullscreenElement === el || d.webkitFullscreenElement === el;
}

export function requestElementFullscreen(target: HTMLElement | null): void {
  if (typeof document === "undefined" || !target) return;
  if (!canUseFullscreen()) return;
  if (isFullscreenActive()) return;
  const el = target as FullscreenElement;
  try {
    if (typeof el.requestFullscreen === "function") {
      void el.requestFullscreen().catch(() => {});
    } else if (typeof el.webkitRequestFullscreen === "function") {
      void Promise.resolve(el.webkitRequestFullscreen()).catch(() => {});
    }
  } catch {
    // Browser menolak fullscreen (bukan aksi user / kebijakan izin).
  }
}

export function requestAppFullscreen(): void {
  if (typeof document === "undefined") return;
  requestElementFullscreen(document.documentElement);
}

type KeyboardLockNavigator = Navigator & {
  keyboard?: {
    lock?: (keyCodes?: string[]) => Promise<void>;
    unlock?: () => void;
  };
};

export function lockEscapeKey(): void {
  if (typeof navigator === "undefined") return;
  const kb = (navigator as KeyboardLockNavigator).keyboard;
  if (kb && typeof kb.lock === "function") {
    void kb.lock(["Escape"]).catch(() => {});
  }
}

export function unlockKeyboard(): void {
  if (typeof navigator === "undefined") return;
  const kb = (navigator as KeyboardLockNavigator).keyboard;
  if (kb && typeof kb.unlock === "function") {
    try {
      kb.unlock();
    } catch {
      // Abaikan: keyboard mungkin tidak terkunci.
    }
  }
}

export function exitAppFullscreen(): void {
  if (typeof document === "undefined" || !isFullscreenActive()) return;
  const d = document as FullscreenDocument;
  try {
    if (typeof d.exitFullscreen === "function") {
      void d.exitFullscreen().catch(() => {});
    } else if (typeof d.webkitExitFullscreen === "function") {
      void Promise.resolve(d.webkitExitFullscreen()).catch(() => {});
    }
  } catch {
    // Abaikan: fullscreen mungkin sudah keluar duluan.
  }
}
