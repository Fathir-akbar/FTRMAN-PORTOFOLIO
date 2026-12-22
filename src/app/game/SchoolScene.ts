// Scene sekolah: halaman sekolah KODEIN dengan lapangan basket di depan
// gedung (gambar latar KODEINschool.png, dipakai apa adanya).
//
// Pemain turun dari bis yang menghadap ke kiri di tepi kanan sekolah,
// lalu bebas jalan di halaman. Balik ke rumah: dekati bis + tekan F ->
// pertanyaan "mau kembali ke rumah?" dengan pilihan "ya" / "tidak"
// (sama seperti scene kota).

import Phaser from "phaser";
import { touchInput } from "./touchInput";
import { updateFootsteps } from "./footsteps";
import { playSceneMusic } from "./music";
import { t } from "../lang";

// Kamera jauh seperti scene luar lain: karakter kecil, latar luas.
const ZOOM = 0.8;

// Latar gambar 1670x942 (rasio ±1.773), ditampilkan selebar dunia.
const BG_PATH = "/images/KODEINschool.png";
const WORLD_W = 720;
const WORLD_H = Math.round((WORLD_W * 942) / 1670); // ±406
// Garis trotoar tempat kaki berpijak (jalur merah muda di bawah aspal).
const GROUND_Y = 328;
const FEET_Y = GROUND_Y + 4;
const SHADOW_Y = GROUND_Y + 5;

// Bis di tepi kanan agak keluar tepi, menghadap ke kiri (sama seperti
// halte di depan rumah / kota). Skala dikecilkan supaya sepadan dengan
// gambar sekolah yang selebar satu layar.
const BUS_X = WORLD_W + 10;
const BUS_SCALE = 0.66;
const BUS_INTERACT_X = WORLD_W - 165;
const BUS_Y = GROUND_Y + 48; // bawah bis tetap di y = 376
const BUS_DEPTH = 9;
const BUS_INTERACT_RADIUS = 90;

// Pintu masuk gedung di tengah gambar (menuju lorong + mading sekolah).
const DOOR_X = 362;
const DOOR_RADIUS = 78;

const PLAYER_SCALE = 0.62;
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

const MENU_W = 260;
const MENU_ROW_H = 28;
const menuHeight = (count: number) => 62 + count * MENU_ROW_H;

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

// Teks UI halus (LINEAR) supaya tidak terlihat kotak-kotak walau pixelArt.
function smooth<T extends Phaser.GameObjects.Text>(text: T): T {
  text.setResolution(6);
  text.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return text;
}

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

export default class SchoolScene extends Phaser.Scene {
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
  private playerSheet = PLAYER_KEY_WALK_RIGHT;
  private facingLeft = true;
  private lastPuffAt = 0;
  private leaving = false;
  private spawnX?: number;
  private busPrompt!: Phaser.GameObjects.Container;
  private doorPrompt!: Phaser.GameObjects.Container;
  private menu?: Phaser.GameObjects.Container;
  private menuOpen = false;
  private menuIndex = 0;
  private menuRows: Phaser.GameObjects.Text[] = [];
  private menuCursor!: Phaser.GameObjects.Text;
  private menuBackdrop?: Phaser.GameObjects.Rectangle;
  private closeBusMenuHandler?: () => void;

  constructor() {
    super("Sekolah");
  }

  init(data?: { spawnX?: number }): void {
    this.spawnX = data?.spawnX;
  }

