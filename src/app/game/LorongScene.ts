// Scene lorong sekolah: koridor dalam gedung dengan papan mading.
// Di mading ada 3 gambar sekolah; dekat gambar + tekan F untuk membuka
// situs sekolahnya (SD AMWA, Al-Araf, Kodein). Di ujung kiri ada pintu
// untuk kembali ke halaman sekolah (scene "Sekolah").
//
// Lorong digambar langsung dengan graphics (bukan file gambar) supaya
// mading dan kartu sekolah bisa diatur posisinya di sini.

import Phaser from "phaser";
import { touchInput } from "./touchInput";
import { updateFootsteps } from "./footsteps";
import { playSceneMusic } from "./music";
import { t } from "../lang";

// Tampilan dalam ruangan: kamera normal, karakter lebih besar.
const ZOOM = 1;

const WORLD_W = 820;
const WORLD_H = 270;
// Garis lantai tempat kaki berpijak.
const GROUND_Y = 236;

const PLAYER_SCALE = 0.95;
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

// Pintu keluar di ujung kiri lorong.
const EXIT_X = 92;
const EXIT_RADIUS = 56;

// Papan mading di dinding tengah.
const BOARD_X = 318;
const BOARD_Y = 22;
const BOARD_W = 324;
const BOARD_H = 132;

// Satu kartu = satu sekolah di mading.
const CARD_PHOTO = 68;
const CARD_CY = 100;
const CARD_LABEL_Y = 142;

type SchoolCard = {
  x: number;
  title: string;
  note: string;
  url?: string;
};

const CARDS: SchoolCard[] = [
  {
    x: BOARD_X + 62,
    title: "SD AMWA",
    note: "sekolah dasar",
  },
  {
    x: BOARD_X + 162,
    title: "SMP Al-Araf",
    note: "web.alaraf-indonesia.sch.id",
    url: "https://web.alaraf-indonesia.sch.id/",
  },
  {
    x: BOARD_X + 262,
    title: "SMA Kodein",
    note: "kodein.sch.id",
    url: "https://kodein.sch.id/",
  },
];

const CARD_KEYS = ["mading-amwa", "mading-araf", "mading-kodein"];
// Versi persegi (potong tengah 256x256) supaya foto mading rapi.
const CARD_PATHS = [
  "/images/mading-amwa.jpg",
  "/images/mading-araf.jpg",
  "/images/mading-kodein.jpg",
];

const CARD_RADIUS = 54;

