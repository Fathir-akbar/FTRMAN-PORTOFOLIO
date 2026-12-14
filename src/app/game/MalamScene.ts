// Scene cerita "lihat pemandangan": malam di kaki gunung bersama Fathir
// sambil menunggu hujan meteor.
//
// Dibuka dari tepi kiri tempat Malang (tulisan "lihat pemandangan").
// Gaya sama seperti scene naik bis (MalangScene): gambar ilustrasi di atas,
// kotak dialog hitam + garis putih di bawahnya. Bedanya di sini setiap baris
// dialog punya gambar karakter kecil di tepi kiri kotak (seperti ngobrol
// biasa dengan Fathir dan Jepri), jadi gambarnya dibuat lebih kecil.
//
// Meteornya belum digambar, jadi cerita berhenti di baris terakhir. Setelah
// itu pemain kembali ke Malang.

import Phaser from "phaser";
import { t } from "../lang";

const GAME_W = 480;
const GAME_H = 270;

const IMAGE_KEY = "malam-fathir";
const IMAGE_PATH = "/images/malamwithfathir.png";
// Lebar gambar seperti scene naik bis (360 px), tinggi ikut rasio asli
// (1672x941) supaya karakter di gambar tetap terlihat.
const IMAGE_W = 352;
const IMAGE_H = 198;

type Speaker = "fathir" | "ftrman" | "orang";

type StoryLine = {
  speaker: Speaker;
  /** Nama yang tampil di kotak dialog. */
  name: string;
  nameEn: string;
  text: string;
  textEn: string;
};

const STORY: StoryLine[] = [
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "wah... malam ini bagus yah",
    textEn: "wow... the night is beautiful, huh",
  },
  { speaker: "fathir", name: "Fathir", nameEn: "Fathir", text: "yup", textEn: "yup" },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "tapi yang kita tunggu itu meteornya",
    textEn: "but what we are waiting for is the meteor",
  },
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "meteornya belum terlihat",
    textEn: "the meteor is not visible yet",
  },
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "bahkan belum ada tanda sedikitpun",
    textEn: "there is not even a single sign of it",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "mungkin sebentar lagi",
    textEn: "maybe in a moment",
  },
  { speaker: "ftrman", name: "FTRMAN", nameEn: "FTRMAN", text: "...", textEn: "..." },
  { speaker: "fathir", name: "Fathir", nameEn: "Fathir", text: "...", textEn: "..." },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "EH, ITU DIA!",
    textEn: "EH, THAT'S IT!",
  },
  { speaker: "ftrman", name: "FTRMAN", nameEn: "FTRMAN", text: "MANA?!", textEn: "WHERE?!" },
  { speaker: "fathir", name: "Fathir", nameEn: "Fathir", text: "Hihu", textEn: "Hihu" },
  { speaker: "ftrman", name: "FTRMAN", nameEn: "FTRMAN", text: "...", textEn: "..." },
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "haha lucu ._.",
    textEn: "haha funny ._.",
  },
  { speaker: "fathir", name: "Fathir", nameEn: "Fathir", text: "...", textEn: "..." },
  { speaker: "fathir", name: "Fathir", nameEn: "Fathir", text: "hehe", textEn: "hehe" },
  {
    speaker: "orang",
    name: "orang randem",
    nameEn: "random person",
    text: "goblok lu",
    textEn: "you idiot",
  },
  { speaker: "fathir", name: "Fathir", nameEn: "Fathir", text: "lah...", textEn: "huh..." },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "oke mode serius",
    textEn: "ok, serious mode",
  },
  { speaker: "ftrman", name: "FTRMAN", nameEn: "FTRMAN", text: "._.", textEn: "._." },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "Eh itu dia!",
    textEn: "Eh, there it is!",
  },
  { speaker: "ftrman", name: "FTRMAN", nameEn: "FTRMAN", text: "hihu", textEn: "hihu" },
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "kamu kira aku akan percaya",
    textEn: "you think I will believe that",
  },
  { speaker: "fathir", name: "Fathir", nameEn: "Fathir", text: "gak!", textEn: "no!" },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "kali ini aku serius!",
    textEn: "this time I am serious!",
  },
];

// Gambar potret per pembicara. Fathir memakai bagian kepala-dada dari
// Fathir-npc.png (sama seperti dialog di luar rumah), FTRMAN memakai foto
// FTRMAN-action.png. "orang randem" tidak punya potret.
const PORTRAIT_FATHIR = "fathir-portrait";
const PORTRAIT_FTRMAN = "ftrman-action";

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

