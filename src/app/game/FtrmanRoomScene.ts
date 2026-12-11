// Scene kamar FTRMAN — side-scroller bergaya pixel art "cozy bedroom":
// tembok hijau-teal berpanel, jendela senja di kiri, poster di tembok,
// rak dinding, meja dengan monitor + PC tower, kasur dengan kucing, pintu
// tertutup, dan karpet. Kamar lebih lebar dari viewport sehingga
// kamera mengikuti karakter saat jalan/lari.
//
// Interaksi (dekati + tekan E):
//  - Meja komputer -> layar komputer besar (desktop FTR-OS)
//  - Bingkai foto  -> popup profil About
// Pintu keluar rumah hanya dekorasi dummy; menu pause dipakai untuk keluar.
//
// Ruangan digambar prosedural (pixel art) & di-upscale NEAREST; karakter
// memakai dua spritesheet walk cycle 6 frame (kanan & kiri) di
// public/images/ftrman-walk-right.png dan ftrman-walk-left.png.

import Phaser from "phaser";

// Viewport game 480x270 (16:9) di-FIT ke layar; kamera zoom 2x biar pixel
// tajam dan kamar terasa luas.
const ZOOM = 2;
const GAME_W = 480;
const GAME_H = 270;

// Ukuran dunia (kamar). Lebih lebar dari viewport -> kamera ikut jalan.
const ROOM_W = 540;
const ROOM_H = 178;

// Garis lantai: tembok dari atas sampai sini, sisanya lantai kayu.
// Tembok setinggi 132 vs karakter 76 -> proporsi kamar terasa pas.
const FLOOR_Y = 132;
// Frame karakter punya baris transparan di bawah sepatu, jadi origin
// diturunkan biar telapak kaki beneran nempel papan lantai.
const PLAYER_Y = FLOOR_Y + 6;
const SHADOW_Y = PLAYER_Y - 6;

// Spritesheet karakter (6 frame walk cycle): helm putih, jaket oranye,
// dasi merah, celana putih. Kanvas 46x80, kaki di y=79.
// Animasi kanan & kiri terpisah supaya arah hadap tidak di-flip di tengah
// siklus (nanti sheet kiri bisa diganti art khusus kiri).
const PLAYER_FRAME_W = 46;
const PLAYER_FRAME_H = 80;
const PLAYER_FRAME_COUNT = 6;
const PLAYER_KEY_RIGHT = "ftrman-walk-right";
const PLAYER_KEY_LEFT = "ftrman-walk-left";

// Posisi objek (koordinat dunia) — ngikutin komposisi referensi:
// jendela + kasur di kiri, foto di atas kasur, meja di tengah, pintu di kanan.
const WINDOW_X = 18;
const WINDOW_Y = 22;
const BED_X = 106;
const CAT_POSTER_X = 116;
const CAT_POSTER_Y = 56;
// Bingkai foto dipindah ke kiri komputer (di samping rak dinding).
const FRAME_X = 222;
const FRAME_Y = 56;
const SAMURAI_POSTER_X = 154;
const SAMURAI_POSTER_Y = 74;
const MEME_POSTER_X = SAMURAI_POSTER_X;
const MEME_POSTER_Y = 42;
const SHELF_X = 246;
const SHELF_Y = 54;
const DESK_X = 300;
const RUG_X = 300;
const DOOR_X = 492;

// Palet warna ruangan (diambil dari referensi: teal + kayu hangat).
const WALL = 0x4d7c74;
const WALL_LIGHT = 0x588b82;
const WALL_DARK = 0x3d665f;
const WOOD = 0x8a5a36;
const WOOD_DARK = 0x6d4327;
const TRIM = 0x9c6b4a;

// ===== Generator tekstur pixel =====

