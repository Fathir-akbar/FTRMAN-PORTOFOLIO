// Scene "ruangan lab": setelah "lanjutkan?" di ujung gua, pemain masuk ke
// laboratorium. Ada 3 ruangan yang bisa dijelajahi (kiri <-> kanan):
//   ruangan 1 (ruanganlab1.png) -> ruangan 2 (ruanganlab2.png) -> ruangan 3
//   (ruanganlab3.png).
// Di ruangan 2 ada tengkorak: dekat ujung kanan muncul 2 opsi kecil,
// "ruangan lab" (lanjut ke ruangan 3) dan "tengkorak?" (dialog dengan F4).
// Ruangan 3 bisa kembali ke ruangan 2 lewat ujung kiri.
// Di ujung kanan ruangan 3 ada "lanjutkan?" yang memicu layar "bersambung"
// lalu kembali ke kamar.

import Phaser from "phaser";
import { t } from "../lang";
import { type Typewriter, typeText } from "./typewriter";
import { createSkipUi, type SkipUi } from "./dialogSkip";
import { markLabCutsceneDone } from "./progress";
import { touchInput } from "./touchInput";
import { updateFootsteps } from "./footsteps";
import { playSceneMusic } from "./music";

const GAME_W = 480;
const GAME_H = 270;

type RoomDef = {
  key: string;
  path: string;
  // Posisi garis lantai (pas di kaki karakter), rasio dari tinggi gambar.
  groundRatio: number;
  // Posisi awal pemain saat masuk ruangan ini.
  startX: number;
};

const ROOMS: RoomDef[] = [
  { key: "ruangan-lab1", path: "/images/ruanganlab1.png", groundRatio: 0.8, startX: 70 },
  { key: "ruangan-lab2", path: "/images/ruanganlab2.png", groundRatio: 0.735, startX: 44 },
  { key: "ruangan-lab3", path: "/images/ruanganlab3.png", groundRatio: 0.76, startX: 44 },
];

// Batas kiri/kanan jalan pemain.
const WALK_MIN_X = 28;
const WALK_MAX_X = GAME_W - 28;

// Spritesheet karakter berpedang (sama seperti di gua): 6 frame, 140x140.
// Satu lembar untuk jalan, satu untuk lari; arah kiri pakai flipX.
const SWORD_FRAME_W = 140;
const SWORD_FRAME_H = 140;
const SWORD_FRAME_COUNT = 6;
const SWORD_WALK_KEY = "ftrman-sword-walk";
const SWORD_RUN_KEY = "ftrman-sword-run";
// Skala supaya tinggi karakter berpedang sepadan dengan karakter biasa.
const PLAYER_SCALE = 0.6;

type Speaker = "ftrman" | "f4";

type StoryLine = {
  speaker: Speaker;
  text: string;
  textEn: string;
};

const STORY: StoryLine[] = [
  { speaker: "ftrman", text: "ruangan ini...", textEn: "this room..." },
  { speaker: "f4", text: "yah.. sesuai pikiran kamu", textEn: "yeah.. just like you thought" },
  { speaker: "ftrman", text: "tunggu.. kau bisa membaca pikiran ku???", textEn: "wait.. can you read my mind???" },
  { speaker: "f4", text: "yah, biasanya seperti itu", textEn: "yeah, usually like that" },
  { speaker: "f4", text: "dan...", textEn: "and..." },
  { speaker: "f4", text: "ini adalah laboratorium para zombi itu muncul", textEn: "this is the laboratory where those zombies came from" },
];

const SKELETON_STORY: StoryLine[] = [
  { speaker: "f4", text: "ini...", textEn: "this..." },
  { speaker: "ftrman", text: "apa dia...", textEn: "what is it..." },
  { speaker: "f4", text: "yah dia salah satu staf disini", textEn: "yeah, they were one of the staff here" },
  { speaker: "f4", text: "aku mengecek dari sisa dna nya", textEn: "i checked from the remaining dna" },
  { speaker: "ftrman", text: "hebat..", textEn: "amazing.." },
];

function crisp<T extends Phaser.GameObjects.Text>(text: T): T {
  text.setResolution(8);
  text.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return text;
}

function setSmoothCanvas(on: boolean): void {
  const host = document.querySelector(".game-overlay-host");
  if (!host) return;
  host.classList.toggle("is-smooth", on);
}

