// Scene kota: jalan trotoar panjang di depan gedung-gedung sesudah naik
// bis dari halte depan rumah (scene "House").
//
// Pemain turun dari bis yang menghadap ke kiri di tepi kanan kota
// (bis sebagian keluar tepi kanan, mirip halte di depan rumah),
// lalu bebas jalan menyusuri trotoar ke kiri. Di sepanjang jalan ada NPC:
// yang diam berdiri, yang jalan santai, yang terburu-buru, yang jogging,
// dan yang jalan bareng temannya. NPC yang jalan terus sampai ujung peta
// lalu keluar peta (tidak balik arah di tempat), lalu muncul lagi dari
// sisi sebaliknya setelah jeda supaya kota tetap ramai.
//
// Balik ke rumah: dekati bis + tekan F -> pertanyaan
// "mau kembali ke rumah?" dengan pilihan "ya" / "tidak".

import Phaser from "phaser";
import { touchInput } from "./touchInput";
import { t } from "../lang";

// Kamera jauh seperti scene luar lain: karakter kecil, latar luas.
const ZOOM = 0.8;

// Jalan kota panjang: 3600 px dunia (dibanding 720 di House/Sawah).
const WORLD_W = 3600;
const WORLD_H = 405;
// Garis trotoar tempat kaki berpijak.
const GROUND_Y = 318;

// Bis di tepi kanan agak keluar tepi, menghadap ke kiri (cerminan
// halte depan rumah: bus.x = -40 di dunia 720).
const BUS_X = WORLD_W + 40;
const BUS_SCALE = 1.0;
// Titik turun + interact bis: tepat di depan bis, di kiri ujung depan
// bis (bis menghadap kiri). Bukan di bawah gambar bis, supaya karakter
// terlihat berdiri di depan bis dan prompt F muncul di sana.
const BUS_INTERACT_X = WORLD_W - 270;
// Y dasar ban bis. Gambar punya ruang kosong di bawah ban, jadi bis
// digeser naik sampai ban menempel di aspal. Bis juga dibuat lebih
// tinggi dari pemain: bagian atas gambar bis melewati kepala pemain,
// jadi bis yang menutupi pemain saat pemain turun, bukan sebaliknya.
const BUS_Y = WORLD_H - 27;
// Bis paling depan dari semua karakter (pemain/NPC depth 6):
// bis selalu menimpa karakter, karakter tidak pernah menimpa bis.
const BUS_DEPTH = 9;
const BUS_INTERACT_RADIUS = 115;

const PLAYER_FRAME_W = 64;
const PLAYER_FRAME_H = 88;
const PLAYER_FRAME_COUNT = 6;
const PLAYER_KEY_WALK_RIGHT = "hero-walk-right";
const PLAYER_KEY_WALK_LEFT = "hero-walk-left";
const PLAYER_KEY_RUN_RIGHT = "hero-run-right";
const PLAYER_KEY_RUN_LEFT = "hero-run-left";
const PLAYER_SHEETS = [
  PLAYER_KEY_WALK_RIGHT,
  PLAYER_KEY_WALK_LEFT,
  PLAYER_KEY_RUN_RIGHT,
  PLAYER_KEY_RUN_LEFT,
];

type NpcKind = "still" | "relaxed" | "hurry" | "jogging" | "friend";

type Npc = {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  kind: NpcKind;
  /** px per ms; 0 untuk yang diam. */
  speed: number;
  /** 1 = ke kanan, -1 = ke kiri. */
  dir: number;
  /** Phase bob untuk yang diam (angka acak saja). */
  phase: number;
  /** Kalau diisi, NPC ini mengikuti pemimpin pasangannya. */
  leader?: Npc;
  /** Jarak di belakang pemimpin (px, selalu positif). */
  offset: number;
  /** Undi waktu muncul lagi setelah keluar peta (ms). */
  respawnAt: number;
};

function textStyle(
  size: number,
  strokeThickness = 4
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: "Arial, Helvetica, sans-serif",
    fontStyle: "bold",
    fontSize: `${size}px`,
    color: "#ffffff",
    stroke: "#0b1220",
    strokeThickness,
  };
}

// Samakan dengan OutdoorScene: resolusi tinggi + filter halus supaya teks
// tetap terbaca walau kamera zoom-out dan game mode pixelArt.
function smooth<T extends Phaser.GameObjects.Text>(text: T): T {
  text.setResolution(6);
  text.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return text;
}

function menuTextStyle(
  size: number,
  strokeThickness = 2
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: "Arial, Helvetica, sans-serif",
    fontStyle: "bold",
    fontSize: `${size}px`,
    color: "#ffffff",
    stroke: "#0b1220",
    strokeThickness,
  };
}