// Latar ruangan: tembok panel teal + balok kayu atas + lantai papan kayu.
function drawRoomBg(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Tembok
  g.fillStyle(WALL, 1);
  g.fillRect(0, 0, ROOM_W, FLOOR_Y);
  // Panel vertikal (garis terang + nat gelap)
  for (let x = 0; x < ROOM_W; x += 18) {
    g.fillStyle(WALL_LIGHT, 1);
    g.fillRect(x, 0, 12, FLOOR_Y);
    g.fillStyle(WALL_DARK, 1);
    g.fillRect(x + 12, 0, 2, FLOOR_Y);
    g.fillStyle(0x2e4f4a, 0.55);
    g.fillRect(x + 12, 0, 1, FLOOR_Y);
  }
  // Balok kayu di langit-langit
  g.fillStyle(TRIM, 1);
  g.fillRect(0, 0, ROOM_W, 9);
  g.fillStyle(0x7d5334, 1);
  g.fillRect(0, 9, ROOM_W, 5);
  g.fillStyle(0x4a3122, 1);
  g.fillRect(0, 14, ROOM_W, 1);
  // Lis bawah tembok
  g.fillStyle(0x3a5b54, 1);
  g.fillRect(0, FLOOR_Y - 8, ROOM_W, 8);
  g.fillStyle(0x2a443f, 1);
  g.fillRect(0, FLOOR_Y - 8, ROOM_W, 1);
  g.fillStyle(0x5d8b81, 1);
  g.fillRect(0, FLOOR_Y - 7, ROOM_W, 1);
  // Lantai papan kayu
  g.fillStyle(WOOD, 1);
  g.fillRect(0, FLOOR_Y, ROOM_W, ROOM_H - FLOOR_Y);
  g.fillStyle(0x74492a, 1); // bayangan di bawah lis
  g.fillRect(0, FLOOR_Y, ROOM_W, 3);
  // Nat horizontal antar papan
  for (let y = FLOOR_Y + 14; y < ROOM_H; y += 14) {
    g.fillStyle(WOOD_DARK, 1);
    g.fillRect(0, y, ROOM_W, 1);
  }
  // Sambungan vertikal papan (selang-seling)
  for (let row = 0; row < 4; row++) {
    const y = FLOOR_Y + row * 14;
    const off = row % 2 === 0 ? 40 : 116;
    for (let x = off; x < ROOM_W; x += 150) {
      g.fillStyle(0x63391f, 1);
      g.fillRect(x, y, 1, 14);
    }
  }
  // Kilau serat kayu
  g.fillStyle(0x9c6a40, 0.45);
  for (let x = 26; x < ROOM_W; x += 140) {
    g.fillRect(x, FLOOR_Y + 5, 26, 1);
    g.fillRect(x + 62, FLOOR_Y + 20, 34, 1);
  }
  g.generateTexture(key, ROOM_W, ROOM_H);
  g.destroy();
}

// Jendela 64x76: kusen kayu, langit senja, sinar matahari, gorden krem.
function drawWindow(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Kusen luar
  g.fillStyle(TRIM, 1);
  g.fillRect(4, 0, 56, 70);
  g.fillStyle(0x7d5334, 1);
  g.fillRect(6, 2, 52, 66);
  // Langit senja (pita gradien hangat)
  const bands = [0xffe8bb, 0xffdda1, 0xffd08a, 0xfabd74, 0xefa561, 0xe28d52];
  bands.forEach((color, i) => {
    g.fillStyle(color, 1);
    g.fillRect(9, 5 + i * 10, 46, 10);
  });
  // Sinar matahari
  g.fillStyle(0xfff7dc, 0.9);
  g.fillCircle(38, 40, 7);
  g.fillStyle(0xfff0c4, 0.35);
  g.fillCircle(38, 40, 13);
  g.fillStyle(0xfff0c4, 0.18);
  g.fillCircle(38, 40, 20);
  // Palang kusen
  g.fillStyle(0x8a5c3a, 1);
  g.fillRect(31, 5, 2, 60);
  g.fillRect(9, 32, 46, 2);
  // Siluet pohon jauh
  g.fillStyle(0xb9713f, 0.55);
  g.fillRect(12, 52, 8, 12);
  g.fillRect(23, 56, 6, 8);
  g.fillRect(53, 50, 2, 14);
  // Ambang jendela
  g.fillStyle(TRIM, 1);
  g.fillRect(0, 70, 64, 5);
  g.fillStyle(0x6f4a2e, 1);
  g.fillRect(0, 75, 64, 2);
  // Gorden kiri & kanan
  g.fillStyle(0xe6e0cd, 1);
  g.fillRect(0, 1, 8, 70);
  g.fillRect(56, 1, 8, 70);
  g.fillStyle(0xc9c2ad, 1);
  g.fillRect(3, 1, 2, 70);
  g.fillRect(59, 1, 2, 70);
  g.fillStyle(0xb0a993, 1);
  g.fillRect(0, 1, 8, 2);
  g.fillRect(56, 1, 8, 2);
  g.generateTexture(key, 64, 78);
  g.destroy();
}

