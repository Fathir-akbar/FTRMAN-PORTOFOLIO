// Efek ketik untuk kotak dialog: teks muncul satu per satu biar terlihat
// seperti karakternya sedang bicara. Pemain bisa menekan/klik untuk langsung
// menampilkan seluruh teks (finish()).
import Phaser from "phaser";

export type Typewriter = {
  /** true kalau seluruh teks sudah tampil. */
  readonly done: boolean;
  /** Tampilkan seluruh teks sekarang. true = tadinya masih mengetik. */
  finish(): boolean;
  /** Hentikan timer tanpa mengubah teks (dipakai sebelum dialog dihancurkan). */
  stop(): void;
};

export function typeText(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Text,
  full: string,
  options?: { speed?: number; onDone?: () => void }
): Typewriter {
  const speed = options?.speed ?? 22;
  const chars = Array.from(full);
  let shown = 0;
  let finished = false;

  target.setText("");

  const complete = () => {
    if (finished) return;
    finished = true;
    timer.remove();
    target.setText(full);
    options?.onDone?.();
  };

  const reveal = () => {
    shown = Math.min(chars.length, shown + 1);
    target.setText(chars.slice(0, shown).join(""));
    if (shown >= chars.length) complete();
  };

  const timer = scene.time.addEvent({
    delay: speed,
    loop: true,
    callback: reveal,
  });

  if (chars.length === 0) complete();
  else reveal();

  return {
    get done() {
      return finished;
    },
    finish() {
      if (finished) return false;
      complete();
      return true;
    },
    stop() {
      if (finished) return;
      finished = true;
      timer.remove();
    },
  };
}
