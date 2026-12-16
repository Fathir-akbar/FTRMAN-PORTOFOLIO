// Scene cutscene "ruangan lab": setelah "lanjutkan?" di ujung gua, pemain
// masuk ke ruangan laboratorium. Dialog singkat FTRMAN & F4, lalu layar
// penuh "bersambung", baru kembali ke rumah.

import Phaser from "phaser";
import { t } from "../lang";
import { type Typewriter, typeText } from "./typewriter";
import { createSkipUi, type SkipUi } from "./dialogSkip";
import { markLabCutsceneDone } from "./progress";

const GAME_W = 480;
const GAME_H = 270;

const IMAGE_KEY = "ruangan-lab1";
const IMAGE_PATH = "/images/ruanganlab1.png";
const IMAGE_W = GAME_W;
const IMAGE_H = GAME_H;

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
const BOX_Y = IMAGE_H - 76;

export default class LabScene extends Phaser.Scene {
  private lineIndex = 0;
  private dialog?: Phaser.GameObjects.Container;
  private typer?: Typewriter;
  private skipUi?: SkipUi;
  private leaving = false;
  private lineShownAt = 0;
  private ending = false;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;

  constructor() {
    super("LabScene");
  }

  preload(): void {
    if (!this.textures.exists(IMAGE_KEY)) {
      this.load.image(IMAGE_KEY, IMAGE_PATH);
    }
    if (!this.textures.exists(PORTRAIT_FTRMAN)) {
      this.load.image(PORTRAIT_FTRMAN, "/images/FTRMAN-action.png");
    }
  }

  create(): void {
    this.lineIndex = 0;
    this.dialog = undefined;
    this.typer = undefined;
    this.skipUi = undefined;
    this.leaving = false;
    this.lineShownAt = 0;
    this.ending = false;

    setSmoothCanvas(true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setSmoothCanvas(false));

    this.cameras.main.setBackgroundColor("#000000");
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000).setOrigin(0, 0);

    const image = this.add
      .image(GAME_W / 2, 0, IMAGE_KEY)
      .setOrigin(0.5, 0)
      .setDisplaySize(IMAGE_W, IMAGE_H);
    image.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);

    buildF4Portrait(this);

    this.keyF = this.input.keyboard!.addKey("F", false);
    this.keySpace = this.input.keyboard!.addKey("SPACE", false);

    this.add
      .zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H)
      .setInteractive()
      .on("pointerdown", () => this.advance());

    this.cameras.main.fadeIn(320, 0, 0, 0);
    this.showLine(0);
  }

  update(): void {
    if (this.leaving || this.ending) return;
    if (this.skipUi?.isOpen()) {
      this.skipUi.handleKeys();
      return;
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      Phaser.Input.Keyboard.JustDown(this.keySpace)
    ) {
      this.advance();
    }
  }

  private advance(): void {
    if (this.leaving || this.ending) return;
    if (this.typer && !this.typer.done) {
      this.typer.finish();
      return;
    }
    if (this.time.now - this.lineShownAt < 160) return;
    if (this.lineIndex + 1 < STORY.length) {
      this.showLine(this.lineIndex + 1);
    } else {
      this.startEnding();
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

    const line = STORY[index];
    const items: Phaser.GameObjects.GameObject[] = [];

    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.92);
    panel.fillRect(BOX_X, BOX_Y, BOX_W, BOX_H);
    panel.lineStyle(1.5, 0xffffff, 1);
    panel.strokeRect(BOX_X + 1, BOX_Y + 1, BOX_W - 2, BOX_H - 2);
    items.push(panel);

    const isF4 = line.speaker === "f4";
    const portraitKey = isF4 ? PORTRAIT_F4 : PORTRAIT_FTRMAN;
    const portraitSrc = this.textures.get(portraitKey).getSourceImage() as HTMLImageElement;
    const portraitW = Math.round(PORTRAIT_H * (portraitSrc.width / portraitSrc.height));
    const portrait = this.add.image(BOX_X + 8, BOX_Y - 4, portraitKey).setOrigin(0, 1);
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
        this.tweens.add({ targets: hint, alpha: 0.3, duration: 420, yoyo: true, repeat: -1 });
      },
    });

    this.skipUi = createSkipUi(this, {
      x: BOX_X + 6,
      y: BOX_Y + BOX_H - 4,
      depth: 10,
      fontSize: 8,
      onSkip: () => this.startEnding(),
    });
    items.push(...this.skipUi.button);

    this.dialog = this.add.container(0, 0, items).setDepth(10);
  }

  private startEnding(): void {
    if (this.ending || this.leaving) return;
    this.ending = true;
    this.typer?.stop();
    this.typer = undefined;
    this.dialog?.destroy();
    this.dialog = undefined;
    this.skipUi?.destroy();
    this.skipUi = undefined;

    const cover = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 1).setOrigin(0, 0).setAlpha(0);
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
          this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
            markLabCutsceneDone();
            this.scene.start("FtrmanRoom", { spawnX: 470 });
          });
        });
      },
    });
  }
}