// Undi deterministik supaya gedung kota selalu sama tiap scene dibuat.
function makeRandom(seed: number): () => number {
  let s = seed % 2147483648;
  if (s <= 0) s += 2147483647;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

// Latar kota prosedural: langit sore, siluet gedung jauh, gedung-gedung
// dengan jendela dan toko di lantai dasar, trotoar, dan jalan aspal.
function drawCityBg(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  const rnd = makeRandom(20261212);

  // Langit sore (pita gradien) — suasana sore/menjelang malam.
  const skyBands = [0x4a6fa5, 0x7a9cc8, 0xb8a89a, 0xe8a86a, 0xf28c4a, 0xd96a3a];
  skyBands.forEach((color, i) => {
    g.fillStyle(color, 1);
    g.fillRect(0, i * 34, WORLD_W, 34);
  });

  // Matahari sore rendah + awan.
  g.fillStyle(0xffc07a, 0.95);
  g.fillCircle(430, 92, 22);
  g.fillStyle(0xff9a5a, 0.3);
  g.fillCircle(430, 92, 40);
  g.fillStyle(0xffffff, 0.5);
  for (let x = 120; x < WORLD_W; x += 340) {
    const y = 30 + rnd() * 60;
    g.fillEllipse(x, y, 130 + rnd() * 90, 20);
    g.fillEllipse(x + 46, y + 8, 100, 16);
  }

  const baseY = 288; // kaki gedung menempel di trotoar

  // Siluet gedung jauh (lebih pucat, lebih pendek).
  for (let x = -20; x < WORLD_W; x += 90 + rnd() * 70) {
    const w = 80 + rnd() * 90;
    const h = 130 + rnd() * 110;
    g.fillStyle(0x7d93ad, 0.75);
    g.fillRect(x, baseY - h, w, h);
  }

  // Gedung-gedung dekat dengan jendela dan toko lantai dasar.
  const buildingColors = [0xb08968, 0x9db4c0, 0xc7a184, 0x8fa3b8, 0xbfae9d, 0xa8b8a0];
  const awningColors = [0xc0392b, 0x2e7d6b, 0x31517d, 0xd9a441, 0x7d4a7d];
  let x = -16;
  let buildingIndex = 0;
  while (x < WORLD_W + 40) {
    const w = 150 + rnd() * 170;
    const h = 190 + rnd() * 110;
    const top = baseY - h;
    const color = buildingColors[buildingIndex % buildingColors.length];
    g.fillStyle(color, 1);
    g.fillRect(x, top, w, h);
    // Atap + lis atas.
    g.fillStyle(0x4a3f35, 1);
    g.fillRect(x - 4, top - 6, w + 8, 8);
    g.fillStyle(0xffffff, 0.18);
    g.fillRect(x, top + 2, w, 4);

    // Jendela lantai atas: sebagian menyala hangat.
    const cols = Math.max(2, Math.floor(w / 34));
    const rows = Math.max(2, Math.floor((h - 70) / 32));
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const wx = x + 14 + c * 34;
        const wy = top + 16 + r * 32;
        g.fillStyle(rnd() < 0.35 ? 0xffd98a : 0x24344c, 1);
        g.fillRect(wx, wy, 20, 22);
        g.fillStyle(0xffffff, 0.25);
        g.fillRect(wx, wy, 20, 3);
      }
    }

    // Lantai dasar: toko dengan etalase + awning, atau pintu saja.
    const gy = baseY - 58;
    if (rnd() < 0.7) {
      const awning = awningColors[buildingIndex % awningColors.length];
      g.fillStyle(awning, 1);
      g.fillRect(x + 8, gy - 6, w - 16, 10);
      g.fillStyle(0x1d2c3f, 1);
      g.fillRect(x + 16, gy + 6, w - 60, 50);
      g.fillStyle(0x9fc6da, 0.75); // kaca etalase memantulkan langit
      g.fillRect(x + 20, gy + 10, w - 76, 18);
      g.fillStyle(0x5a4632, 1);
      g.fillRect(x + w - 38, gy + 6, 22, 52); // pintu toko
      g.fillStyle(0xd9b169, 1);
      g.fillRect(x + w - 32, gy + 30, 4, 3);
    } else {
      g.fillStyle(0x3c4654, 1);
      g.fillRect(x + w / 2 - 14, gy, 28, 58); // pintu gedung
      g.fillStyle(0xd9b169, 1);
      g.fillRect(x + w / 2 + 6, gy + 28, 4, 3);
    }

    x += w + 6 + rnd() * 14;
    buildingIndex++;
  }

  // Trotoar: permukaan beton terang dengan garis ubin, lalu trotoar
  // menaik sedikit di atas jalan (curb), lalu aspal dengan marka putus.
  g.fillStyle(0xa8adb0, 1);
  g.fillRect(0, baseY, WORLD_W, 36);
  g.fillStyle(0xbfc4c6, 1);
  g.fillRect(0, baseY, WORLD_W, 5);
  g.fillStyle(0x83898d, 0.8);
  for (let tx = 0; tx < WORLD_W; tx += 36) {
    g.fillRect(tx, baseY + 4, 2, 32);
  }
  g.fillStyle(0x6e7479, 1);
  g.fillRect(0, baseY + 36, WORLD_W, 9); // curb
  g.fillStyle(0x2e3238, 1);
  g.fillRect(0, baseY + 45, WORLD_W, WORLD_H - baseY - 45); // aspal
  g.fillStyle(0xf5d76e, 1);
  for (let tx = 20; tx < WORLD_W; tx += 90) {
    g.fillRect(tx, baseY + 82, 44, 5); // marka tengah jalan
  }

  g.generateTexture(key, WORLD_W, WORLD_H);
  g.destroy();
}

