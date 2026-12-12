// Scene luar ruangan: dipakai dua kali dengan latar berbeda —
// "House" (public/images/rumah-sore.png) dan "Sawah" (public/images/pegunungan-sore.png).
//
// Bedanya dengan scene kamar: kamera jauh (zoom < 1) sehingga karakter
// kelihatan kecil dan latar terlihat luas. Karakter tetap bisa jalan/lari
// kiri-kanan dengan animasi yang sama (spritesheet hero-*).
//
// Mentok ke tepi: muncul tulisan. Kalau tepi itu punya `targetScene`,
// tekan F untuk pindah halaman.

import Phaser from "phaser";
import { hasSeenMeteorNews } from "./progress";
import { touchInput } from "./touchInput";
import { t } from "../lang";

// Kamera jauh: viewport dunia jadi 600x337 px, karakter 88 px -> ~70 px layar.
const ZOOM = 0.8;

// Lebar dunia (gambar latar diskalakan ke lebar ini); tinggi ikut rasio asli.
const WORLD_W = 720;

// Jarak dari tepi dunia saat tulisan tepi muncul.
const EDGE_ZONE = 150;

// Spritesheet karakter (sama dengan scene kamar).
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

export type EdgePrompt = {
  label: string;
  labelEn?: string;
  /** Contoh "▼" = lanjut ke halaman berikutnya. */
  arrow?: string;
  /** Scene tujuan saat tekan F; kosong = belum ada tujuan. */
  targetScene?: string;
  /** Posisi spawn di scene tujuan (default: startX scene itu). */
  spawnX?: number;
};

export type DoorStop = {
  /** Posisi pintu di dunia (px). */
  x: number;
  prompt: string;
  promptEn: string;
  /** Posisi tulisan di atas pintu. */
  promptY: number;
  targetScene: string;
  spawnX?: number;
};

export type BusOption = {
  label: string;
  labelEn?: string;
  /** Scene tujuan; kosong = dummy (belum ada). */
  targetScene?: string;
  /** Pilihan batal: menutup menu bis tanpa pindah. */
  cancel?: boolean;
};

export type BusStop = {
  /** Posisi tengah bis di dunia (px). */
  x: number;
  /** Skala gambar bis (gambar asli 266x136). */
  scale: number;
  /** Pilihan navigasi saat bis diinteraksi. */
  options: BusOption[];
  /** Pilihan yang baru muncul setelah berita hujan meteor ditonton. */
  storyOptions?: BusOption[];
};

// Tombol/petunjuk/menu bis tetap di posisi awal ini, tidak ikut bergeser
// saat gambar bis dimundurkan (bus.x). Kecuali disebut lain, bus.x = 0 saja.
const BUS_INTERACT_X = 60;

export type OutdoorPlace = {
  key: string;
  bgKey: string;
  bgPath: string;
  /** Posisi garis tanah di gambar (0 = atas, 1 = bawah). */
  groundRatio: number;
  startX: number;
  left: EdgePrompt;
  right: EdgePrompt;
  /** Bis yang bisa diinteraksi (opsional). */
  bus?: BusStop;
  /** Pintu yang bisa dipakai masuk (opsional). */
  door?: DoorStop;
};

export const HOUSE_PLACE: OutdoorPlace = {
  key: "House",
  bgKey: "house-bg",
  bgPath: "/images/rumah-sore.png",
  groundRatio: 0.785,
  // Spawn di depan pintu rumah (pemain keluar lewat pintu kamar).
  startX: 464,
    left: { label: "bis", labelEn: "bus" },
  right: { label: "sawah", labelEn: "rice field", arrow: "▼", targetScene: "Sawah" },
  // Pintu depan: masuk lagi ke kamar.
    door: {
    x: 474,
    prompt: "masuk rumah",
    promptEn: "enter house",
    promptY: 150,
    targetScene: "FtrmanRoom",
    spawnX: 470,
  },
  // Bis di sisi kiri (bekas area "coming soon").
  // "malang city(story)" sengaja TIDAK ada di options biasa: pilihan itu
  // baru ditambah lewat storyOptions setelah berita hujan meteor ditonton
  // (lihat buildMenu). Jadi sebelum itu menu bis cuma isi kota & sekolah.
  bus: {
    x: -40,
    scale: 0.84,
    options: [{ label: "kota", labelEn: "city" }, { label: "sekolah", labelEn: "school" }],
    storyOptions: [{ label: "malang city(story)" }],
  },
};