  preload(): void {
    if (!this.textures.exists("school-bg")) {
      this.load.image("school-bg", BG_PATH);
    }
    if (!this.textures.exists("bus-sprite")) {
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

    playSceneMusic("Sekolah");

    // --- Latar sekolah (gambar utuh, halus) ---
    this.textures.get("school-bg").setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.add
      .image(0, 0, "school-bg")
      .setOrigin(0, 0)
      .setDisplaySize(WORLD_W, WORLD_H)
      .setDepth(0);

    // Bayangan dan debu (sekali saja, global).
    if (!this.textures.exists("school-shadow")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0x000000, 0.3);
      g.fillEllipse(16, 4, 32, 8);
      g.generateTexture("school-shadow", 32, 8);
      g.destroy();
    }
    if (!this.textures.exists("school-dust")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0xffe0a3, 1);
      g.fillRect(0, 0, 2, 2);
      g.generateTexture("school-dust", 2, 2);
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

    // --- Bis menghadap kiri di tepi kanan sekolah ---
    this.add
      .image(BUS_X, BUS_Y, "bus-sprite")
      .setOrigin(0.5, 1)
      .setScale(BUS_SCALE)
      .setFlipX(true)
      .setDepth(BUS_DEPTH);

    // --- Karakter pemain: baru turun dari bis di kanan, menghadap kiri ---
    const startX = this.spawnX ?? BUS_INTERACT_X - 20;
    this.facingLeft = true;
    this.playerSheet = PLAYER_KEY_WALK_LEFT;
    this.shadow = this.add
      .image(startX, SHADOW_Y, "school-shadow")
      .setOrigin(0.5, 0.5)
      .setScale(0.85, 0.7)
      .setDepth(5);
    this.player = this.add
      .sprite(startX, FEET_Y, PLAYER_KEY_WALK_LEFT, 0)
      .setOrigin(0.5, 1)
      .setScale(PLAYER_SCALE)
      .setDepth(6);

    // Esc di overlay menyuruh menu bis ditutup, lalu React membuka pause.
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

    this.busPrompt = this.buildBusPrompt();
    this.doorPrompt = this.buildDoorPrompt();
    this.buildMenu();

    // --- Kamera jauh, mengikuti karakter di halaman sekolah ---
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.setZoom(ZOOM);
    cam.setRoundPixels(true);
    cam.startFollow(this.player, true, 0.12, 0);
    cam.centerOn(this.player.x, WORLD_H / 2);
    cam.fadeIn(320, 0, 0, 0);
  }

  update(_time: number, delta: number): void {
    if (this.leaving) return;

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
    updateFootsteps(moving, running);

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
          .image(this.player.x + back, FEET_Y - 1, "school-dust")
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
    this.shadow.y = SHADOW_Y;

    // --- Petunjuk bis dan pintu masuk sekolah ---
    const nearBus =
      Math.abs(this.player.x - BUS_INTERACT_X) <= BUS_INTERACT_RADIUS;
    const nearDoor =
      !nearBus && Math.abs(this.player.x - DOOR_X) <= DOOR_RADIUS;
    this.busPrompt.setVisible(nearBus);
    if (nearBus) this.busPrompt.y = GROUND_Y - 95 + this.bob();
    this.doorPrompt.setVisible(nearDoor);
    if (nearDoor) this.doorPrompt.y = GROUND_Y - 95 + this.bob();

    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      touchInput.interactPressed
    ) {
      touchInput.interactPressed = false;
      if (nearBus) this.openMenu();
      else if (nearDoor) this.goTo("Lorong", DOOR_X);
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
      .container(BUS_INTERACT_X, GROUND_Y - 95, [label, key])
      .setDepth(10)
      .setVisible(false);
  }

  // Petunjuk masuk gedung sekolah (pintu tengah gambar).
  private buildDoorPrompt(): Phaser.GameObjects.Container {
    const label = smooth(
      this.add
        .text(0, 0, t("masuk sekolah", "enter school"), textStyle(18, 3))
        .setOrigin(0.5, 0.5)
    );
    const key = smooth(
      this.add
        .text(0, 18, "[F]", textStyle(13, 3))
        .setOrigin(0.5, 0.5)
        .setColor("#ffd08a")
    );
    return this.add
      .container(DOOR_X, GROUND_Y - 95, [label, key])
      .setDepth(10)
      .setVisible(false);
  }

  // Panel pertanyaan "mau kembali ke rumah?" dengan pilihan ya / tidak.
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
      // "tidak": tetap di sekolah, jalan lagi.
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