// Lampu jalan 28x110: tiang, lengan, kepala lampu menyala.
function drawStreetLamp(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0xfff0b3, 0.25);
  g.fillCircle(20, 10, 12);
  g.fillStyle(0x2f3640, 1);
  g.fillRect(12, 8, 5, 92);
  g.fillRect(12, 6, 16, 4);
  g.fillStyle(0xffd98a, 1);
  g.fillRect(22, 8, 7, 5);
  g.fillStyle(0x1d232c, 1);
  g.fillRect(8, 98, 14, 8);
  g.generateTexture(key, 32, 110);
  g.destroy();
}

// Pohon trotoar 72x120: batang cokelat, tajuk hijau berlapis, pot kotak.
function drawTree(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x6b4a2f, 1);
  g.fillRect(32, 62, 8, 44);
  g.fillStyle(0x2e7d32, 1);
  g.fillCircle(36, 38, 30);
  g.fillStyle(0x43a047, 1);
  g.fillCircle(20, 48, 20);
  g.fillCircle(52, 48, 20);
  g.fillStyle(0x66bb6a, 1);
  g.fillCircle(28, 30, 16);
  g.fillStyle(0x8d6e63, 1);
  g.fillRect(16, 104, 40, 14);
  g.fillStyle(0x6d4c41, 1);
  g.fillRect(16, 104, 40, 4);
  g.generateTexture(key, 72, 120);
  g.destroy();
}

// Bangku trotoar 76x26.
function drawBench(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x8a5a35, 1);
  g.fillRect(2, 8, 72, 6);
  g.fillRect(2, 0, 72, 5);
  g.fillStyle(0x5d4037, 1);
  g.fillRect(8, 14, 5, 11);
  g.fillRect(63, 14, 5, 11);
  g.generateTexture(key, 76, 26);
  g.destroy();
}

// Papan halte bis 44x86: tiang + rambu biru.
function drawBusStopSign(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x37404d, 1);
  g.fillRect(20, 30, 4, 54);
  g.fillStyle(0x1f6fb2, 1);
  g.fillRect(2, 2, 40, 32);
  g.lineStyle(2, 0xffffff, 1);
  g.strokeRect(4, 4, 36, 28);
  g.generateTexture(key, 44, 86);
  g.destroy();
}

// Rambu akhir jalan di ujung kiri.
function drawEndSign(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x6d4c41, 1);
  g.fillRect(20, 26, 5, 58);
  g.fillStyle(0xc9c2ad, 1);
  g.fillRect(2, 4, 42, 24);
  g.lineStyle(2, 0x8a3324, 1);
  g.strokeRect(4, 6, 38, 20);
  g.generateTexture(key, 46, 84);
  g.destroy();
}

const MENU_W = 260;
const MENU_ROW_H = 30;
const menuHeight = (count: number) => 70 + count * MENU_ROW_H;