function textStyle(
  size: number,
  strokeThickness = 3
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

function smooth<T extends Phaser.GameObjects.Text>(text: T): T {
  text.setResolution(6);
  text.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return text;
}

export default class LorongScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Image;
  private playerSheet = PLAYER_KEY_WALK_RIGHT;
  private facingLeft = false;
  private lastPuffAt = 0;
  private leaving = false;
  private spawnX?: number;
  private prompt!: Phaser.GameObjects.Container;
  private promptLabel!: Phaser.GameObjects.Text;
  private highlight!: Phaser.GameObjects.Graphics;
  private selected = -1;
  private infoPanel?: Phaser.GameObjects.Container;
  private infoTimer?: Phaser.Time.TimerEvent;
  private infoOpen = false;

  constructor() {
    super("Lorong");
  }

  init(data?: { spawnX?: number }): void {
    this.spawnX = data?.spawnX;
  }

  preload(): void {
    CARD_KEYS.forEach((key, i) => {
      if (!this.textures.exists(key)) {
        this.load.image(key, CARD_PATHS[i]);
      }
    });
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
    this.selected = -1;
    this.infoOpen = false;
    this.infoPanel = undefined;

    playSceneMusic("Lorong");
    this.drawCorridor();
    this.drawBoard();

    if (!this.textures.exists("lorong-shadow")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0x000000, 0.3);
      g.fillEllipse(16, 4, 32, 8);
      g.generateTexture("lorong-shadow", 32, 8);
      g.destroy();
    }
    if (!this.textures.exists("lorong-dust")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0xffe0a3, 1);
      g.fillRect(0, 0, 2, 2);
      g.generateTexture("lorong-dust", 2, 2);
      g.destroy();
    }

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

    // --- Karakter: masuk dari pintu kiri, menghadap kanan ---
    const startX = this.spawnX ?? EXIT_X + 40;
    this.facingLeft = false;
    this.playerSheet = PLAYER_KEY_WALK_RIGHT;
    this.shadow = this.add
      .image(startX, GROUND_Y + 2, "lorong-shadow")
      .setOrigin(0.5, 0.5)
      .setScale(1.3, 1.05)
      .setDepth(5);
    this.player = this.add
      .sprite(startX, GROUND_Y, PLAYER_KEY_WALK_RIGHT, 0)
      .setOrigin(0.5, 1)
      .setScale(PLAYER_SCALE)
      .setDepth(6);

    // --- Sorotan kartu yang sedang dekat ---
    this.highlight = this.add.graphics().setDepth(3).setVisible(false);
    this.highlight.lineStyle(3, 0xffd08a, 1);
    this.highlight.strokeRoundedRect(
      -CARD_PHOTO / 2 - 6,
      -CARD_PHOTO / 2 - 6,
      CARD_PHOTO + 12,
      CARD_PHOTO + 12,
      4
    );

    this.promptLabel = smooth(
      this.add.text(0, 0, "", textStyle(13, 3)).setOrigin(0.5, 0.5)
    );
    const keyHint = smooth(
      this.add
        .text(0, 16, "[F]", textStyle(11, 3))
        .setOrigin(0.5, 0.5)
        .setColor("#ffd08a")
    );
    this.prompt = this.add
      .container(startX, GROUND_Y - 92, [this.promptLabel, keyHint])
      .setDepth(10)
      .setVisible(false);

    // --- Input ---
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey("A", false);
    this.keyD = this.input.keyboard!.addKey("D", false);
    this.keyF = this.input.keyboard!.addKey("F", false);
    this.keyShift = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.SHIFT,
      false
    );
    this.keyEsc = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.ESC,
      false
    );

    // Esc dari overlay (pause) menutup panel info dulu.
    const onClose = () => {
      if (this.infoOpen) this.closeInfo();
    };
    this.game.events.on("ftrman:close-bus-menu", onClose);

    // Tab situs sekolah dibuka di tab baru. Saat user kembali ke sini,
    // panel info harus ditutup supaya karakter bisa jalan lagi.
    const onWindowAway = () => {
      if (this.infoOpen) this.closeInfo();
    };
    window.addEventListener("blur", onWindowAway);
    document.addEventListener("visibilitychange", onWindowAway);
    this.events.on(Phaser.Scenes.Events.RESUME, onWindowAway);
    this.events.on(Phaser.Scenes.Events.WAKE, onWindowAway);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off("ftrman:close-bus-menu", onClose);
      window.removeEventListener("blur", onWindowAway);
      document.removeEventListener("visibilitychange", onWindowAway);
      this.events.off(Phaser.Scenes.Events.RESUME, onWindowAway);
      this.events.off(Phaser.Scenes.Events.WAKE, onWindowAway);
      if (this.infoTimer) {
        this.infoTimer.remove(false);
        this.infoTimer = undefined;
      }
    });

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.setZoom(ZOOM);
    cam.setRoundPixels(true);
    cam.startFollow(this.player, true, 0.12, 0);
    cam.fadeIn(280, 0, 0, 0);
  }

  // --- Latar lorong: plafon, dinding, lantai, lampu, pintu ---
  private drawCorridor(): void {
    const g = this.add.graphics().setDepth(0);

    // Plafon.
    g.fillStyle(0x39424f, 1);
    g.fillRect(0, 0, WORLD_W, 30);
    g.fillStyle(0x525c6b, 1);
    g.fillRect(0, 30, WORLD_W, 4);

    // Dinding belakang.
    g.fillStyle(0xe6e1d5, 1);
    g.fillRect(0, 34, WORLD_W, 166);
    g.lineStyle(1, 0xd3ccbc, 1);
    for (let x = 82; x < WORLD_W; x += 82) {
      g.lineBetween(x, 34, x, 150);
    }

    // Panel bawah dinding (agak gelap) + alas lantai.
    g.fillStyle(0x8d9aa8, 1);
    g.fillRect(0, 150, WORLD_W, 50);
    g.fillStyle(0x76838f, 1);
    g.fillRect(0, 146, WORLD_W, 4);
    g.fillStyle(0x5d6a76, 1);
    g.fillRect(0, 196, WORLD_W, 4);

    // Lantai.
    g.fillStyle(0xbf9a76, 1);
    g.fillRect(0, 200, WORLD_W, WORLD_H - 200);
    g.lineStyle(1, 0xa9845f, 1);
    for (let x = 0; x < WORLD_W; x += 60) {
      g.lineBetween(x, 200, x + 18, WORLD_H);
    }
    g.lineBetween(0, 218, WORLD_W, 218);
    g.lineBetween(0, 242, WORLD_W, 242);

    // Lampu plafon.
    [120, 340, 560, 780].forEach((x) => {
      g.fillStyle(0xfff3cf, 0.14);
      g.fillEllipse(x, 24, 120, 46);
      g.fillStyle(0xfff3cf, 0.95);
      g.fillEllipse(x, 26, 54, 9);
      g.fillStyle(0xfff3cf, 0.1);
      g.fillRect(x - 26, 30, 52, 190);
    });

    // Pintu kiri (keluar) dan pintu kanan (dekorasi).
    const drawDoor = (x: number) => {
      g.fillStyle(0x7a5539, 1);
      g.fillRoundedRect(x - 26, 104, 52, 92, 4);
      g.fillStyle(0x9a6f4c, 1);
      g.fillRoundedRect(x - 21, 110, 42, 80, 3);
      g.fillStyle(0x6b8aa6, 1);
      g.fillRoundedRect(x - 15, 118, 30, 28, 3);
      g.fillStyle(0xffd08a, 1);
      g.fillCircle(x + 15, 156, 2.5);
      // alas kaki
      g.fillStyle(0x8f7457, 0.7);
      g.fillEllipse(x, 208, 74, 14);
    };
    drawDoor(EXIT_X);
    drawDoor(760);

    // Tanaman pot di dekat pintu keluar.
    const plant = (x: number) => {
      g.fillStyle(0xa8663f, 1);
      g.fillRect(x - 9, 178, 18, 20);
      g.fillStyle(0x3f8a4a, 1);
      g.fillCircle(x, 168, 12);
      g.fillCircle(x - 10, 174, 9);
      g.fillCircle(x + 10, 174, 9);
      g.fillStyle(0x2f6e39, 1);
      g.fillCircle(x - 5, 158, 8);
    };
    plant(140);
    plant(716);
  }

  // --- Papan mading + 3 kartu sekolah ---
  private drawBoard(): void {
    const g = this.add.graphics().setDepth(1);

    // Papan gabus dengan bingkai kayu.
    g.fillStyle(0x7a5433, 1);
    g.fillRoundedRect(BOARD_X - 6, BOARD_Y - 6, BOARD_W + 12, BOARD_H + 12, 8);
    g.fillStyle(0xc9a06a, 1);
    g.fillRoundedRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H, 5);

    // Judul mading.
    smooth(
      this.add
        .text(
          BOARD_X + BOARD_W / 2,
          BOARD_Y + 16,
          t("MADING SEKOLAH", "SCHOOL BOARD"),
          { ...textStyle(13, 0), color: "#4a3320", stroke: "#4a3320" }
        )
        .setOrigin(0.5, 0.5)
    ).setDepth(2);
    g.lineStyle(1, 0x8a6a45, 1);
    g.lineBetween(
      BOARD_X + 70,
      BOARD_Y + 28,
      BOARD_X + BOARD_W - 70,
      BOARD_Y + 28
    );

    CARDS.forEach((card, i) => {
      const key = CARD_KEYS[i];

      // Bingkai kertas putih di papan.
      g.fillStyle(0xfdf9f0, 1);
      g.fillRoundedRect(
        card.x - CARD_PHOTO / 2 - 4,
        CARD_CY - CARD_PHOTO / 2 - 4,
        CARD_PHOTO + 8,
        CARD_PHOTO + 8,
        3
      );
      g.lineStyle(1, 0x9a8a72, 1);
      g.strokeRoundedRect(
        card.x - CARD_PHOTO / 2 - 4,
        CARD_CY - CARD_PHOTO / 2 - 4,
        CARD_PHOTO + 8,
        CARD_PHOTO + 8,
        3
      );

      if (this.textures.exists(key)) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);

      // Foto di dalam bingkai (sudah persegi, jadi tinggal diskalakan).
      const photo = this.add
        .image(card.x, CARD_CY, key)
        .setDepth(2)
        .setDisplaySize(CARD_PHOTO, CARD_PHOTO);

      // Label nama sekolah.
      smooth(
        this.add
          .text(card.x, CARD_LABEL_Y, card.title, {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontStyle: "bold",
            fontSize: "11px",
            color: "#3c2a17",
          })
          .setOrigin(0.5, 0.5)
      ).setDepth(2);

      // Sentuh/klik foto = buka sekolah itu (untuk HP).
      photo
        .setInteractive({ useHandCursor: true })
        .on("pointerdown", () => {
          if (this.infoOpen || this.leaving) return;
          this.openSchool(i);
        });
    });
  }

  update(_time: number, delta: number): void {
    if (this.leaving) return;

    if (this.infoOpen) {
      const wantsMove =
        this.cursors.left.isDown ||
        this.cursors.right.isDown ||
        this.keyA.isDown ||
        this.keyD.isDown ||
        touchInput.left ||
        touchInput.right;
      if (
        wantsMove ||
        Phaser.Input.Keyboard.JustDown(this.keyF) ||
        Phaser.Input.Keyboard.JustDown(this.keyEsc) ||
        touchInput.interactPressed
      ) {
        if (touchInput.interactPressed) touchInput.interactPressed = false;
        this.closeInfo();
      }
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
    const speed = running ? 0.19 : 0.045;
    updateFootsteps(moving, running);

    if (moving) this.facingLeft = left;

    if (moving) {
      const nextX = Phaser.Math.Clamp(
        this.player.x + (right ? speed : -speed) * delta,
        24,
        WORLD_W - 24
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
      } else {
        this.player.stop();
        this.playerSheet = this.facingLeft
          ? PLAYER_KEY_WALK_LEFT
          : PLAYER_KEY_WALK_RIGHT;
        this.player.setTexture(this.playerSheet, 0);
      }

      if (stepped && running && this.time.now - this.lastPuffAt > 90) {
        this.lastPuffAt = this.time.now;
        const back = right ? -8 : 8;
        const puff = this.add
          .image(this.player.x + back, GROUND_Y - 2, "lorong-dust")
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
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
      this.lastPuffAt = 0;
    }

    this.shadow.x = this.player.x;
    this.shadow.y = GROUND_Y + 2;

    // --- Pilih target interaksi: kartu terdekat atau pintu keluar ---
    const nearExit = Math.abs(this.player.x - EXIT_X) <= EXIT_RADIUS;
    let cardIndex = -1;
    let bestDist = CARD_RADIUS;
    CARDS.forEach((card, i) => {
      const d = Math.abs(this.player.x - card.x);
      if (d <= bestDist) {
        bestDist = d;
        cardIndex = i;
      }
    });

    this.selected = nearExit ? -1 : cardIndex;

    if (this.selected >= 0) {
      this.highlight.setVisible(true);
      this.highlight.x = CARDS[this.selected].x;
      this.highlight.y = CARD_CY;
    } else {
      this.highlight.setVisible(false);
    }

    const showPrompt = nearExit || this.selected >= 0;
    this.prompt.setVisible(showPrompt);
    if (showPrompt) {
      this.prompt.x = this.player.x;
      this.prompt.y = GROUND_Y - 92 + Math.sin(this.time.now / 260) * 3;
      this.promptLabel.setText(
        nearExit
          ? t("keluar lorong", "leave the hall")
          : CARDS[this.selected].url
            ? t("buka situs sekolah", "open school site")
            : t("lihat sekolah", "view school")
      );
    }

    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      touchInput.interactPressed
    ) {
      touchInput.interactPressed = false;
      if (nearExit) {
        this.goTo("Sekolah", 360);
      } else if (this.selected >= 0) {
        this.openSchool(this.selected);
      }
    }
  }

  private openSchool(index: number): void {
    const card = CARDS[index];
    if (!card) return;
    if (card.url) {
      window.open(card.url, "_blank", "noopener,noreferrer");
      this.showInfo(`\u2197 ${card.title}`);
      return;
    }
    this.showInfo(card.title, card.note);
  }

  private showInfo(title: string, note?: string): void {
    this.closeInfo();
    this.infoOpen = true;
    this.player.stop();
    this.player.setTexture(this.playerSheet, 0);

    const items: Phaser.GameObjects.GameObject[] = [];
    const panel = this.add.graphics();
    panel.fillStyle(0x0b1220, 0.94);
    panel.fillRoundedRect(-120, -34, 240, 68, 8);
    panel.lineStyle(2, 0xffd08a, 0.9);
    panel.strokeRoundedRect(-120, -34, 240, 68, 8);
    items.push(panel);
    items.push(
      smooth(
        this.add
          .text(0, -14, title, {
            ...textStyle(16, 2),
            color: "#ffd08a",
          })
          .setOrigin(0.5, 0.5)
      )
    );
    items.push(
      smooth(
        this.add
          .text(0, 10, note ?? t("buka di tab baru", "opened in a new tab"), {
            ...textStyle(11, 2),
            color: "#c9d4e2",
            fontStyle: "normal",
          })
          .setOrigin(0.5, 0.5)
      )
    );

    // Petunjuk menutup panel (penting untuk pemain keyboard maupun HP).
    items.push(
      smooth(
        this.add
          .text(0, 25, t("[F] tutup", "[F] close"), {
            ...textStyle(10, 2),
            color: "#ffd08a",
          })
          .setOrigin(0.5, 0.5)
      )
    );

    this.infoPanel = this.add
      .container(this.player.x, GROUND_Y - 110, items)
      .setDepth(20)
      .setAlpha(0);
    this.tweens.add({ targets: this.infoPanel, alpha: 1, duration: 120 });
    this.game.events.emit("ftrman:bus-menu", true);
    this.prompt.setVisible(false);

    // Panel menutup sendiri sebentar kemudian, jadi kontrol tidak terkunci.
    if (this.infoTimer) this.infoTimer.remove(false);
    this.infoTimer = this.time.delayedCall(2600, () => this.closeInfo());
  }

  private closeInfo(): void {
    if (!this.infoOpen) return;
    this.infoOpen = false;
    if (this.infoTimer) {
      this.infoTimer.remove(false);
      this.infoTimer = undefined;
    }
    this.infoPanel?.destroy();
    this.infoPanel = undefined;
    this.game.events.emit("ftrman:bus-menu", false);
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