function drawPosterFrame(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number
): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x5a3a1e, 1);
  g.fillRect(0, 0, width, height);
  g.fillStyle(0xe6d9bf, 1);
  g.fillRect(2, 2, width - 4, height - 4);
  g.generateTexture(key, width, height);
  g.destroy();
}

// Bingkai foto 42x38: rangka kayu + matte terang (foto ditempel terpisah).
function drawPhotoFrame(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x5a3a1e, 1);
  g.fillRect(0, 0, 42, 38);
  g.fillStyle(0x8a5a35, 1);
  g.fillRect(1, 1, 40, 36);
  g.fillStyle(0xe9e4d6, 1);
  g.fillRect(4, 4, 34, 30);
  g.fillStyle(0x141318, 1);
  g.fillRect(5, 5, 32, 28);
  g.generateTexture(key, 42, 38);
  g.destroy();
}

// Rak dinding kosong 84x14: papan kayu + bracket.
function drawShelf(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Papan
  g.fillStyle(0xb07a4c, 1);
  g.fillRect(0, 0, 84, 4);
  g.fillStyle(0x8a5a35, 1);
  g.fillRect(0, 4, 84, 3);
  g.fillStyle(0x6b4526, 1);
  g.fillRect(0, 7, 84, 1);
  // Bracket kiri & kanan
  g.fillStyle(0x6b4526, 1);
  g.fillPoints(
    [
      new Phaser.Math.Vector2(9, 8),
      new Phaser.Math.Vector2(9, 14),
      new Phaser.Math.Vector2(17, 8),
    ],
    true
  );
  g.fillPoints(
    [
      new Phaser.Math.Vector2(75, 8),
      new Phaser.Math.Vector2(75, 14),
      new Phaser.Math.Vector2(67, 8),
    ],
    true
  );
  g.generateTexture(key, 84, 14);
  g.destroy();
}

// Meja komputer 108x56: monitor nyala 2 jendela kecil, PC tower, keyboard,
// mouse, laci, dan kaki meja.
function drawDesk(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Monitor (bezel + layar)
  g.fillStyle(0x1b1d24, 1);
  g.fillRect(12, 4, 36, 24);
  g.fillStyle(0x2b2f38, 1);
  g.fillRect(12, 4, 36, 2);
  g.fillStyle(0x102030, 1);
  g.fillRect(14, 6, 32, 19);
  // Isi layar (wallpaper Windows) ditempel sebagai gambar di create()
  // Stand monitor
  g.fillStyle(0x2b2f38, 1);
  g.fillRect(27, 28, 6, 3);
  g.fillRect(22, 31, 16, 2);
  // PC tower
  g.fillStyle(0x1f2129, 1);
  g.fillRect(73, 3, 15, 29);
  g.fillStyle(0x2c2f38, 1);
  g.fillRect(75, 6, 11, 1);
  g.fillRect(75, 9, 11, 1);
  g.fillRect(75, 12, 7, 1);
  g.fillStyle(0x62e08b, 1); // LED power
  g.fillRect(84, 27, 2, 2);
  // Keyboard + mouse di atas meja
  g.fillStyle(0x2a2d36, 1);
  g.fillRect(20, 25, 26, 3);
  g.fillStyle(0x3f4450, 1);
  g.fillRect(21, 25, 24, 1);
  g.fillStyle(0x2a2d36, 1);
  g.fillRect(50, 26, 4, 2);
  // Permukaan meja
  g.fillStyle(0x9c6a40, 1);
  g.fillRect(0, 28, 108, 4);
  g.fillStyle(0x7a4f2c, 1);
  g.fillRect(0, 32, 108, 3);
  // Laci kanan
  g.fillStyle(0x7a4f2c, 1);
  g.fillRect(74, 35, 32, 21);
  g.fillStyle(0x8a5a35, 1);
  g.fillRect(77, 37, 26, 7);
  g.fillRect(77, 46, 26, 7);
  g.fillStyle(0xd9a15a, 1);
  g.fillRect(86, 40, 8, 1);
  g.fillRect(86, 49, 8, 1);
  // Kaki meja
  g.fillStyle(0x6b4526, 1);
  g.fillRect(3, 35, 5, 19);
  g.fillRect(24, 35, 4, 19);
  g.generateTexture(key, 108, 56);
  g.destroy();
}