export const SAWAH_PLACE: OutdoorPlace = {
  key: "Sawah",
  bgKey: "sawah-bg",
  bgPath: "/images/pegunungan-sore.png",
  groundRatio: 0.86,
  startX: 90,
  // Balik ke rumah: muncul di kanan (sisi jalan ke sawah).
  left: { label: "rumah", labelEn: "house", arrow: "◀", targetScene: "House", spawnX: 640 },
  right: { label: "coming soon" },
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

// Panel menu bis: lebar, tinggi baris, dan tinggi total. Panel dibuat
// lebih besar dan teksnya dibuat ulang dari gambar halus (bukan textStyle
// standar) supaya panel Zoom 0.8 + scale kanvas tidak bikin pixel besar.
const MENU_W = 260;
const MENU_ROW_H = 28;
const menuHeight = (count: number) => 62 + count * MENU_ROW_H;

// Game memakai mode pixelArt (NEAREST) -> texto halus (LINEAR) supaya tetap terbaca.
// Resolusi rendah mengurangi efek pixel tanpa mengubah ukuran teks.
function smooth<T extends Phaser.GameObjects.Text>(text: T): T {
  text.setResolution(6);
  text.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return text;
}

// Teks khusus menu bis: stroke kecil dan background bersih, font relatif
// besar dengan resolusi tinggi agar garis kecil tetap terbaca.
function menuTextStyle(size: number, strokeThickness = 2): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: "Arial, Helvetica, sans-serif",
    fontStyle: "bold",
    fontSize: `${size}px`,
    color: "#ffffff",
    stroke: "#0b1220",
    strokeThickness,
  };
}

export default class OutdoorScene extends Phaser.Scene {
  private readonly place: OutdoorPlace;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Image;
  private playerSheet = PLAYER_KEY_WALK_RIGHT;
  private facingLeft = false;
  private lastPuffAt = 0;
  private worldW = WORLD_W;
  private groundY = 0;
  private leftPrompt!: Phaser.GameObjects.Container;
  private rightPrompt!: Phaser.GameObjects.Container;
  private busPrompt!: Phaser.GameObjects.Container;
  private doorPrompt?: Phaser.GameObjects.Container;
  private busSprite?: Phaser.GameObjects.Image;
  private menu?: Phaser.GameObjects.Container;
  private menuOpen = false;
  private menuIndex = 0;
  private menuOptions: BusOption[] = [];
  private menuCursor!: Phaser.GameObjects.Text;
  private menuRows: Phaser.GameObjects.Text[] = [];
  private menuHits: Phaser.GameObjects.Rectangle[] = [];
  private menuBackdrop?: Phaser.GameObjects.Rectangle;
  private menuHint!: Phaser.GameObjects.Text;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyUp!: Phaser.Input.Keyboard.Key;
  private keyDown!: Phaser.Input.Keyboard.Key;
  private leaving = false;
  // Posisi spawn yang diminta scene sebelumnya (misal balik dari Sawah).
  private spawnX?: number;

  constructor(place: OutdoorPlace) {
    super(place.key);
    this.place = place;
  }

  init(data?: { spawnX?: number }): void {
    this.spawnX = data?.spawnX;
  }

