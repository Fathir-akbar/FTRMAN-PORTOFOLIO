// Scene cerita "lihat pemandangan": malam di kaki gunung bersama Fathir
// sambil menunggu hujan meteor.
//
// Dibuka dari tepi kiri tempat Malang (tulisan "lihat pemandangan").
// Gaya sama seperti scene naik bis (MalangScene): gambar ilustrasi di atas,
// kotak dialog hitam + garis putih di bawahnya. Bedanya di sini setiap baris
// dialog punya gambar karakter kecil di tepi kiri kotak (seperti ngobrol
// biasa dengan Fathir dan Jepri), jadi gambarnya dibuat lebih kecil.
//
// Setelah Fathir bilang "kali ini aku serius!", gambar berganti ke
// meteor-malam.png dan cerita lanjut sampai baris terakhir. Setelah itu
// pemain kembali ke Malang.

import Phaser from "phaser";
import { t } from "../lang";
import { type Typewriter, typeText } from "./typewriter";

const GAME_W = 480;
const GAME_H = 270;

const IMAGE_KEY = "malam-fathir";
const IMAGE_PATH = "/images/malamwithfathir.png";
// Gambar kedua: langit dengan meteor, dipakai mulai baris "lah, kali ini
// kamu benar". Ukurannya sama dengan gambar pertama (1672x941).
const METEOR_KEY = "malam-meteor";
const METEOR_PATH = "/images/meteor-malam.png";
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
    name: "orang random",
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
  // --- Gambar berganti ke meteor-malam.png mulai dari baris ini ---
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "lah, kali ini kamu benar",
    textEn: "well, this time you are right",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "sudahku bilang",
    textEn: "I told you",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "hei kamu tahu tidak?",
    textEn: "hey, do you know?",
  },
  { speaker: "ftrman", name: "FTRMAN", nameEn: "FTRMAN", text: "tidak", textEn: "no" },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "sabar!",
    textEn: "be patient!",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "aku belum ngomong apa apa!",
    textEn: "I have not said anything yet!",
  },
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "oke lanjut",
    textEn: "ok, go on",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "dengarkan aku dulu",
    textEn: "listen to me first",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "orang dahulu pernah mengatakan",
    textEn: "people in the past used to say",
  },
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "yah cerita fiksi nih",
    textEn: "ah, a fiction story",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "tunggu...",
    textEn: "wait...",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "biarkan aku berbicara",
    textEn: "let me speak",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "Konon, jika seseorang melihat bintang jatuh dan segera mengucapkan permohonan dalam hati sebelum cahayanya menghilang, permohonannya dipercaya bisa terkabul",
    textEn:
      "They say that if someone sees a shooting star and quickly makes a wish in their heart before its light disappears, the wish is believed to come true",
  },
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "kamu percaya sama yang gituan?",
    textEn: "do you believe in that kind of thing?",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "hanya karena aku melihat bintang jatuh, jadi teringat cerita itu",
    textEn: "only because I saw a shooting star, so I remembered that story",
  },
];

// Indeks baris pertama yang memakai gambar meteor-malam.png.
const METEOR_FROM_INDEX = STORY.findIndex(
  (line) => line.text === "lah, kali ini kamu benar"
);

// Gambar potret per pembicara. Fathir memakai bagian kepala-dada dari
// Fathir-npc.png (sama seperti dialog di luar rumah), FTRMAN memakai foto
// FTRMAN-action.png. "orang random" tidak punya potret.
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
// Tinggi kotak minimal. Kotak memanjang sendiri kalau teksnya panjang
// (mis. cerita bintang jatuh).
const BOX_H = 58;
const BOX_BOTTOM = IMAGE_H + 6 + 58; // 262: dasar kotak tetap di sini

// Potret dibuat lebih kecil dari dialog biasa (110 px) supaya tidak terlalu
// menutupi gambar cerita.
const PORTRAIT_H = 72;

export default class MalamStoryScene extends Phaser.Scene {
  private lineIndex = 0;
  private dialog?: Phaser.GameObjects.Container;
  private typer?: Typewriter;
  private meteor?: Phaser.GameObjects.Image;
  private meteorShown = false;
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
    if (!this.textures.exists(METEOR_KEY)) {
      this.load.image(METEOR_KEY, METEOR_PATH);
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
    this.meteor = undefined;
    this.meteorShown = false;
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
    // Masih mengetik: klik/tekan pertama langsung menampilkan semua teks.
    if (this.typer && !this.typer.done) {
      this.typer.finish();
      return;
    }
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
    this.typer?.stop();
    this.typer = undefined;
    this.dialog?.destroy();

    const line = STORY[index];
    const items: Phaser.GameObjects.GameObject[] = [];

    // Cerita sampai bagian meteor: gambar berganti dengan fade singkat.
    if (index >= METEOR_FROM_INDEX) this.showMeteor();

    // Isi dialog dibuat dulu supaya tinggi kotak ikut panjang teks (cerita
    // bintang jatuh lebih panjang dari baris biasa).
    const fullText = t(line.text, line.textEn);
    const body = crisp(
      this.add.text(BOX_X + 12, 0, fullText, {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "16px",
        color: "#ffffff",
        wordWrap: { width: BOX_W - 34 },
        lineSpacing: 3,
        // Jarak antarhuruf sedikit dilebarkan: tanpa ini "rn" rapat dan
        // terbaca seperti "m" (mis. "pernah" jadi "pemah").
        letterSpacing: 0.5,
      })
    );
    const boxH = Math.max(BOX_H, Math.ceil(body.height) + 24);
    const boxY = BOX_BOTTOM - boxH;
    body.setY(boxY + 12);

    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.92);
    panel.fillRect(BOX_X, boxY, BOX_W, boxH);
    panel.lineStyle(1.5, 0xffffff, 1);
    panel.strokeRect(BOX_X + 1, boxY + 1, BOX_W - 2, boxH - 2);
    items.push(panel);

    // Potret pembicara, berdiri tepat di atas tepi kiri panel. "orang
    // random" tidak punya potret (kotaknya dibiarkan kosong di kiri).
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
        .image(BOX_X + 8, boxY - 4, portraitKey)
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
          .text(nameX, boxY - 2, t(line.name, line.nameEn), {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontStyle: "bold",
            fontSize: "13px",
            color: "#ffd08a",
            letterSpacing: 0.5,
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
    items.push(body);

    const hint = crisp(
      this.add
        .text(BOX_X + BOX_W - 10, boxY + boxH - 5, "\u25bc", {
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

  // Ganti ilustrasi ke meteor-malam.png dengan fade halus (sekali saja).
  private showMeteor(): void {
    if (this.meteorShown || !this.textures.exists(METEOR_KEY)) return;
    this.meteorShown = true;
    this.meteor = this.add
      .image(GAME_W / 2, 0, METEOR_KEY)
      .setOrigin(0.5, 0)
      .setDisplaySize(IMAGE_W, IMAGE_H)
      .setAlpha(0);
    this.meteor.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.tweens.add({
      targets: this.meteor,
      alpha: 1,
      duration: 450,
      ease: "Sine.easeOut",
    });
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