// Kasur 132x46 (menghadap kamera, kepala di kiri): rangka kayu, kasur,
// bantal, dan selimut teal bergaris.
function drawBed(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Kepala ranjang
  g.fillStyle(0x6b4526, 1);
  g.fillRect(0, 2, 8, 38);
  g.fillStyle(0x8a5a35, 1);
  g.fillRect(1, 4, 5, 34);
  g.fillStyle(0xa06d42, 1);
  g.fillCircle(4, 2, 3);
  // Rangka + kaki
  g.fillStyle(0x6b4526, 1);
  g.fillRect(0, 31, 132, 5);
  g.fillStyle(0x5a3a1e, 1);
  g.fillRect(3, 36, 5, 10);
  g.fillRect(124, 36, 5, 10);
  // Kasur
  g.fillStyle(0xe9e4d6, 1);
  g.fillRect(6, 23, 122, 10);
  g.fillStyle(0xd2ccbd, 1);
  g.fillRect(6, 31, 122, 2);
  // Bantal
  g.fillStyle(0xf6f4e9, 1);
  g.fillRect(10, 16, 24, 9);
  g.fillStyle(0xdcd8ca, 1);
  g.fillRect(10, 23, 24, 2);
  // Selimut teal bergaris
  g.fillStyle(0x3f7f78, 1);
  g.fillRect(22, 18, 106, 15);
  g.fillStyle(0x5b9a90, 1);
  g.fillRect(22, 18, 106, 2);
  g.fillRect(22, 23, 106, 2);
  g.fillRect(22, 28, 106, 2);
  g.fillStyle(0x336963, 1);
  g.fillRect(22, 31, 106, 2);
  // Lipatan selimut di ujung kaki
  g.fillStyle(0x4d8f86, 1);
  g.fillRect(112, 18, 16, 15);
  // Kucingnya pakai gambar public/images/cat.png (ditempel di create())
  g.generateTexture(key, 132, 46);
  g.destroy();
}

// Pintu tertutup 64x104: kusen kayu, daun pintu teal, dan panel-panel kayu.
function drawDoor(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Kusen
  g.fillStyle(0xd9d3c2, 1);
  g.fillRect(0, 0, 64, 104);
  g.fillStyle(0x5b3b27, 1);
  g.fillRect(4, 4, 56, 100);
  // Daun pintu tertutup
  g.fillStyle(0x4f8a80, 1);
  g.fillRect(7, 4, 50, 100);
  g.fillStyle(0x5fa096, 1);
  g.fillRect(9, 6, 46, 96);
  g.fillStyle(0x3f6f66, 1);
  g.fillRect(13, 12, 14, 30);
  g.fillRect(37, 12, 14, 30);
  g.fillRect(13, 50, 14, 30);
  g.fillRect(37, 50, 14, 30);
  g.fillStyle(0x538f85, 1);
  g.fillRect(14, 13, 12, 28);
  g.fillRect(38, 13, 12, 28);
  g.fillRect(14, 51, 12, 28);
  g.fillRect(38, 51, 12, 28);
  // Handle pintu
  g.fillStyle(0xd9b169, 1);
  g.fillRect(47, 45, 4, 3);
  g.fillStyle(0x8a6a3c, 1);
  g.fillRect(47, 47, 4, 1);
  // Bayangan daun pintu di kusen
  g.fillStyle(0x000000, 0.22);
  g.fillRect(5, 4, 2, 100);
  g.generateTexture(key, 64, 104);
  g.destroy();
}

// Karpet teal 150x18 dengan border krem.
function drawRug(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x4a8a80, 1);
  g.fillRect(0, 0, 150, 18);
  g.fillStyle(0xe0dcc4, 1);
  g.fillRect(0, 0, 150, 2);
  g.fillRect(0, 16, 150, 2);
  g.fillRect(0, 0, 2, 18);
  g.fillRect(148, 0, 2, 18);
  g.fillStyle(0x3f7a71, 1);
  g.fillRect(6, 4, 138, 10);
  g.fillStyle(0x5b9a90, 1);
  for (let x = 12; x < 140; x += 18) {
    g.fillRect(x, 5, 10, 1);
    g.fillRect(x, 12, 10, 1);
  }
  g.generateTexture(key, 150, 18);
  g.destroy();
}

// Cahaya radial hangat (ditumpuk dari lingkaran alpha kecil).
function drawGlow(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  for (let i = 10; i > 0; i--) {
    g.fillStyle(0xffc067, 0.045);
    g.fillCircle(48, 48, i * 4.6);
  }
  g.generateTexture(key, 96, 96);
  g.destroy();
}