export default class CityScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyUp!: Phaser.Input.Keyboard.Key;
  private keyDown!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Image;
  private playerSheet = PLAYER_KEY_WALK_LEFT;
  private facingLeft = true;
  private lastPuffAt = 0;
  private leaving = false;
  private spawnX?: number;
  private npcs: Npc[] = [];
  private busPrompt!: Phaser.GameObjects.Container;
  private endPrompt!: Phaser.GameObjects.Container;
  private menu?: Phaser.GameObjects.Container;
  private menuOpen = false;
  private menuIndex = 0;
  private menuRows: Phaser.GameObjects.Text[] = [];
  private menuCursor!: Phaser.GameObjects.Text;
  private menuBackdrop?: Phaser.GameObjects.Rectangle;
  private closeBusMenuHandler?: () => void;

  constructor() {
    super("Kota");
  }

  init(data?: { spawnX?: number }): void {
    this.spawnX = data?.spawnX;
  }

  preload(): void {
    if (!this.textures.exists("bus-sprite")) {
      this.load.image("bus-sprite", "/images/bus1.png?v=2");
    }
    // Pohon baru (gambar, bukan prosedural).
    if (!this.textures.exists("city-tree-img")) {
      this.load.image("city-tree-img", "/images/pohon.png?v=2");
    }
    // NPC baru: spritesheet 2 baris (laki-laki atas, perempuan bawah),
    // 4 frame jalan ke kanan per baris.
    if (!this.textures.exists("npc-sekolah")) {
      this.load.spritesheet("npc-sekolah", "/images/npc-sekolah.png?v=2", {
        frameWidth: 384,
        frameHeight: 512,
      });
    }
    for (const key of PLAYER_SHEETS) {
      if (!this.textures.exists(key)) {
        this.load.spritesheet(key, `/images/${key}.png`, {
          frameWidth: PLAYER_FRAME_W,
          frameHeight: PLAYER_FRAME_H,
        });
      }
    }
  }

  create(): void {
    this.leaving = false;
    this.lastPuffAt = 0;
    this.menuOpen = false;
    this.menuIndex = 0;
    this.menuRows = [];
    this.menu = undefined;
    this.npcs = [];

    drawCityBg(this, "city-bg");
    drawStreetLamp(this, "city-lamp");
    drawBench(this, "city-bench");
    drawBusStopSign(this, "city-bus-stop");
    drawEndSign(this, "city-end-sign");

    // Teks halus seperti scene luar lain.
    this.textures.get("city-bg").setFilter(Phaser.Textures.FilterMode.LINEAR);
    if (this.textures.exists("city-tree-img")) {
      this.textures.get("city-tree-img").setFilter(Phaser.Textures.FilterMode.LINEAR);
    }

    // Bayangan orang (sekali saja, global).
    if (!this.textures.exists("city-shadow")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0x000000, 0.3);
      g.fillEllipse(16, 4, 32, 8);
      g.generateTexture("city-shadow", 32, 8);
      g.destroy();
    }
    // Debu lari (sekali saja, global).
    if (!this.textures.exists("city-dust")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0xffe0a3, 1);
      g.fillRect(0, 0, 2, 2);
      g.generateTexture("city-dust", 2, 2);
      g.destroy();
    }

    // --- Animasi jalan/lari (global; buat sekali kalau belum ada) ---
    const anims: Array<[string, string, number]> = [
      ["walk-right", PLAYER_KEY_WALK_RIGHT, 9],
      ["walk-left", PLAYER_KEY_WALK_LEFT, 9],
      ["run-right", PLAYER_KEY_RUN_RIGHT, 18],
      ["run-left", PLAYER_KEY_RUN_LEFT, 18],
    ];
    for (const [key, sheet, frameRate] of anims) {
      if (this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(sheet, {
          start: 0,
          end: PLAYER_FRAME_COUNT - 1,
        }),
        frameRate,
        repeat: -1,
      });
    }

    // Animasi jalan NPC baru (4 frame per baris).
    if (this.textures.exists("npc-sekolah")) {
      if (!this.anims.exists("npc-male-walk")) {
        this.anims.create({
          key: "npc-male-walk",
          frames: this.anims.generateFrameNumbers("npc-sekolah", { start: 0, end: 3 }),
          frameRate: 8,
          repeat: -1,
        });
      }
      if (!this.anims.exists("npc-female-walk")) {
        this.anims.create({
          key: "npc-female-walk",
          frames: this.anims.generateFrameNumbers("npc-sekolah", { start: 4, end: 7 }),
          frameRate: 8,
          repeat: -1,
        });
      }
    }

    // --- Latar kota panjang ---
    this.add
      .image(0, 0, "city-bg")
      .setOrigin(0, 0)
      .setDepth(0);

    // --- Dekorasi trotoar: lampu, pohon, bangku (mundur dari jalur jalan) ---
    for (let x = 480; x < WORLD_W; x += 380) {
      this.add.image(x, GROUND_Y - 6, "city-lamp").setOrigin(0.5, 1).setDepth(2);
    }
    for (let x = 620; x < WORLD_W - 120; x += 540) {
      this.add
        .image(x, GROUND_Y - 2, "city-tree-img")
        .setOrigin(0.5, 1)
        .setScale(0.22)
        .setDepth(2.5);
    }
    for (let x = 900; x < WORLD_W - 160; x += 720) {
      this.add.image(x, GROUND_Y + 2, "city-bench").setOrigin(0.5, 1).setDepth(3);
    }
    // Papan halte tepat di belakang tempat turun bis (sisi kanan).
    this.add.image(BUS_INTERACT_X - 170, GROUND_Y - 4, "city-bus-stop").setOrigin(0.5, 1).setDepth(3);
    const busStopText = smooth(
      this.add.text(BUS_INTERACT_X - 170, GROUND_Y - 82, "BUS", textStyle(13, 2)).setOrigin(0.5, 0.5)
    );
    busStopText.setDepth(3.1);
    // Papan ujung jalan di kiri.
    this.add.image(70, GROUND_Y - 4, "city-end-sign").setOrigin(0.5, 1).setDepth(3);

    // --- Bis menghadap ke kiri di tepi kanan, agak keluar tepi, di jalan aspal ---
    // flipX: gambar bis asli menghadap kanan, dibalik supaya menghadap
    // kiri, seolah pemain baru turun dan bis akan jalan ke kiri keluar kota.
    this.add
      .image(BUS_X, BUS_Y, "bus-sprite")
      .setOrigin(0.5, 1)
      .setScale(BUS_SCALE)
      .setFlipX(true)
      .setDepth(BUS_DEPTH);

    // --- NPC ---
    this.buildNpcs();

    // --- Karakter pemain: baru turun dari bis di kanan, menghadap kiri ---
    const startX = this.spawnX ?? BUS_INTERACT_X - 35;
    this.facingLeft = true;
    this.playerSheet = PLAYER_KEY_WALK_LEFT;
    this.shadow = this.add
      .image(startX, GROUND_Y, "city-shadow")
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    this.player = this.add
      .sprite(startX, GROUND_Y, PLAYER_KEY_WALK_LEFT, 0)
      .setOrigin(0.5, 1)
      .setDepth(6);

    // React (tombol Esc di overlay) menyuruh menu bis ditutup, lalu React
    // membuka pause. Samakan dengan OutdoorScene.
    this.closeBusMenuHandler = () => {
      if (this.menuOpen) this.closeMenu();
    };
    this.game.events.on("ftrman:close-bus-menu", this.closeBusMenuHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.closeBusMenuHandler) {
        this.game.events.off("ftrman:close-bus-menu", this.closeBusMenuHandler);
      }
    });

    // --- Input ---
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey("A", false);
    this.keyD = this.input.keyboard!.addKey("D", false);
    this.keyF = this.input.keyboard!.addKey("F", false);
    this.keyShift = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.SHIFT,
      false
    );
    this.keyW = this.input.keyboard!.addKey("W", false);
    this.keyS = this.input.keyboard!.addKey("S", false);
    this.keyEsc = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.ESC,
      false
    );
    this.keyUp = this.cursors.up;
    this.keyDown = this.cursors.down;

    // --- Petunjuk bis pulang + ujung jalan ---
    this.busPrompt = this.buildBusPrompt();
    this.endPrompt = this.add
      .container(110, GROUND_Y - 130, [
        smooth(
          this.add
            .text(0, 0, t("ujung jalan", "end of the road"), textStyle(18, 3))
            .setOrigin(0.5, 0.5)
        ),
      ])
      .setDepth(10)
      .setVisible(false);

    this.buildMenu();

    // --- Kamera jauh, mengikuti karakter menyusuri jalan ---
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.setZoom(ZOOM);
    cam.setRoundPixels(true);
    cam.startFollow(this.player, true, 0.12, 0);
    cam.centerOn(this.player.x, WORLD_H / 2);
    cam.fadeIn(320, 0, 0, 0);
  }

  // Semua NPC kota: yang diam, yang santai, yang terburu-buru, yang
  // NPC kota memakai spritesheet npc-sekolah.png (laki-laki/perempuan).
  private buildNpcs(): void {
    // --- Diam berdiri di trotoar ---
    this.makeNpc(470, -1, "still", "male", 0);
    this.makeNpc(1480, 1, "still", "female", 0);
    this.makeNpc(2430, -1, "still", "male", 0);
    this.makeNpc(3120, 1, "still", "female", 0);

    // --- Jalan santai (pelan) ---
    this.makeNpc(820, 1, "relaxed", "male", 0.03);
    this.makeNpc(2050, -1, "relaxed", "female", 0.028);
    this.makeNpc(3300, 1, "relaxed", "male", 0.032);

    // --- Terburu-buru (cepat) ---
    this.makeNpc(1250, 1, "hurry", "female", 0.085);
    this.makeNpc(2750, -1, "hurry", "male", 0.09);

    // --- Jogging ---
    this.makeNpc(420, 1, "jogging", "male", 0.125);
    this.makeNpc(1750, -1, "jogging", "female", 0.12);
    this.makeNpc(2650, 1, "jogging", "male", 0.13);

    // --- Jalan dengan temannya (sepasang) ---
    this.makeNpcPair(1050, 1, "relaxed", 0.035, "male", "female");
    this.makeNpcPair(2250, -1, "relaxed", 0.033, "female", "male");
    this.makeNpcPair(3450, -1, "jogging", 0.115, "male", "female");
  }

  private makeNpc(
    x: number,
    dir: number,
    kind: NpcKind,
    gender: "male" | "female",
    speed: number,
    leader?: Npc,
    offset = 0
  ): Npc {
    const frame = gender === "male" ? 0 : 4;
    const sprite = this.add
      .sprite(x, GROUND_Y, "npc-sekolah", frame)
      .setOrigin(0.5, 1)
      .setDepth(6)
      .setScale(0.172);
    if (dir < 0) sprite.setFlipX(true);
    const shadow = this.add
      .image(x, GROUND_Y, "city-shadow")
      .setOrigin(0.5, 0.5)
      .setDepth(5)
      .setScale(2.1, 1);

    if (kind !== "still") {
      const animKey = gender === "male" ? "npc-male-walk" : "npc-female-walk";
      if (this.anims.exists(animKey)) sprite.play(animKey);
      const rate =
        kind === "relaxed" || kind === "friend"
          ? 1
          : kind === "hurry"
            ? 1.35
            : 1.6;
      sprite.anims.timeScale = rate;
    }

    const npc: Npc = {
      sprite,
      shadow,
      kind,
      speed,
      dir,
      phase: Math.random() * Math.PI * 2,
      leader,
      offset,
      respawnAt: 0,
    };
    this.npcs.push(npc);
    return npc;
  }

  // Sepasang teman: pemimpin di depan, temannya di belakang sejajar,
  // selalu mengikuti pemimpin sampai keluar peta bersama.
  private makeNpcPair(
    x: number,
    dir: number,
    kind: NpcKind,
    speed: number,
    genderLeader: "male" | "female",
    genderFriend: "male" | "female"
  ): void {
    const friendKind: NpcKind = "friend";
    const leader = this.makeNpc(x, dir, kind, genderLeader, speed);
    this.makeNpc(x - dir * 42, dir, friendKind, genderFriend, speed, leader, 42);
  }

  // Gerakkan semua NPC. Yang jalan terus lurus sampai keluar peta, lalu
  // muncul lagi dari sisi seberangnya setelah jeda; tidak balik arah.
  private updateNpcs(delta: number): void {
    for (const npc of this.npcs) {
      if (npc.kind === "still") {
        // Diam: goyang sangat pelan di tempat (napas/idle).
        npc.sprite.y = GROUND_Y + Math.sin(this.time.now / 700 + npc.phase) * 0.8;
        npc.shadow.x = npc.sprite.x;
        npc.shadow.y = GROUND_Y;
        continue;
      }

      if (npc.leader) {
        // Pengikut: posisi selalu di belakang pemimpinnya.
        const leaderHidden = this.time.now < npc.leader.respawnAt;
        npc.sprite.setVisible(!leaderHidden);
        npc.shadow.setVisible(!leaderHidden);
        npc.sprite.x = npc.leader.sprite.x - npc.leader.dir * npc.offset;
        npc.sprite.y = GROUND_Y;
        npc.shadow.x = npc.sprite.x;
        npc.shadow.y = GROUND_Y;
        continue;
      }

      if (this.time.now < npc.respawnAt) {
        npc.sprite.setVisible(false);
        npc.shadow.setVisible(false);
        continue;
      }
      npc.sprite.setVisible(true);
      npc.shadow.setVisible(true);

      npc.sprite.x += npc.dir * npc.speed * delta;
      npc.sprite.y = GROUND_Y;
      npc.shadow.x = npc.sprite.x;
      npc.shadow.y = GROUND_Y;

      // Keluar peta: sembunyikan, lalu muncul lagi dari sisi seberang
      // setelah jeda acak supaya kota tidak pernah kosong.
      const outRight = npc.dir > 0 && npc.sprite.x > WORLD_W + 70;
      const outLeft = npc.dir < 0 && npc.sprite.x < -70;
      if (outRight || outLeft) {
        npc.sprite.setVisible(false);
        npc.shadow.setVisible(false);
        npc.respawnAt = this.time.now + 1500 + Math.random() * 4000;
        npc.sprite.x = npc.dir > 0 ? -50 - Math.random() * 250 : WORLD_W + 50 + Math.random() * 250;
        // Pengikut sepasang ikut diposisikan ulang lewat pemimpinnya.
        if (npc.kind === "friend") return;
      }
    }
  }

  update(_time: number, delta: number): void {
    if (this.leaving) return;

    this.updateNpcs(delta);

    // --- Menu "mau kembali ke rumah?" sedang terbuka ---
    if (this.menuOpen) {
      this.updateMenu();
      return;
    }

    const left =
      this.cursors.left.isDown || this.keyA.isDown || touchInput.left;
    const right =
      this.cursors.right.isDown || this.keyD.isDown || touchInput.right;
    const moving = left !== right;
    const running =
      moving &&
      (this.keyShift.isDown || (left ? touchInput.runLeft : touchInput.runRight));
    const speed = running ? 0.19 : 0.045; // px per ms, sama seperti di luar

    if (moving) this.facingLeft = left;
    if (moving) {
      const nextX = Phaser.Math.Clamp(
        this.player.x + (right ? speed : -speed) * delta,
        PLAYER_FRAME_W / 2 + 6,
        WORLD_W - PLAYER_FRAME_W / 2 - 6
      );
      const stepped = nextX !== this.player.x;
      this.player.x = nextX;

      if (stepped) {
        const animKey = running
          ? left
            ? "run-left"
            : "run-right"
          : left
            ? "walk-left"
            : "walk-right";
        this.playerSheet = running
          ? left
            ? PLAYER_KEY_RUN_LEFT
            : PLAYER_KEY_RUN_RIGHT
          : left
            ? PLAYER_KEY_WALK_LEFT
            : PLAYER_KEY_WALK_RIGHT;
        if (
          this.player.anims.currentAnim?.key !== animKey ||
          !this.player.anims.isPlaying
        ) {
          this.player.play(animKey);
        }
        this.player.anims.timeScale = 1;
      } else {
        this.player.stop();
        this.player.anims.timeScale = 1;
        this.lastPuffAt = 0;
        this.playerSheet = this.facingLeft
          ? PLAYER_KEY_WALK_LEFT
          : PLAYER_KEY_WALK_RIGHT;
        this.player.setTexture(this.playerSheet, 0);
      }

      if (stepped && running && this.time.now - this.lastPuffAt > 90) {
        this.lastPuffAt = this.time.now;
        const back = right ? -8 : 8;
        const puff = this.add
          .image(this.player.x + back, GROUND_Y - 1, "city-dust")
          .setDepth(5.5)
          .setScale(3)
          .setAlpha(0.45);
        this.tweens.add({
          targets: puff,
          x: puff.x + back,
          y: puff.y - 5,
          scale: 4.5,
          alpha: 0,
          duration: 380,
          ease: "Quad.easeOut",
          onComplete: () => puff.destroy(),
        });
      }
    } else {
      this.player.stop();
      this.player.anims.timeScale = 1;
      this.lastPuffAt = 0;
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
    }

    this.shadow.x = this.player.x;
    this.shadow.y = GROUND_Y;

    // --- Petunjuk bis dan ujung jalan ---
    const nearBus =
      Math.abs(this.player.x - BUS_INTERACT_X) <= BUS_INTERACT_RADIUS;
    const nearEnd = this.player.x <= 150;
    this.busPrompt.setVisible(nearBus);
    if (nearBus) this.busPrompt.y = GROUND_Y - 165 + this.bob();
    this.endPrompt.setVisible(nearEnd);
    if (nearEnd) this.endPrompt.y = GROUND_Y - 130 + this.bob();

    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      touchInput.interactPressed
    ) {
      touchInput.interactPressed = false;
      if (nearBus) this.openMenu();
    }
  }

  private buildBusPrompt(): Phaser.GameObjects.Container {
    const label = smooth(
      this.add
        .text(0, 0, t("naik bis pulang", "bus home"), textStyle(18, 3))
        .setOrigin(0.5, 0.5)
    );
    const key = smooth(
      this.add
        .text(0, 18, "[F]", textStyle(13, 3))
        .setOrigin(0.5, 0.5)
        .setColor("#ffd08a")
    );
    return this.add
      .container(BUS_INTERACT_X, GROUND_Y - 165, [label, key])
      .setDepth(10)
      .setVisible(false);
  }

  // Panel pertanyaan "mau kembali ke rumah?" dengan pilihan ya / tidak.
  // Bisa dipilih pakai W/S + F di keyboard, atau sentuh langsung di HP.
  private buildMenu(): void {
    this.menu?.destroy();
    this.menuRows = [];
    this.menuBackdrop = undefined;

    const options = [
      { label: t("ya", "yes"), home: true },
      { label: t("tidak", "no"), home: false },
    ];

    const w = MENU_W;
    const rowH = MENU_ROW_H;
    const h = menuHeight(options.length);
    const items: Phaser.GameObjects.GameObject[] = [];

    const panel = this.add.graphics();
    panel.fillStyle(0x0b1220, 0.92);
    panel.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
    panel.lineStyle(2, 0xffd08a, 0.9);
    panel.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);
    items.push(panel);

    items.push(
      smooth(
        this.add
          .text(
            0,
            -h / 2 + 20,
            t("mau kembali ke rumah?", "go back home?"),
            menuTextStyle(18, 2)
          )
          .setOrigin(0.5, 0.5)
          .setColor("#ffd08a")
      )
    );

    const firstRowY = -h / 2 + 48;
    this.menuRows = options.map((opt, i) => {
      const row = smooth(
        this.add
          .text(-w / 2 + 38, firstRowY + i * rowH, opt.label, menuTextStyle(20, 2))
          .setOrigin(0, 0.5)
      );
      const hit = this.add
        .rectangle(-w / 2 + 18, firstRowY + i * rowH, w - 36, rowH, 0xffffff, 0)
        .setOrigin(0, 0.5)
        .setInteractive({ useHandCursor: true });
      hit.on("pointerdown", () => {
        touchInput.busOptionPressed = true;
        touchInput.busOptionIndex = i;
      });
      items.push(hit);
      items.push(row);
      return row;
    });
    this.menuCursor = smooth(
      this.add
        .text(-w / 2 + 18, firstRowY, "\u25b6", menuTextStyle(16, 2))
        .setOrigin(0, 0.5)
        .setColor("#ffd08a")
    );
    items.push(this.menuCursor);

    const hint = smooth(
      this.add
        .text(
          0,
          h / 2 - 15,
          t("[W/S] pilih \u00b7 [F] ok", "[W/S] choose \u00b7 [F] ok"),
          menuTextStyle(13, 2)
        )
        .setOrigin(0.5, 0.5)
        .setColor("#c9d4e2")
    );
    items.push(hint);

    // Sentuh di luar pilihan = keluar dari menu (tanpa pulang).
    this.menuBackdrop = this.add
      .rectangle(0, 0, 4000, 4000, 0x000000, 0)
      .setOrigin(0.5, 0.5)
      .setInteractive();
    this.menuBackdrop.on("pointerdown", () => {
      touchInput.busOutsidePressed = true;
    });
    items.unshift(this.menuBackdrop);

    this.menu = this.add
      .container(BUS_INTERACT_X - 120, GROUND_Y - 175, items)
      .setDepth(20)
      .setVisible(false);
    this.menu.setData("options", options);

    this.refreshMenuSelection();
  }

  private openMenu(): void {
    if (!this.menu) return;
    this.buildMenu();
    if (!this.menu) return;
    this.menuOpen = true;
    this.game.events.emit("ftrman:bus-menu", true);
    this.menuIndex = 0;
    this.player.stop();
    this.player.setTexture(this.playerSheet, 0);
    this.refreshMenuSelection();
    this.busPrompt.setVisible(false);
    this.menu.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.menu, alpha: 1, duration: 140 });
  }

  private closeMenu(): void {
    this.menuOpen = false;
    this.game.events.emit("ftrman:bus-menu", false);
    this.menu?.setVisible(false);
  }

  private refreshMenuSelection(): void {
    const count = this.menuRows.length || 2;
    const firstRowY = -menuHeight(count) / 2 + 48;
    this.menuRows.forEach((row, i) => {
      row.setColor(i === this.menuIndex ? "#ffffff" : "#b8c2cf");
    });
    this.menuCursor.y = firstRowY + this.menuIndex * MENU_ROW_H;
  }

  private updateMenu(): void {
    const touchUp = touchInput.upPressed;
    const touchDown = touchInput.downPressed;
    touchInput.upPressed = false;
    touchInput.downPressed = false;
    const up =
      Phaser.Input.Keyboard.JustDown(this.keyUp) ||
      Phaser.Input.Keyboard.JustDown(this.keyW) ||
      touchUp;
    const down =
      Phaser.Input.Keyboard.JustDown(this.keyDown) ||
      Phaser.Input.Keyboard.JustDown(this.keyS) ||
      touchDown;
    const count = 2;

    if (up || down) {
      this.menuIndex = (this.menuIndex + (down ? 1 : -1) + count) % count;
      this.refreshMenuSelection();
    }

    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      touchInput.interactPressed
    ) {
      touchInput.interactPressed = false;
      this.selectMenuOption();
    }

    const tappedOption = touchInput.busOptionPressed;
    if (tappedOption) {
      touchInput.busOptionPressed = false;
      const i = touchInput.busOptionIndex;
      if (i >= 0 && i < count) {
        this.menuIndex = i;
        this.refreshMenuSelection();
        this.selectMenuOption();
      }
    }

    if (touchInput.busOutsidePressed) {
      touchInput.busOutsidePressed = false;
      if (!tappedOption) this.closeMenu();
    }

    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      // Esc di menu bis: tutup menu, lalu minta React membuka pause.
      this.closeMenu();
      this.game.events.emit("ftrman:open-pause");
    }
  }

  private selectMenuOption(): void {
    if (this.menuIndex === 0) {
      // "ya": kembali ke rumah, muncul di halte bis depan rumah.
      this.closeMenu();
      this.goTo("House", 180);
    } else {
      // "tidak": tetap di kota, jalan lagi.
      this.closeMenu();
    }
  }

  private bob(): number {
    return Math.sin(this.time.now / 260) * 3;
  }

  private goTo(sceneKey: string, spawnX?: number): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => this.scene.start(sceneKey, { spawnX })
    );
  }
}
