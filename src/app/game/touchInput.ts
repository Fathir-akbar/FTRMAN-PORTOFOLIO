// State tombol sentuh HP, dipakai bareng antara React (tombol di
// GameOverlay) dan scene Phaser (kamar + luar).
//
// React yang menulis state ini setiap tombol ditekan/dilepas. Scene
// Phaser yang membaca tiap frame di update(). Interact ditandai
// sebagai "baru ditekan" (just pressed) supaya scene bisa pakai
// setara dengan Phaser.Input.Keyboard.JustDown(keyE) — React yang
// mengonsumsi flag itu tiap kali scene sudah membacanya.

export type TouchInput = {
  left: boolean;
  right: boolean;
  run: boolean;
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
  run: false,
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
  touchInput.run = false;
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