// Bayangan lembut di lantai.
function drawShadow(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x000000, 0.28);
  g.fillEllipse(16, 4, 32, 8);
  g.fillStyle(0x000000, 0.18);
  g.fillEllipse(16, 4, 26, 6);
  g.generateTexture(key, 32, 8);
  g.destroy();
}

// Ikon kaca pembesar untuk hint interaksi.
function drawMagnifier(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.lineStyle(1, 0xf4f5ef, 1);
  g.strokeCircle(5, 5, 4);
  g.fillStyle(0xffa52d, 0.35);
  g.fillCircle(5, 5, 3);
  g.lineStyle(2, 0xf4f5ef, 1);
  g.lineBetween(8, 8, 11, 11);
  g.generateTexture(key, 12, 12);
  g.destroy();
}

// Partikel debu hangat (tekstur titik kecil).
function drawDust(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0xffe0a3, 1);
  g.fillRect(0, 0, 2, 2);
  g.generateTexture(key, 2, 2);
  g.destroy();
}

type Interactable = {
  x: number;
  radius: number;
  hintY: number;
  hint: Phaser.GameObjects.Container;
  event: string;
};

export default class FtrmanRoomScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Image;
  private interactables: Interactable[] = [];

  constructor() {
    super("FtrmanRoom");
  }

  preload(): void {
    // Foto buat bingkai interaktif (ambil dari aset about yang sudah ada)
    this.load.image("about-photo", "/images/about-me-FTRMAN.png");
    // Wallpaper Windows buat layar monitor di meja
    this.load.image("win-wallpaper", "/images/win11-monitor.png");
    // Kucing yang duduk di kasur
    this.load.image("cat-sitting", "/images/cat-sitting.png");
    // Foto-foto yang dipajang di atas kasur
    this.load.image("cat-poster-image", "/images/catfoto.png");
    this.load.image("samurai-poster-image", "/images/samurai.png");
    this.load.image("meme-prabowo", "/images/meme-prabowo.png");
    // Karakter: dua spritesheet walk cycle 6 frame (kanan & kiri)
    this.load.spritesheet(PLAYER_KEY_RIGHT, "/images/ftrman-walk-right.png", {
      frameWidth: PLAYER_FRAME_W,
      frameHeight: PLAYER_FRAME_H,
    });
    this.load.spritesheet(PLAYER_KEY_LEFT, "/images/ftrman-walk-left.png", {
      frameWidth: PLAYER_FRAME_W,
      frameHeight: PLAYER_FRAME_H,
    });
  }

  create(): void {
    this.interactables = [];

    // --- Tekstur pixel ---
    drawRoomBg(this, "room-bg");
    drawWindow(this, "window");
    drawPosterFrame(this, "cat-poster-frame", 30, 42);
    drawPosterFrame(this, "samurai-poster-frame", 20, 26);
    drawPosterFrame(this, "meme-poster-frame", 24, 24);
    drawPhotoFrame(this, "photo-frame");
    drawShelf(this, "wall-shelf");
    drawDesk(this, "desk-pc");
    drawBed(this, "bed");
    drawDoor(this, "door");
    drawRug(this, "rug");
    drawGlow(this, "glow");
    drawShadow(this, "shadow");
    drawMagnifier(this, "magnifier");
    drawDust(this, "dust");
    // Walk cycle 6 frame per arah; ~0.67 detik per siklus biar langkah
    // gak keliatan geser. Dua animasi terpisah -> tidak ada flip di tengah.
    this.anims.create({
      key: "walk-right",
      frames: this.anims.generateFrameNumbers(PLAYER_KEY_RIGHT, {
        start: 0,
        end: PLAYER_FRAME_COUNT - 1,
      }),
      frameRate: 9,
      repeat: -1,
    });
    this.anims.create({
      key: "walk-left",
      frames: this.anims.generateFrameNumbers(PLAYER_KEY_LEFT, {
        start: 0,
        end: PLAYER_FRAME_COUNT - 1,
      }),
      frameRate: 9,
      repeat: -1,
    });

    // --- Latar ruangan ---
    this.add.image(0, 0, "room-bg").setOrigin(0, 0).setDepth(0);

    // --- Cahaya senja dari jendela ---
    this.add
      .image(56, 74, "glow")
      .setDepth(1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(2.4)
      .setAlpha(0.32);

    // --- Dekorasi tembok ---
    this.add.image(WINDOW_X, WINDOW_Y, "window").setOrigin(0, 0).setDepth(2);
    this.add
      .image(CAT_POSTER_X, CAT_POSTER_Y, "cat-poster-frame")
      .setDepth(2);
    const catPoster = this.add
      .image(CAT_POSTER_X, CAT_POSTER_Y, "cat-poster-image")
      .setDepth(3);
    catPoster.setScale(Math.min(24 / catPoster.width, 36 / catPoster.height));
    this.add
      .image(SAMURAI_POSTER_X, SAMURAI_POSTER_Y, "samurai-poster-frame")
      .setDepth(2);
    const samuraiPoster = this.add
      .image(SAMURAI_POSTER_X, SAMURAI_POSTER_Y, "samurai-poster-image")
      .setDepth(3);
    samuraiPoster.setScale(
      Math.min(14 / samuraiPoster.width, 20 / samuraiPoster.height)
    );
    this.add
      .image(MEME_POSTER_X, MEME_POSTER_Y, "meme-poster-frame")
      .setDepth(2);
    const memePoster = this.add
      .image(MEME_POSTER_X, MEME_POSTER_Y, "meme-prabowo")
      .setDepth(3);
    memePoster.setScale(Math.min(20 / memePoster.width, 20 / memePoster.height));

    // Bingkai foto tentang diriku
    this.add.image(FRAME_X, FRAME_Y, "photo-frame").setDepth(2);
    const photo = this.add.image(FRAME_X, FRAME_Y, "about-photo").setDepth(3);
    photo.setScale(Math.min(32 / photo.width, 28 / photo.height));

    // Rak dinding di atas meja
    this.add.image(SHELF_X, SHELF_Y, "wall-shelf").setOrigin(0, 0).setDepth(2);

    // --- Properti lantai (kiri -> kanan) ---
    this.add.image(RUG_X, FLOOR_Y, "rug").setOrigin(0.5, 0).setDepth(3);
    this.add.image(BED_X, FLOOR_Y, "bed").setOrigin(0.5, 1).setDepth(4);
    // Kucing duduk di atas selimut kasur
    this.add
      .image(BED_X + 18, FLOOR_Y - 16, "cat-sitting")
      .setOrigin(0.5, 1)
      .setDisplaySize(24, 26)
      .setDepth(4.3);
    this.add.image(DESK_X, FLOOR_Y, "desk-pc").setOrigin(0.5, 1).setDepth(4);
    // Isi layar monitor: wallpaper Windows 11 (rect layar 32x19 di tekstur meja)
    this.add
      .image(DESK_X - 24, FLOOR_Y - 40.5, "win-wallpaper")
      .setDisplaySize(32, 19)
      .setDepth(4.5);
    this.add.image(DOOR_X, FLOOR_Y, "door").setOrigin(0.5, 1).setDepth(2);

    // --- Partikel debu di cahaya jendela ---
    for (let i = 0; i < 14; i++) {
      const dust = this.add
        .image(14 + Math.random() * 100, 26 + Math.random() * 80, "dust")
        .setDepth(8)
        .setAlpha(0.15 + Math.random() * 0.25);
      this.tweens.add({
        targets: dust,
        y: dust.y - 8 - Math.random() * 10,
        x: dust.x + (Math.random() * 10 - 5),
        alpha: 0,
        duration: 3200 + Math.random() * 3200,
        delay: Math.random() * 2500,
        repeat: -1,
        onRepeat: () => {
          dust.y = 26 + Math.random() * 80;
          dust.alpha = 0.15 + Math.random() * 0.25;
        },
      });
    }

    // --- Hint interact: kaca pembesar + badge "E" ---
    const makeHint = (x: number, y: number) =>
      this.add
        .container(x, y, [
          this.add.image(0, 0, "magnifier"),
          this.add
            .text(9, 3, "E", {
              fontFamily: "monospace",
              fontSize: "8px",
              color: "#ffa52d",
            })
            .setResolution(2),
        ])
        .setDepth(9)
        .setVisible(false);

    this.interactables = [
      {
        x: FRAME_X,
        radius: 32,
        hintY: 25,
        hint: makeHint(FRAME_X, 25),
        event: "ftrman:open-about",
      },
      {
        x: DESK_X,
        radius: 56,
        hintY: 66,
        hint: makeHint(DESK_X, 66),
        event: "ftrman:open-computer",
      },
    ];

    // --- Player side-view ---
    this.shadow = this.add
      .image(260, SHADOW_Y, "shadow")
      .setOrigin(0.5, 0)
      .setDepth(5);
    this.player = this.add
      .sprite(260, PLAYER_Y, PLAYER_KEY_RIGHT, 0)
      .setDepth(6)
      .setOrigin(0.5, 1);

    // --- Input: A/D + panah kiri/kanan, E interact, SHIFT lari ---
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey("A");
    this.keyD = this.input.keyboard!.addKey("D");
    this.keyE = this.input.keyboard!.addKey("E");
    this.keyShift = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.SHIFT
    );

    // --- Kamera: zoom 2x, ngikutin player, kamar lebih lebar dari layar ---
    this.cameras.main.setBounds(0, 0, ROOM_W, ROOM_H);
    this.cameras.main.setZoom(ZOOM);
    this.cameras.main.setRoundPixels(true);
    // Ikut horizontal doang; vertikal tetap biar lantai & tembok stabil
    this.cameras.main.startFollow(this.player, true, 0.09, 0);
    this.cameras.main.fadeIn(400, 0, 0, 0);
    this.cameras.main.centerOn(this.player.x, ROOM_H / 2);
  }

  update(_time: number, delta: number): void {
    const left = this.cursors.left.isDown || this.keyA.isDown;
    const right = this.cursors.right.isDown || this.keyD.isDown;
    const moving = left !== right;
    // Lari sambil jalan (tombol Shift)
    const running = moving && this.keyShift.isDown;
    const speed = running ? 0.125 : 0.062; // px per ms

    if (moving) {
      this.player.x += (right ? speed : -speed) * delta;
      this.player.x = Phaser.Math.Clamp(
        this.player.x,
        PLAYER_FRAME_W / 2 + 3,
        ROOM_W - PLAYER_FRAME_W / 2 - 3
      );
      // Arah hadap dipilih dari spritesheet-nya sendiri, bukan flipX,
      // jadi animasi tidak pernah berbalik/muter di tengah siklus.
      const walkingKey = left ? PLAYER_KEY_LEFT : PLAYER_KEY_RIGHT;
      if (this.player.texture.key !== walkingKey) {
        this.player.setTexture(walkingKey, 0);
        this.player.play(left ? "walk-left" : "walk-right");
      } else {
        this.player.play(left ? "walk-left" : "walk-right", true);
      }
      // Animasi ikut lebih cepat pas lari
      this.player.anims.timeScale = running ? 1.7 : 1;
    } else {
      this.player.stop();
      this.player.anims.timeScale = 1;
      // Frame 0 (berdiri) dipakai sebagai pose idle, sesuai arah terakhir
      const idleKey = this.player.texture.key === PLAYER_KEY_LEFT
        ? PLAYER_KEY_LEFT
        : PLAYER_KEY_RIGHT;
      this.player.setTexture(idleKey, 0);
    }

    // Kamera nyusul lebih cepat pas lari biar gak ketinggalan (vertikal tetap)
    this.cameras.main.setLerp(running ? 0.14 : 0.09, 0);

    // Bayangan ngikutin kaki, mengecil pas lagi naik
    this.shadow.x = this.player.x;
    this.shadow.y = SHADOW_Y;

    // --- Cari objek terdekat lalu tampilkan hint & handle E ---
    const px = this.player.x;
    let nearest: Interactable | null = null;
    let bestDist = Infinity;
    for (const item of this.interactables) {
      const dist = Math.abs(px - item.x);
      if (dist < item.radius && dist < bestDist) {
        bestDist = dist;
        nearest = item;
      }
    }

    const float = Math.sin(this.time.now / 180) * 1.2;
    for (const item of this.interactables) {
      const active = item === nearest;
      item.hint.setVisible(active);
      if (active) {
        item.hint.y = item.hintY + float;
      }
    }

    if (nearest && Phaser.Input.Keyboard.JustDown(this.keyE)) {
      this.game.events.emit(nearest.event);
    }
  }
}

// Factory game: dipanggil dari React (client) begitu overlay dibuka.
export const createFtrmanRoomGame = (parent: HTMLElement): Phaser.Game =>
  new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_W,
    height: GAME_H,
    backgroundColor: "#101018",
    pixelArt: true, // NEAREST + crisp edges -> pixel art tajam
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [FtrmanRoomScene],
  });
