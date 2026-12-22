// Scene cerita "Malang City": perjalanan naik bis bersama Fathir.
//
// 1) Cutscene di dalam bis memakai gambar ftrman-with-fathir.png (ilustrasi
//    asli, bukan pixel art). Selama scene ini kanvas digambar halus (bukan
//    pixelated) supaya gambarnya jelas.
// 2) Dialog memakai desain kotak yang sama (panel hitam + garis putih), dengan
//    potret pembicara di atas tepi kiri kotak dan nama kecil di kanannya,
//    sama seperti dialog malam di kaki gunung. Teks muncul satu per satu.
// 3) Baris terakhir adalah narasi "Mereka pun turun dari bis ..." di dalam
//    kotak dialog yang sama. Tekan F / klik sekali lagi untuk menutupnya,
//    lalu scene pindah ke pemandangan Malang ("Malang").

import Phaser from "phaser";
import { t } from "../lang";
import { type Typewriter, typeText } from "./typewriter";
import { createSkipUi, type SkipUi } from "./dialogSkip";
import { playSceneMusic } from "./music";

const GAME_W = 480;
const GAME_H = 270;

const IMAGE_KEY = "malang-bus";
const IMAGE_PATH = "/images/ftrman-with-fathir.png";
const IMAGE_W = 360;
const IMAGE_H = 196;

type Speaker = "fathir" | "ftrman" | "narrator";

type StoryLine = {
  speaker: Speaker;
  text: string;
  textEn: string;
};

const STORY: StoryLine[] = [
  {
    speaker: "fathir",
    text: "sepertinya ini perjalanan yang panjang",
    textEn: "this looks like a long trip",
  },
  { speaker: "ftrman", text: "...", textEn: "..." },
  { speaker: "fathir", text: "hei!", textEn: "hey!" },
  {
    speaker: "fathir",
    text: "kamu tidak menjawabku?",
    textEn: "are you not answering me?",
  },
  {
    speaker: "ftrman",
    text: "ada yang bisa aku bantu?",
    textEn: "can I help you?",
  },
  { speaker: "fathir", text: "ah lupakan", textEn: "ah, never mind" },
  {
    speaker: "fathir",
    text: "btw, kenapa kamu pakai topeng itu terus sih?",
    textEn: "btw, why do you keep wearing that mask?",
  },
  { speaker: "ftrman", text: "?", textEn: "?" },
  {
    speaker: "ftrman",
    text: "kamu mau melihatnya?",
    textEn: "do you want to see it?",
  },
  { speaker: "fathir", text: "boleh!", textEn: "sure!" },
  { speaker: "fathir", text: "aku penasaran", textEn: "I am curious" },
  { speaker: "ftrman", text: "kapan kapan", textEn: "sometimes" },
  { speaker: "fathir", text: "._.", textEn: "._." },
  {
    speaker: "fathir",
    text: "eh sudah sampai nih, ayo kita turun",
    textEn: "oh, we are here, let's get off",
  },
  { speaker: "ftrman", text: "ayo!", textEn: "let's go!" },
  // Baris terakhir: narasi, tetap di dalam kotak dialog yang sama. Setelah
  // ditekan sekali lagi, scene pindah ke pemandangan Malang.
  {
    speaker: "narrator",
    text: "Mereka pun turun dari bis dan melihat pemandangan dari atas kaki gunung",
    textEn:
      "They got off the bus and looked at the view from the foot of the mountain",
  },
];

// Teks UI: resolusi tinggi + filter LINEAR supaya tetap tajam walaupun
// game memakai pixelArt (NEAREST).
function crisp<T extends Phaser.GameObjects.Text>(text: T): T {
  text.setResolution(8);
  text.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return text;
}

// Kanvas Phaser di-CSS dengan image-rendering: pixelated. Untuk scene cerita
// ini (gambar ilustrasi asli) filter itu dimatikan sementara supaya gambar dan
// tulisan tidak terlihat kotak-kotak.
function setSmoothCanvas(on: boolean): void {
  const host = document.querySelector(".game-overlay-host");
  if (!host) return;
  host.classList.toggle("is-smooth", on);
}

// Potret per pembicara: Fathir memakai kepala-dada dari Fathir-npc.png,
// FTRMAN memakai foto FTRMAN-action.png.
const PORTRAIT_FATHIR = "fathir-portrait";
const PORTRAIT_FTRMAN = "ftrman-action";
const PORTRAIT_H = 72;

