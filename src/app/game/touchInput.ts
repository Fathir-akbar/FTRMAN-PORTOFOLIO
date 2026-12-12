// State tombol sentuh HP, dipakai bareng antara React (tombol di
// GameOverlay) dan scene Phaser (kamar + luar).
//
// React yang menulis state ini setiap tombol ditekan/dilepas. Scene
// Phaser yang membaca tiap frame di update(). Interact ditandai
// sebagai "baru ditekan" (just pressed) supaya scene bisa pakai
// setara dengan Phaser.Input.Keyboard.JustDown(keyF) — React yang
// mengonsumsi flag itu tiap kali scene sudah membacanya.
//
// Lari di HP: bukan tombol terpisah lagi. Pencet tombol jalan
// (◀ / ▶) dua kali cepat (< 300 ms) menyalakan lari untuk arah itu.
// Lari mati sendiri kalau tombol jalan arah itu dilepas, atau kalau
// tombol jalan arah sebaliknya ditekan. runLeft/runRight yang
// membedakan, supaya lari ke kiri tidak ikut lari ke kanan.

export type TouchInput = {
  left: boolean;
  right: boolean;
  /** Lari ke kiri aktif (pencet ◀ dua kali cepat, masih ditahan). */
  runLeft: boolean;
  /** Lari ke kanan aktif (pencet ▶ dua kali cepat, masih ditahan). */
  runRight: boolean;
  up: boolean;
  down: boolean;
  /** True hanya pada frame setelah tombol interact baru ditekan. */
  interactPressed: boolean;
  /** True selama tombol interact masih ditahan. */
  interactHeld: boolean;
  /** True hanya pada frame setelah tombol naik baru ditekan (menu bis). */
  upPressed: boolean;
  /** True hanya pada frame setelah tombol turun baru ditekan (menu bis). */
  downPressed: boolean;
  /** True hanya pada frame setelah user menyentuh satu pilihan bis. */
  busOptionPressed: boolean;
  /** Nomor pilihan bis yang disentuh (dipakai bila busOptionPressed true). */
  busOptionIndex: number;
  /** True hanya pada frame setelah user menyentuh di luar pilihan bis. */
  busOutsidePressed: boolean;
};

export const touchInput: TouchInput = {
  left: false,
  right: false,
  runLeft: false,
  runRight: false,
  up: false,
  down: false,
  interactPressed: false,
  interactHeld: false,
  upPressed: false,
  downPressed: false,
  busOptionPressed: false,
  busOptionIndex: 0,
  busOutsidePressed: false,
};

// Panggil tiap tombol dilepas / game ditutup supaya tidak nyangkut
// "ditekan" selamanya (misal jari geser keluar tombol).
export function resetTouchInput(): void {
  touchInput.left = false;
  touchInput.right = false;
  touchInput.runLeft = false;
  touchInput.runRight = false;
  touchInput.up = false;
  touchInput.down = false;
  touchInput.interactPressed = false;
  touchInput.interactHeld = false;
  touchInput.upPressed = false;
  touchInput.downPressed = false;
  touchInput.busOptionPressed = false;
  touchInput.busOptionIndex = 0;
  touchInput.busOutsidePressed = false;
}