const PORTRAIT_F4 = "f4-portrait";
const PORTRAIT_FTRMAN = "ftrman-action";
const PORTRAIT_H = 72;

function buildF4Portrait(scene: Phaser.Scene): void {
  if (scene.textures.exists(PORTRAIT_F4)) return;
  const size = 160;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const bg = ctx.createRadialGradient(80, 80, 10, 80, 80, 90);
  bg.addColorStop(0, "#1b2b3a");
  bg.addColorStop(1, "#080c14");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#8fe7ff";
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(80, 80, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(80, 80, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#dff6ff";
  ctx.font = "bold 54px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("F4", 80, 76);
  ctx.fillStyle = "#8fe7ff";
  [6, 12, 8, 14, 9].forEach((h, i) => {
    ctx.fillRect(56 + i * 12, 112 - h, 5, h * 2 * 0.5);
  });
  scene.textures.addCanvas(PORTRAIT_F4, canvas)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

const BOX_X = 10;
const BOX_W = GAME_W - 20;
const BOX_H = 66;
const BOX_Y = GAME_H - 76;

// Menu kecil di ujung kanan ruangan 2 (2 opsi).
const MENU_X = 342;
const MENU_Y = 116;
const MENU_W = 130;
const MENU_H = 42;
const MENU_ROW_H = 16;

export default class LabScene extends Phaser.Scene {
  private room = 0;
  private spawnX = 70;
  private playIntro = true;
  private groundY = 0;

  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Image;
  private facingLeft = false;
  private leaving = false;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyEnter!: Phaser.Input.Keyboard.Key;

  // Dialog
  private dialog?: Phaser.GameObjects.Container;
  private typer?: Typewriter;
  private skipUi?: SkipUi;
  private dialogLines: StoryLine[] = [];
  private lineIndex = 0;
  private lineShownAt = 0;
  private interactBlockedUntil = 0;

  // Ending
  private ending = false;

  // Prompt tepi ruangan
  private rightPrompt!: Phaser.GameObjects.Container;
  private rightPromptLabel!: Phaser.GameObjects.Text;
  private leftPrompt!: Phaser.GameObjects.Container;
  private leftPromptLabel!: Phaser.GameObjects.Text;

  // Menu opsi ruangan 2
  private menu!: Phaser.GameObjects.Container;
  private menuRows: Phaser.GameObjects.Text[] = [];
  private menuCursor!: Phaser.GameObjects.Text;
  private menuIndex = 0;

  constructor() {
    super("LabScene");
  }

  init(data?: { room?: number; spawnX?: number; playIntro?: boolean }): void {
    this.room = Phaser.Math.Clamp(data?.room ?? 0, 0, ROOMS.length - 1);
    this.spawnX = data?.spawnX ?? ROOMS[this.room].startX;
    this.playIntro = data?.playIntro ?? this.room === 0;
  }

  preload(): void {
    for (const room of ROOMS) {
      if (!this.textures.exists(room.key)) {
        this.load.image(room.key, room.path);
      }
    }
    if (!this.textures.exists(PORTRAIT_FTRMAN)) {
      this.load.image(PORTRAIT_FTRMAN, "/images/FTRMAN-action.png");
    }
    if (!this.textures.exists(SWORD_WALK_KEY)) {
      this.load.spritesheet(
        SWORD_WALK_KEY,
        "/images/ftrmanswordwalk.png?v=4",
        { frameWidth: SWORD_FRAME_W, frameHeight: SWORD_FRAME_H }
      );
    }
    if (!this.textures.exists(SWORD_RUN_KEY)) {
      this.load.spritesheet(
        SWORD_RUN_KEY,
        "/images/ftrmanswordrun.png?v=4",
        { frameWidth: SWORD_FRAME_W, frameHeight: SWORD_FRAME_H }
      );
    }
  }

  create(): void {
    this.leaving = false;
    this.ending = false;
    this.dialog = undefined;
    this.typer = undefined;
    this.skipUi = undefined;
    this.dialogLines = [];
    this.lineIndex = 0;
    this.lineShownAt = 0;
    this.interactBlockedUntil = 0;
    playSceneMusic("LabScene");
    this.menuIndex = 0;
    this.facingLeft = false;

    setSmoothCanvas(true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setSmoothCanvas(false));

    this.cameras.main.setBackgroundColor("#000000");

    const def = ROOMS[this.room];
    const bg = this.add
      .image(0, 0, def.key)
      .setOrigin(0, 0)
      .setDisplaySize(GAME_W, GAME_H)
      .setDepth(0);
    bg.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.groundY = Math.round(GAME_H * def.groundRatio);

    buildF4Portrait(this);

    // Bayangan pemain
    if (!this.textures.exists("lab-shadow")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0x000000, 0.3);
      g.fillEllipse(16, 4, 32, 8);
      g.generateTexture("lab-shadow", 32, 8);
      g.destroy();
    }

    // Animasi jalan/lari berpedang (global; buat hanya kalau belum ada)
    const anims: Array<[string, string, number]> = [
      ["sword-walk", SWORD_WALK_KEY, 8],
      ["sword-run", SWORD_RUN_KEY, 14],
    ];
    for (const [key, sheet, frameRate] of anims) {
      if (this.anims.exists(key)) {
        // Lembar gambar beda (mis. sisa versi lama): buat ulang.
        const frameKey = this.anims.get(key)?.frames[0]?.textureKey;
        if (frameKey === sheet) continue;
        this.anims.remove(key);
      }
      if (!this.textures.exists(sheet)) continue;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(sheet, {
          start: 0,
          end: SWORD_FRAME_COUNT - 1,
        }),
        frameRate,
        repeat: -1,
      });
    }

    // Pemain (karakter berpedang)
    const startX = Phaser.Math.Clamp(this.spawnX, WALK_MIN_X, WALK_MAX_X);
    this.shadow = this.add
      .image(startX, this.groundY, "lab-shadow")
      .setOrigin(0.5, 0.5)
      .setScale(PLAYER_SCALE)
      .setDepth(4);
    this.player = this.add
      .sprite(startX, this.groundY, SWORD_WALK_KEY, 0)
      .setOrigin(0.5, 1)
      .setScale(PLAYER_SCALE)
      .setDepth(5);

    // Input
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey("A", false);
    this.keyD = this.input.keyboard!.addKey("D", false);
    this.keyW = this.input.keyboard!.addKey("W", false);
    this.keyS = this.input.keyboard!.addKey("S", false);
    this.keyF = this.input.keyboard!.addKey("F", false);
    this.keyShift = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.SHIFT,
      false
    );
    this.keySpace = this.input.keyboard!.addKey("SPACE", false);
    this.keyEnter = this.input.keyboard!.addKey("ENTER", false);

    // Prompt tepi ruangan
    this.rightPrompt = this.makePrompt(GAME_W - 62, this.groundY - 96, "lanjut", "continue");
    this.rightPromptLabel = this.rightPrompt.getData("label") as Phaser.GameObjects.Text;
    this.leftPrompt = this.makePrompt(62, this.groundY - 96, "kembali", "back");
    this.leftPromptLabel = this.leftPrompt.getData("label") as Phaser.GameObjects.Text;

    // Menu kecil ruangan 2
    this.buildMenu();

    // Klik layar: lanjut dialog
    this.add
      .zone(0, 0, GAME_W, GAME_H)
      .setOrigin(0, 0)
      .setDepth(1)
      .setInteractive()
      .on("pointerdown", () => {
        if (this.dialog && !this.skipUi?.isOpen()) this.advanceDialog();
      });

    this.cameras.main.fadeIn(300, 0, 0, 0);

    if (this.playIntro) {
      this.openDialog(STORY);
    }
  }

  private makePrompt(
    x: number,
    y: number,
    idText: string,
    enText: string
  ): Phaser.GameObjects.Container {
    const label = crisp(
      this.add
        .text(0, -7, t(idText, enText), {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontStyle: "bold",
          fontSize: "10px",
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 3,
        })
        .setOrigin(0.5, 0.5)
    );
    const keys = crisp(
      this.add
        .text(0, 8, "[F]", {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontStyle: "bold",
          fontSize: "9px",
          color: "#ffd08a",
          stroke: "#000000",
          strokeThickness: 2,
        })
        .setOrigin(0.5, 0.5)
    );
    const c = this.add.container(x, y, [label, keys]).setDepth(9).setVisible(false);
    c.setData("label", label);
    c.setData("idText", idText);
    c.setData("enText", enText);
    return c;
  }

  private buildMenu(): void {
    const items: Phaser.GameObjects.GameObject[] = [];
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.82);
    panel.fillRect(MENU_X, MENU_Y, MENU_W, MENU_H);
    panel.lineStyle(1, 0xffffff, 0.9);
    panel.strokeRect(MENU_X + 0.5, MENU_Y + 0.5, MENU_W - 1, MENU_H - 1);
    items.push(panel);

    const labels: Array<[string, string]> = [
      ["ruangan lab", "lab room"],
      ["tengkorak?", "skull?"],
    ];
    this.menuRows = [];
    labels.forEach(([idText, enText], i) => {
      const rowY = MENU_Y + 12 + i * MENU_ROW_H;
      const row = crisp(
        this.add
          .text(MENU_X + 18, rowY, t(idText, enText), {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontStyle: "bold",
            fontSize: "8px",
            color: "#ffffff",
          })
          .setOrigin(0, 0.5)
      );
      row.setData("idText", idText);
      row.setData("enText", enText);
      items.push(row);
      this.menuRows.push(row);

      const hit = this.add
        .rectangle(MENU_X + 2, MENU_Y + 4 + i * MENU_ROW_H, MENU_W - 4, MENU_ROW_H, 0xffffff, 0)
        .setOrigin(0, 0)
        .setInteractive({ useHandCursor: true });
      hit.on("pointerdown", () => {
        if (!this.menu.visible) return;
        this.menuIndex = i;
        this.refreshMenu();
        this.chooseMenu();
      });
      items.push(hit);
    });

    this.menuCursor = crisp(
      this.add
        .text(MENU_X + 7, MENU_Y + 12, "\u25b6", {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: "7px",
          color: "#ffd08a",
        })
        .setOrigin(0, 0.5)
    );
    items.push(this.menuCursor);

    this.menu = this.add.container(0, 0, items).setDepth(12).setVisible(false);
    this.refreshMenu();
  }

  private refreshMenu(): void {
    this.menuRows.forEach((row, i) => {
      row.setColor(i === this.menuIndex ? "#ffffff" : "#9fb0c0");
    });
    const active = this.menuRows[this.menuIndex];
    if (active) this.menuCursor.y = active.y;
  }

  update(_time: number, delta: number): void {
    if (this.leaving) return;

    // Dialog terbuka: pemain berhenti, tidak bisa interact apa pun.
    if (this.dialog) {
      this.stopPlayer();
      this.shadow.x = this.player.x;
      if (this.skipUi?.isOpen()) {
        this.skipUi.handleKeys();
        return;
      }
      if (
        Phaser.Input.Keyboard.JustDown(this.keyF) ||
        Phaser.Input.Keyboard.JustDown(this.keySpace) ||
        touchInput.interactPressed
      ) {
        touchInput.interactPressed = false;
        this.advanceDialog();
      }
      return;
    }

    if (this.ending) {
      this.stopPlayer();
      return;
    }

    // Jalan / lari
    const left = this.cursors.left.isDown || this.keyA.isDown || touchInput.left;
    const right = this.cursors.right.isDown || this.keyD.isDown || touchInput.right;
    const moving = left !== right;
    const running =
      moving &&
      (this.keyShift.isDown ||
        (this.facingLeft ? touchInput.runLeft : touchInput.runRight));
    const speed = running ? 0.24 : 0.09;
    updateFootsteps(moving, running);

    if (moving) {
      this.facingLeft = left;
      const nextX = Phaser.Math.Clamp(
        this.player.x + (right ? speed : -speed) * delta,
        WALK_MIN_X,
        WALK_MAX_X
      );
      const stepped = nextX !== this.player.x;
      this.player.x = nextX;
      this.player.setFlipX(this.facingLeft);
      if (stepped) {
        const animKey = running ? "sword-run" : "sword-walk";
        if (
          this.player.anims.currentAnim?.key !== animKey ||
          !this.player.anims.isPlaying
        ) {
          this.player.play(animKey, true);
        }
      } else {
        this.stopPlayer();
      }
    } else {
      this.stopPlayer();
    }
    this.shadow.x = this.player.x;

    const px = this.player.x;
    const bob = Math.sin(this.time.now / 180) * 1.2;
    const canInteract = this.time.now >= this.interactBlockedUntil;

    // Ruangan 2: menu 2 opsi muncul saat dekat ujung kanan.
    const menuNear = this.room === 1 && px >= 380;
    this.menu.setVisible(menuNear);
    if (menuNear) {
      if (
        Phaser.Input.Keyboard.JustDown(this.keyW) ||
        Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
        touchInput.upPressed
      ) {
        touchInput.upPressed = false;
        if (this.menuIndex > 0) {
          this.menuIndex--;
          this.refreshMenu();
        }
      }
      if (
        Phaser.Input.Keyboard.JustDown(this.keyS) ||
        Phaser.Input.Keyboard.JustDown(this.cursors.down) ||
        touchInput.downPressed
      ) {
        touchInput.downPressed = false;
        if (this.menuIndex < this.menuRows.length - 1) {
          this.menuIndex++;
          this.refreshMenu();
        }
      }
      if (
        canInteract &&
        (Phaser.Input.Keyboard.JustDown(this.keyF) ||
          Phaser.Input.Keyboard.JustDown(this.keySpace) ||
          Phaser.Input.Keyboard.JustDown(this.keyEnter) ||
          touchInput.interactPressed)
      ) {
        touchInput.interactPressed = false;
        this.chooseMenu();
      } else if (touchInput.interactPressed) {
        touchInput.interactPressed = false;
      }
      return;
    }

    // Prompt tepi ruangan
    const nearRight = this.room === 0 || this.room === 2;
    const nearLeft = this.room === 1 || this.room === 2;
    const atRight = nearRight && px >= GAME_W - 100;
    const atLeft = nearLeft && px <= 100;

    this.rightPrompt.setVisible(atRight);
    this.leftPrompt.setVisible(atLeft);
    if (atRight) this.rightPrompt.y = this.groundY - 96 + bob;
    if (atLeft) this.leftPrompt.y = this.groundY - 96 + bob;

    if (atRight || atLeft) {
      if (
        canInteract &&
        (Phaser.Input.Keyboard.JustDown(this.keyF) || touchInput.interactPressed)
      ) {
        touchInput.interactPressed = false;
        if (atRight) {
          if (this.room === 0) {
            this.goToRoom(1, ROOMS[1].startX);
          } else {
            this.startEnding();
          }
        } else if (this.room === 1) {
          this.goToRoom(0, 360);
        } else {
          this.goToRoom(1, 360);
        }
      } else if (touchInput.interactPressed) {
        touchInput.interactPressed = false;
      }
    } else if (touchInput.interactPressed) {
      touchInput.interactPressed = false;
    }
  }

  private stopPlayer(): void {
    this.player.stop();
    this.player.anims.timeScale = 1;
    this.player.setFlipX(this.facingLeft);
    this.player.setTexture(SWORD_WALK_KEY, 0);
  }

  private chooseMenu(): void {
    if (this.menuIndex === 0) {
      this.goToRoom(2, ROOMS[2].startX);
    } else {
      this.openDialog(SKELETON_STORY);
    }
  }

  private goToRoom(room: number, spawnX: number): void {
    if (this.leaving) return;
    this.leaving = true;
    this.menu.setVisible(false);
    this.rightPrompt.setVisible(false);
    this.leftPrompt.setVisible(false);
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => this.scene.start("LabScene", { room, spawnX, playIntro: false })
    );
  }

  // ===== Dialog =====

  private openDialog(lines: StoryLine[]): void {
    this.dialogLines = lines;
    this.lineIndex = 0;
    this.menu.setVisible(false);
    this.rightPrompt.setVisible(false);
    this.leftPrompt.setVisible(false);
    this.showLine(0);
  }

  private advanceDialog(): void {
    if (this.leaving || this.ending) return;
    if (this.typer && !this.typer.done) {
      this.typer.finish();
      return;
    }
    if (this.time.now - this.lineShownAt < 160) return;
    if (this.lineIndex + 1 < this.dialogLines.length) {
      this.showLine(this.lineIndex + 1);
    } else {
      this.closeDialog();
    }
  }

  private showLine(index: number): void {
    this.lineIndex = index;
    this.lineShownAt = this.time.now;
    this.typer?.stop();
    this.typer = undefined;
    this.dialog?.destroy();
    this.skipUi?.destroy();
    this.skipUi = undefined;

    const line = this.dialogLines[index];
    const items: Phaser.GameObjects.GameObject[] = [];

    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.92);
    panel.fillRect(BOX_X, BOX_Y, BOX_W, BOX_H);
    panel.lineStyle(1.5, 0xffffff, 1);
    panel.strokeRect(BOX_X + 1, BOX_Y + 1, BOX_W - 2, BOX_H - 2);
    items.push(panel);

    const isF4 = line.speaker === "f4";
    const portraitKey = isF4 ? PORTRAIT_F4 : PORTRAIT_FTRMAN;
    const portraitSrc = this.textures
      .get(portraitKey)
      .getSourceImage() as HTMLImageElement;
    const portraitW = Math.round(
      PORTRAIT_H * (portraitSrc.width / portraitSrc.height)
    );
    const portrait = this.add
      .image(BOX_X + 8, BOX_Y - 4, portraitKey)
      .setOrigin(0, 1);
    portrait.setDisplaySize(portraitW, PORTRAIT_H);
    portrait.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    items.push(portrait);

    items.push(
      crisp(
        this.add
          .text(BOX_X + 8 + portraitW + 6, BOX_Y - 2, isF4 ? "F4" : "FTRMAN", {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontStyle: "bold",
            fontSize: "12px",
            color: "#ffd08a",
            shadow: { offsetX: 1, offsetY: 1, color: "#000000", blur: 2, fill: true },
          })
          .setOrigin(0, 1)
      )
    );

    const fullText = t(line.text, line.textEn);
    const body = crisp(
      this.add.text(BOX_X + 12, BOX_Y + 14, fullText, {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "15px",
        color: "#ffffff",
        wordWrap: { width: BOX_W - 34 },
        lineSpacing: 3,
      })
    );
    items.push(body);

    const hint = crisp(
      this.add
        .text(BOX_X + BOX_W - 12, BOX_Y + BOX_H - 8, "\u25bc", {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: "10px",
          color: "#ffffff",
        })
        .setOrigin(1, 1)
        .setVisible(false)
    );
    items.push(hint);

    this.typer = typeText(this, body, fullText, {
      onDone: () => {
        hint.setVisible(true);
        this.tweens.add({
          targets: hint,
          alpha: 0.3,
          duration: 420,
          yoyo: true,
          repeat: -1,
        });
      },
    });

    this.skipUi = createSkipUi(this, {
      x: BOX_X + 6,
      y: BOX_Y + BOX_H - 4,
      depth: 15,
      fontSize: 8,
      onSkip: () => this.closeDialog(),
    });
    items.push(...this.skipUi.button);

    this.dialog = this.add.container(0, 0, items).setDepth(20);
  }

  private closeDialog(): void {
    this.typer?.stop();
    this.typer = undefined;
    this.skipUi?.destroy();
    this.skipUi = undefined;
    this.dialog?.destroy();
    this.dialog = undefined;
    this.dialogLines = [];
    this.lineIndex = 0;
    this.interactBlockedUntil = this.time.now + 400;
  }

  // ===== Ending =====

  private startEnding(): void {
    if (this.ending || this.leaving) return;
    this.ending = true;
    this.menu.setVisible(false);
    this.rightPrompt.setVisible(false);
    this.leftPrompt.setVisible(false);
    this.stopPlayer();

    const cover = this.add
      .rectangle(0, 0, GAME_W, GAME_H, 0x000000, 1)
      .setOrigin(0, 0)
      .setAlpha(0)
      .setDepth(30);
    const text = crisp(
      this.add
        .text(GAME_W / 2, GAME_H / 2, "bersambung", {
          fontFamily: "Georgia, 'Times New Roman', serif",
          fontSize: "42px",
          color: "#f6f1e3",
          letterSpacing: 3,
        })
        .setOrigin(0.5, 0.5)
        .setAlpha(0)
        .setDepth(31)
    );
    this.tweens.add({
      targets: [cover, text],
      alpha: 1,
      duration: 600,
      ease: "Sine.easeOut",
      onComplete: () => {
        this.time.delayedCall(2200, () => {
          if (!this.scene.isActive()) return;
          this.cameras.main.fadeOut(400, 0, 0, 0);
          this.cameras.main.once(
            Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
            () => {
              markLabCutsceneDone();
              this.scene.start("FtrmanRoom", { spawnX: 470 });
            }
          );
        });
      },
    });
  }
}