function buildFathirPortrait(scene: Phaser.Scene): void {
  if (scene.textures.exists(PORTRAIT_FATHIR)) return;
  const src = scene.textures
    .get("fathir-npc")
    .getSourceImage() as HTMLImageElement;
  const cropH = Math.min(150, src.height);
  const canvas = document.createElement("canvas");
  canvas.width = src.width;
  canvas.height = cropH;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(src, 0, 0, src.width, cropH, 0, 0, src.width, cropH);
  scene.textures
    .addCanvas(PORTRAIT_FATHIR, canvas)
    ?.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

const BOX_X = 10;
const BOX_W = GAME_W - 20;
const BOX_H = 66;
const BOX_Y = IMAGE_H + 4;

export default class MalangStoryScene extends Phaser.Scene {
  private lineIndex = 0;
  private dialog?: Phaser.GameObjects.Container;
  private typer?: Typewriter;
  // Tombol "skip" + peringatan "skip?" di kotak dialog.
  private skipUi?: SkipUi;
  private leaving = false;
  private lineShownAt = 0;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;

  constructor() {
    super("MalangStory");
  }

  preload(): void {
    if (!this.textures.exists(IMAGE_KEY)) {
      this.load.image(IMAGE_KEY, IMAGE_PATH);
    }
    if (!this.textures.exists("fathir-npc")) {
      this.load.image("fathir-npc", "/images/Fathir-npc.png");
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

    playSceneMusic("MalangStory");
    setSmoothCanvas(true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      setSmoothCanvas(false)
    );

    this.cameras.main.setBackgroundColor("#000000");
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000).setOrigin(0, 0);

    // Ilustrasi asli (bukan pixel art): filter halus.
    const image = this.add
      .image(GAME_W / 2, 0, IMAGE_KEY)
      .setOrigin(0.5, 0)
      .setDisplaySize(IMAGE_W, IMAGE_H);
    image.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);

    buildFathirPortrait(this);

    this.keyF = this.input.keyboard!.addKey("F", false);
    this.keySpace = this.input.keyboard!.addKey("SPACE", false);

    // Klik/tap di mana saja = lanjut dialog.
    this.add
      .zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H)
      .setInteractive()
      .on("pointerdown", () => this.advance());

    this.cameras.main.fadeIn(320, 0, 0, 0);
    this.showLine(0);
  }

  update(): void {
    if (this.leaving) return;
    // Peringatan "skip?" terbuka: tombol W/S/F dipakai di sana dulu.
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
    if (this.leaving) return;
    // Masih mengetik: klik/tekan pertama langsung menampilkan semua teks.
    if (this.typer && !this.typer.done) {
      this.typer.finish();
      return;
    }
    if (this.time.now - this.lineShownAt < 160) return;
    if (this.lineIndex + 1 < STORY.length) {
      this.showLine(this.lineIndex + 1);
    } else {
      this.goToField();
    }
  }

  // Satu baris dialog: panel hitam + garis putih, potret pembicara di atas
  // tepi kiri panel, nama kecil di samping potret, isi cerita di dalam panel.
  // Teks muncul satu per satu (klik untuk langsung menampilkannya).
  private showLine(index: number): void {
    this.lineIndex = index;
    this.lineShownAt = this.time.now;
    this.typer?.stop();
    this.typer = undefined;
    this.dialog?.destroy();
    this.skipUi?.destroy();
    this.skipUi = undefined;

    const line = STORY[index];
    const narrator = line.speaker === "narrator";
    const items: Phaser.GameObjects.GameObject[] = [];

    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.92);
    panel.fillRect(BOX_X, BOX_Y, BOX_W, BOX_H);
    panel.lineStyle(1.5, 0xffffff, 1);
    panel.strokeRect(BOX_X + 1, BOX_Y + 1, BOX_W - 2, BOX_H - 2);
    items.push(panel);

    // Potret pembicara, berdiri tepat di atas tepi kiri panel. Narasi tidak
    // punya potret maupun nama.
    if (!narrator) {
      const portraitKey =
        line.speaker === "fathir" ? PORTRAIT_FATHIR : PORTRAIT_FTRMAN;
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

      // Nama pembicara: di kanan potret, di tepi atas kotak dialog.
      items.push(
        crisp(
          this.add
            .text(
              BOX_X + 8 + portraitW + 6,
              BOX_Y - 2,
              line.speaker === "fathir" ? "Fathir" : "FTRMAN",
              {
                fontFamily: "Arial, Helvetica, sans-serif",
                fontStyle: "bold",
                fontSize: "12px",
                color: "#ffd08a",
                shadow: {
                  offsetX: 1,
                  offsetY: 1,
                  color: "#000000",
                  blur: 2,
                  fill: true,
                },
              }
            )
            .setOrigin(0, 1)
        )
      );
    }

    const fullText = t(line.text, line.textEn);
    const body = crisp(
      this.add.text(BOX_X + 12, narrator ? BOX_Y + 12 : BOX_Y + 14, fullText, {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontStyle: narrator ? "italic" : "normal",
        fontSize: narrator ? "16px" : "15px",
        color: narrator ? "#ffe9c7" : "#ffffff",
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

    // Teks muncul satu per satu; panah lanjut baru tampil setelah selesai.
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

    // Tombol "skip" kecil di bawah kiri kotak dialog (semua dialog).
    this.skipUi = createSkipUi(this, {
      x: BOX_X + 6,
      y: BOX_Y + BOX_H - 4,
      depth: 10,
      fontSize: 8,
      onSkip: () => this.goToField(),
    });
    items.push(...this.skipUi.button);

    this.dialog = this.add.container(0, 0, items).setDepth(10);
  }

  private goToField(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(320, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => this.scene.start("Malang")
    );
  }
}