  preload(): void {
    if (!this.textures.exists(this.place.bgKey)) {
      this.load.image(this.place.bgKey, this.place.bgPath);
    }
    if (this.place.bus && !this.textures.exists("bus-sprite")) {
      this.load.image("bus-sprite", "/images/bus1.png?v=2");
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

    // --- Latar: gambar 1408x768 diskalakan selebar dunia ---
    const source = this.textures
      .get(this.place.bgKey)
      .getSourceImage() as HTMLImageElement;
    const worldW = WORLD_W;
    const worldH = Math.round((source.height / source.width) * worldW);
    this.worldW = worldW;
    this.groundY = Math.round(worldH * this.place.groundRatio);

    // Gambar ilustrasi (bukan pixel art) -> pakai filter halus, bukan NEAREST.
    this.textures
      .get(this.place.bgKey)
      .setFilter(Phaser.Textures.FilterMode.LINEAR);

    this.add
      .image(0, 0, this.place.bgKey)
      .setOrigin(0, 0)
      .setDisplaySize(worldW, worldH)
      .setDepth(0);

    // --- Tekstur bantu (sekali saja, global) ---
    if (!this.textures.exists("outdoor-shadow")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0x000000, 0.3);
      g.fillEllipse(16, 4, 32, 8);
      g.generateTexture("outdoor-shadow", 32, 8);
      g.destroy();
    }
    if (!this.textures.exists("outdoor-dust")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0xffe0a3, 1);
      g.fillRect(0, 0, 2, 2);
      g.generateTexture("outdoor-dust", 2, 2);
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

    // --- Bis (kalau tempat ini punya halte) ---
    if (this.place.bus) {
      const bus = this.place.bus;
      // Bis parkir diam. Gambar bis dimundurkan lagi ke kiri dengan
      // origin 1, bukan dari bus.x, supaya tombol tetap di tempat semula.
      this.busSprite = this.add
        .image(bus.x, this.groundY + 4, "bus-sprite")
        .setOrigin(0.5, 1)
        .setScale(bus.scale)
        .setDepth(4);
    }

    // --- Karakter ---
    const startX = this.spawnX ?? this.place.startX;
    this.shadow = this.add
      .image(startX, this.groundY, "outdoor-shadow")
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    this.player = this.add
      .sprite(startX, this.groundY, PLAYER_KEY_WALK_RIGHT, 0)
      .setOrigin(0.5, 1)
      .setDepth(6);

    // React (tombol Esc di overlay) menyuruh menu bis ditutup, lalu React
    // membuka pause. Tanpa handler ini menu bis akan tetap terlihat di
    // belakang pause.
    this.game.events.on("ftrman:close-bus-menu", () => {
      if (this.menuOpen) this.closeMenu();
    });

    // --- Input ---
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey("A", false);
    this.keyD = this.input.keyboard!.addKey("D", false);
    this.keyF = this.input.keyboard!.addKey("F", false);
    this.keyShift = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.SHIFT, false
    );
    this.keyW = this.input.keyboard!.addKey("W", false);
    this.keyS = this.input.keyboard!.addKey("S", false);
    this.keyEsc = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.ESC, false
    );
    // Lepas semua tahan tombol Phaser: A/D/F/W/S harus bisa masuk ke
    // kolom alamat Chrome saat Chrome di dalam game sedang fokus.
    this.keyUp = this.cursors.up;
    this.keyDown = this.cursors.down;

    // --- Tulisan di tepi kiri & kanan ---
    this.leftPrompt = this.buildPrompt(this.place.left, 64);
    this.rightPrompt = this.buildPrompt(this.place.right, worldW - 64);

    // --- Petunjuk di atas bis ---
    if (this.place.bus) {
      this.busPrompt = this.buildBusPrompt();
      this.buildMenu(this.place.bus);
    }

    // --- Petunjuk di atas pintu ---
    if (this.place.door) {
      const door = this.place.door;
      this.doorPrompt = this.add
        .container(door.x, door.promptY, [
          smooth(
            this.add.text(0, 0, t(door.prompt, door.promptEn), textStyle(18, 3)).setOrigin(0.5, 0.5)
          ),
          smooth(
            this.add
              .text(0, 18, "[F]", textStyle(13, 3))
              .setOrigin(0.5, 0.5)
              .setColor("#ffd08a")
          ),
        ])
        .setDepth(10)
        .setVisible(false);
    }

    // --- Kamera jauh, ikut horizontal ---
    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, worldH);
    cam.setZoom(ZOOM);
    cam.setRoundPixels(true);
    cam.startFollow(this.player, true, 0.12, 0);
    cam.centerOn(this.player.x, worldH / 2);
    cam.fadeIn(320, 0, 0, 0);
  }

  // Tulisan tepi + kepala panah + petunjuk [F].
  private buildPrompt(
    edge: EdgePrompt,
    x: number
  ): Phaser.GameObjects.Container {
    const items: Phaser.GameObjects.GameObject[] = [];
    const label = smooth(
      this.add.text(0, 0, edge.labelEn ? t(edge.label, edge.labelEn) : edge.label, textStyle(20, 3)).setOrigin(0.5, 0.5)
    );
    items.push(label);

    if (edge.arrow) {
      const arrow = smooth(
        this.add.text(0, 18, edge.arrow, textStyle(16, 3)).setOrigin(0.5, 0.5)
      );
      items.push(arrow);
      this.tweens.add({
        targets: arrow,
        y: 20,
        duration: 620,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }

    if (edge.targetScene) {
      items.push(
        smooth(
          this.add
            .text(0, 34, "[F]", textStyle(13, 3))
            .setOrigin(0.5, 0.5)
            .setColor("#ffd08a")
        )
      );
    }

    return this.add
      .container(x, this.groundY - 130, items)
      .setDepth(10)
      .setVisible(false);
  }

  update(_time: number, delta: number): void {
    if (this.leaving) return;

    // --- Menu bis sedang terbuka: pemain berhenti, input untuk menu saja ---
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
    const speed = running ? 0.19 : 0.045; // px per ms (dunia lebih lebar)

    if (moving) this.facingLeft = left;
    if (moving) {
      // Posisi tujuan + clamp: kalau sudah mentok di tepi, posisi tidak berubah.
      const nextX = Phaser.Math.Clamp(
        this.player.x + (right ? speed : -speed) * delta,
        PLAYER_FRAME_W / 2 + 6,
        this.worldW - PLAYER_FRAME_W / 2 - 6
      );
      const stepped = nextX !== this.player.x;
      this.player.x = nextX;

      // Mentok di tepi = tidak benar-benar jalan, jadi jangan pakai animasi lari.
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
        // `isPlaying` dicek juga: setelah menu bis, animasi dihentikan dan harus
        // dimainkan lagi walau nama animasinya sama.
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
          .image(this.player.x + back, this.groundY - 1, "outdoor-dust")
          .setDepth(5.5)
          .setTint(0xd9c3a0)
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
      // Berhenti selalu kembali ke pose berdiri (walk frame 0), walau barusan lari.
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
    }

    this.shadow.x = this.player.x;
    this.shadow.y = this.groundY;

    // --- Tulisan tepi: muncul kalau karakter mentok ke tepi ---
    const nearLeft = this.player.x <= EDGE_ZONE;
    const nearRight = this.player.x >= this.worldW - EDGE_ZONE;
    const bus = this.place.bus;
    const nearBus = !!bus && Math.abs(this.player.x - BUS_INTERACT_X) <= 110;
    const door = this.place.door;
    const nearDoor = !!door && Math.abs(this.player.x - door.x) <= 44;
    // Kalau ada bis, petunjuk kiri diganti petunjuk bis.
    this.leftPrompt.setVisible(nearLeft && !bus);
    this.rightPrompt.setVisible(nearRight);
    if (nearLeft && !bus) this.leftPrompt.y = this.groundY - 130 + this.bob();
    if (nearRight) this.rightPrompt.y = this.groundY - 130 + this.bob();
    if (bus) this.busPrompt.setVisible(nearBus && !nearDoor);
    this.doorPrompt?.setVisible(nearDoor);

    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      touchInput.interactPressed
    ) {
      touchInput.interactPressed = false;
      if (nearDoor && door) {
        this.goTo(door.targetScene, door.spawnX);
        return;
      }
      if (nearBus) {
        this.openMenu();
        return;
      }
      const edge = nearRight
        ? this.place.right
        : nearLeft
        ? this.place.left
        : null;
      if (edge?.targetScene) this.goTo(edge.targetScene, edge.spawnX);
    }
  }

  // Tulisan "naik bis" + [F] di atas bis.
  private buildBusPrompt(): Phaser.GameObjects.Container {
    const bus = this.place.bus!;
    const label = smooth(
      this.add.text(0, 0, t("naik bis", "take bus"), textStyle(18, 3)).setOrigin(0.5, 0.5)
    );
    const key = smooth(
      this.add
        .text(0, 18, "[F]", textStyle(13, 3))
        .setOrigin(0.5, 0.5)
        .setColor("#ffd08a")
    );
    return this.add
      .container(BUS_INTERACT_X, this.groundY - 165, [label, key])
      .setDepth(10)
      .setVisible(false);
  }

  // Panel 3 pilihan navigasi bis (dummy: belum pindah scene).
  private buildMenu(bus: BusStop): void {
    // Menu lama dibuang dulu: buildMenu dipanggil ulang tiap bis dibuka
    // supaya pilihan cerita selalu membaca progres terbaru.
    this.menu?.destroy();
    this.menuRows = [];
    this.menuHits = [];
    this.menuBackdrop = undefined;
    // Rute cerita cuma muncul kalau berita hujan meteor sudah ditonton.
    this.menuOptions = [
      ...(hasSeenMeteorNews()
        ? [...bus.options, ...(bus.storyOptions ?? [])]
        : bus.options),
      { label: t("tidak jadi", "cancel"), cancel: true },
    ];
    const w = MENU_W;
    const rowH = MENU_ROW_H;
    const h = menuHeight(this.menuOptions.length);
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
          .text(0, -h / 2 + 20, t("naik bis ke mana?", "where to?"), menuTextStyle(18, 2))
          .setOrigin(0.5, 0.5)
          .setColor("#ffd08a")
      )
    );

    const firstRowY = -h / 2 + 46;
    this.menuRows = this.menuOptions.map((opt, i) => {
      const row = smooth(
        this.add
          .text(-w / 2 + 38, firstRowY + i * rowH, opt.labelEn ? t(opt.label, opt.labelEn) : opt.label, menuTextStyle(20, 2))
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
      this.menuHits.push(hit);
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

    this.menuHint = smooth(
      this.add
        .text(
          0,
          h / 2 - 15,
                    t("[W/S] pilih \u00b7 [F] ok \u00b7 [Esc] batal", "[W/S] choose \u00b7 [F] ok \u00b7 [Esc] cancel"),
          menuTextStyle(13, 2)
        )
        .setOrigin(0.5, 0.5)
        .setColor("#c9d4e2")
    );
    items.push(this.menuHint);

    // Area sentuh luar pilihan: sentuh di sini untuk keluar dari menu.
    // (Backdrop di belakang panel; pointerdown di pilihan terekam duluan.)
    this.menuBackdrop = this.add
      .rectangle(0, 0, 4000, 4000, 0x000000, 0)
      .setOrigin(0.5, 0.5)
      .setInteractive();
    this.menuBackdrop.on("pointerdown", () => {
      touchInput.busOutsidePressed = true;
    });
    items.unshift(this.menuBackdrop);

    // Taruh agak ke kanan bis supaya panel tidak terpotong tepi kiri layar.
    this.menu = this.add
      .container(BUS_INTERACT_X + 120, this.groundY - 175, items)
      .setDepth(20)
      .setVisible(false);

    this.refreshMenuSelection();
  }

  private openMenu(): void {
    if (!this.menu) return;
    // Bangun ulang tiap kali dibuka: progres bisa berubah sejak scene luar
    // pertama dibuat (misal berita meteor baru ditonton di kamar).
    if (!this.place.bus) return;
    this.buildMenu(this.place.bus);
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
    this.menuHint.setText(t("[W/S] pilih \u00b7 [F] ok \u00b7 [Esc] batal", "[W/S] choose \u00b7 [F] ok \u00b7 [Esc] cancel"));
  }

  private refreshMenuSelection(): void {
    const firstRowY = -menuHeight(this.menuOptions.length) / 2 + 46;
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
    const count = this.menuOptions.length;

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
      if (i >= 0 && i < this.menuOptions.length) {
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
      // React juga menangkap Esc yang sama dan membuka pause; keduanya
      // hanya menyetel flag yang sama.
      this.closeMenu();
      this.game.events.emit("ftrman:open-pause");
    }
  }

  private selectMenuOption(): void {
    const opt = this.menuOptions[this.menuIndex];
    if (!opt) return;
    if (opt.cancel) {
      this.closeMenu();
      return;
    }
    if (opt.targetScene) {
      this.closeMenu();
      this.goTo(opt.targetScene);
    } else {
      // Dummy: rute belum ada.
      this.menuHint.setText(t("coming soon", "coming soon"));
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