// Potret Fathir: potong bagian atas Fathir-npc.png (kepala sampai dada).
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

// Kotak dialog di bawah gambar.
const BOX_X = 10;
const BOX_W = GAME_W - 20;
const BOX_H = 58;
const BOX_Y = IMAGE_H + 6;

// Potret dibuat lebih kecil dari dialog biasa (110 px) supaya tidak terlalu
// menutupi gambar cerita.
const PORTRAIT_H = 72;

export default class MalamStoryScene extends Phaser.Scene {
  private lineIndex = 0;
  private dialog?: Phaser.GameObjects.Container;
  private leaving = false;
  private lineShownAt = 0;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;

  constructor() {
    super("MalamStory");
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
    this.leaving = false;
    this.lineShownAt = 0;

    setSmoothCanvas(true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      setSmoothCanvas(false)
    );

    this.cameras.main.setBackgroundColor("#000000");
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000).setOrigin(0, 0);

    // Ilustrasi asli (bukan pixel art): filter halus, di atas layar.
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
    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      Phaser.Input.Keyboard.JustDown(this.keySpace)
    ) {
      this.advance();
    }
  }

  private advance(): void {
    if (this.leaving) return;
    if (this.time.now - this.lineShownAt < 160) return;
    if (this.lineIndex + 1 < STORY.length) {
      this.showLine(this.lineIndex + 1);
    } else {
      this.goBack();
    }
  }

  // Satu baris dialog: panel hitam + garis putih, potret pembicara di tepi
  // kiri atas panel, nama kecil di samping potret, isi cerita di bawahnya.
  private showLine(index: number): void {
    this.lineIndex = index;
    this.lineShownAt = this.time.now;
    this.dialog?.destroy();

    const line = STORY[index];
    const items: Phaser.GameObjects.GameObject[] = [];

    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.92);
    panel.fillRect(BOX_X, BOX_Y, BOX_W, BOX_H);
    panel.lineStyle(1.5, 0xffffff, 1);
    panel.strokeRect(BOX_X + 1, BOX_Y + 1, BOX_W - 2, BOX_H - 2);
    items.push(panel);

    // Potret pembicara, berdiri tepat di atas tepi kiri panel. "orang
    // randem" tidak punya potret (kotaknya dibiarkan kosong di kiri).
    let nameX = BOX_X + 12;
    if (line.speaker !== "orang") {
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
      nameX = BOX_X + 8 + portraitW + 6;
    }

    // Nama pembicara: di kanan potret, di tepi atas kotak dialog.
    items.push(
      crisp(
        this.add
          .text(nameX, BOX_Y - 2, t(line.name, line.nameEn), {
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
          })
          .setOrigin(0, 1)
      )
    );

    // Isi dialog: mulai dari tepi kiri kotak, selebar kotak.
    items.push(
      crisp(
        this.add.text(BOX_X + 12, BOX_Y + 14, t(line.text, line.textEn), {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: "15px",
          color: "#ffffff",
          wordWrap: { width: BOX_W - 34 },
          lineSpacing: 2,
        })
      )
    );

    const hint = crisp(
      this.add
        .text(BOX_X + BOX_W - 10, BOX_Y + BOX_H - 5, "\u25bc", {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: "10px",
          color: "#ffffff",
        })
        .setOrigin(1, 1)
    );
    this.tweens.add({
      targets: hint,
      alpha: 0.3,
      duration: 420,
      yoyo: true,
      repeat: -1,
    });
    items.push(hint);

    // Petunjuk kecil di pojok kanan atas gambar: tekan F juga bisa.
    items.push(
      crisp(
        this.add
          .text(GAME_W - 10, 8, "[F]", {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontStyle: "bold",
            fontSize: "12px",
            color: "#ffd08a",
            stroke: "#000000",
            strokeThickness: 3,
          })
          .setOrigin(1, 0)
      )
    );

    this.dialog = this.add.container(0, 0, items).setDepth(10);
  }

  // Kembali ke tempat Malang. Pemain muncul di sisi kiri, dekat tepi tempat
  // ia tadi keluar.
  private goBack(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(320, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => this.scene.start("Malang", { spawnX: 90 })
    );
  }
}
