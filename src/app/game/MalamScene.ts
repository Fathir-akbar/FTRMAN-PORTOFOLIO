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
// meteor-malam.png dan cerita lanjut sampai baris terakhir bagian 1.
//
// Cerita selanjutnya: gambar berganti ke menunjukmeteor.png lalu dialog
// soal meteor yang keluar dari jalurnya, pengumuman evakuasi, sampai
// meteor jatuh (meteor-terjatuh.png). Setelah baris terakhir, layar
// menjadi hitam penuh tanpa gambar dan tulisan "5 jam berlalu" tampil,
// lalu FTRMAN bicara dua baris di kegelapan ("ukh...", "di mana ini?").
// Setelah itu pemain pindah ke tempat kosong sambil animasi bangun
// diputar -- BUKAN kembali ke parkiran Malang.

import Phaser from "phaser";
import { t } from "../lang";
import { markMeteorFallen } from "./progress";
import { type Typewriter, typeText } from "./typewriter";
import { createSkipUi, type SkipUi } from "./dialogSkip";
import { playMusic } from "./music";

const GAME_W = 480;
const GAME_H = 270;

const IMAGE_KEY = "malam-fathir";
const IMAGE_PATH = "/images/malamwithfathir.png";
// Gambar kedua: langit dengan meteor, dipakai mulai baris "lah, kali ini
// kamu benar". Ukurannya sama dengan gambar pertama (1672x941).
const METEOR_KEY = "malam-meteor";
const METEOR_PATH = "/images/meteor-malam.png";
// Gambar ketiga: FTRMAN menunjuk meteornya. Dipakai mulai baris
// "apakah itu terpisah dari jalurnya?" (1672x941, rasio sama).
const POINT_KEY = "malam-menunjuk-meteor";
const POINT_PATH = "/images/menunjukmeteor.png";
// Gambar keempat: meteor sudah jatuh ke tanah. Dipakai mulai baris
// "akh terlambat" (baris terakhir). Baris sebelum itu tetap memakai
// gambar FTRMAN menunjuk. Ukuran 1408x768; scene tetap memakai ukuran
// IMAGE_W x IMAGE_H supaya transisinya mulus seperti gambar sebelumnya.
const FALLEN_KEY = "malam-meteor-terjatuh";
const FALLEN_PATH = "/images/meteor-terjatuh.png";
// Lebar gambar seperti scene naik bis (360 px), tinggi ikut rasio asli
// (1672x941) supaya karakter di gambar tetap terlihat.
const IMAGE_W = 352;
const IMAGE_H = 198;

type Speaker = "fathir" | "ftrman" | "orang" | "pengumuman";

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
  // --- Gambar berganti ke menunjukmeteor.png mulai dari baris ini ---
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "apakah itu terpisah dari jalurnya?",
    textEn: "is that off its path?",
  },
  { speaker: "fathir", name: "Fathir", nameEn: "Fathir", text: "HAH!", textEn: "HAH!" },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "kau benar!",
    textEn: "you are right!",
  },
  {
    speaker: "fathir",
    name: "Fathir",
    nameEn: "Fathir",
    text: "bagaimana ini! semua yang disini akan mati!",
    textEn: "what do we do! everyone here will die!",
  },
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "kita harus mengefakuasi semua orang",
    textEn: "we have to evacuate everyone",
  },
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "sebelum terlambat!",
    textEn: "before it is too late!",
  },
  {
    speaker: "pengumuman",
    name: "pengumuman di tempat",
    nameEn: "venue announcement",
    text: "semua orang di harapkan mengefakuasi tempat ini segera! di karenakan meteor keluar dari jalurnya tanpa prediksi",
    textEn:
      "everyone is asked to evacuate this place immediately! because the meteor has left its path without prediction",
  },
  // --- Gambar berganti ke meteor-terjatuh.png mulai dari baris ini ---
  {
    speaker: "orang",
    name: "orang random",
    nameEn: "random person",
    text: "tunggu... meteor itu jatuh???",
    textEn: "wait... is that meteor falling???",
  },
  {
    speaker: "orang",
    name: "orang random",
    nameEn: "random person",
    text: "TIDAKK",
    textEn: "NOOO",
  },
  {
    speaker: "ftrman",
    name: "FTRMAN",
    nameEn: "FTRMAN",
    text: "akh terlambat",
    textEn: "ah, too late",
  },
];

// Indeks baris pertama yang memakai gambar meteor-malam.png.
const METEOR_FROM_INDEX = STORY.findIndex(
  (line) => line.text === "lah, kali ini kamu benar"
);

// Indeks baris pertama yang memakai gambar menunjukmeteor.png.
const POINT_FROM_INDEX = STORY.findIndex(
  (line) => line.text === "apakah itu terpisah dari jalurnya?"
);

// Indeks baris pertama yang memakai gambar meteor-terjatuh.png:
// baris terakhir, FTRMAN "akh terlambat".
const FALLEN_FROM_INDEX = STORY.findIndex(
  (line) => line.text === "akh terlambat"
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

// Baris dialog di layar hitam setelah meteor jatuh: semua gelap, tidak
// ada gambar sama sekali, hanya teks FTRMAN di atas layar hitam.
const BLACK_LINES = [
  { text: "ukh...", textEn: "ugh..." },
  { text: "di mana ini?", textEn: "where am I?" },
];

// Potret dibuat lebih kecil dari dialog biasa (110 px) supaya tidak terlalu
// menutupi gambar cerita.
const PORTRAIT_H = 72;

export default class MalamStoryScene extends Phaser.Scene {
  private lineIndex = 0;
  private dialog?: Phaser.GameObjects.Container;
  private typer?: Typewriter;
  // Tombol "skip" + peringatan "skip?" di kotak dialog.
  private skipUi?: SkipUi;
  private meteor?: Phaser.GameObjects.Image;
  private meteorShown = false;
  private pointed?: Phaser.GameObjects.Image;
  private pointedShown = false;
  private fallen?: Phaser.GameObjects.Image;
  private fallenShown = false;
  private leaving = false;
  private lineShownAt = 0;
  // Fase layar hitam setelah baris terakhir: gambar cerita ditutup total
  // dan dialog FTRMAN tampil di atas hitam pekat. Fase pertama di layar
  // hitam ini menampilkan judul "5 jam berlalu" sendiri sebelum dialog.
  private blackoutOpen = false;
  private blackoutIndex = 0;
  private blackoutTitleShown = false;
  private blackoutTitleText?: Phaser.GameObjects.Text;
  private blackoutLayer?: Phaser.GameObjects.Container;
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
    if (!this.textures.exists(POINT_KEY)) {
      this.load.image(POINT_KEY, POINT_PATH);
    }
    if (!this.textures.exists(FALLEN_KEY)) {
      this.load.image(FALLEN_KEY, FALLEN_PATH);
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
    this.meteor = undefined;
    this.meteorShown = false;
    this.pointed = undefined;
    this.pointedShown = false;
    this.fallen = undefined;
    this.fallenShown = false;
    this.leaving = false;
    this.lineShownAt = 0;
    this.blackoutOpen = false;
    this.blackoutIndex = 0;
    this.blackoutTitleShown = false;
    this.blackoutTitleText = undefined;
    this.blackoutLayer = undefined;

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
    // Fase layar hitam, judul "5 jam berlalu" masih tampil: klik/tekan
    // langsung melompat ke dialog pertama.
    if (this.blackoutOpen && !this.blackoutTitleShown) {
      this.showBlackLine(0);
      return;
    }
    // Fase layar hitam: lanjut ke baris hitam berikutnya, atau selesai.
    if (this.blackoutOpen) {
      if (this.blackoutIndex + 1 < BLACK_LINES.length) {
        this.showBlackLine(this.blackoutIndex + 1);
      } else {
        this.goBack();
      }
      return;
    }
    if (this.lineIndex + 1 < STORY.length) {
      this.showLine(this.lineIndex + 1);
    } else {
      // Baris terakhir selesai: layar langsung gelap penuh, baru dialog
      // hitam FTRMAN dimulai (tanpa fade keluar dulu).
      this.startBlackout();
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
    this.skipUi?.destroy();
    this.skipUi = undefined;

    const line = STORY[index];
    const items: Phaser.GameObjects.GameObject[] = [];

    // Backsong: sunflower sampai sebelum FTRMAN menunjuk meteor, lalu boba_date.
    if (index >= POINT_FROM_INDEX) playMusic("boba");
    else playMusic("sunflower");

    // Cerita sampai bagian meteor: gambar berganti dengan fade singkat.
    if (index >= METEOR_FROM_INDEX) this.showMeteor();
    // Cerita selanjutnya: FTRMAN menunjuk ke meteor yang menyimpang.
    if (index >= POINT_FROM_INDEX) this.showPointed();
    // Meteor jatuh: gambar berganti ke meteor-terjatuh.png.
    if (index >= FALLEN_FROM_INDEX) this.showFallen();

    // Isi dialog dibuat dulu supaya tinggi kotak ikut panjang teks (cerita
    // bintang jatuh lebih panjang dari baris biasa).
    const fullText = t(line.text, line.textEn);
    const body = crisp(
      this.add.text(BOX_X + 12, 0, fullText, {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "16px",
        fontStyle: line.speaker === "pengumuman" ? "italic" : "normal",
        color: line.speaker === "pengumuman" ? "#ffe9c7" : "#ffffff",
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
    // random" dan pengumuman tidak punya potret (kotaknya dibiarkan kosong
    // di kiri). Pengumuman juga dibuat miring (italic) supaya terasa beda
    // dari dialog biasa.
    let nameX = BOX_X + 12;
    if (line.speaker !== "orang" && line.speaker !== "pengumuman") {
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

    // Tombol "skip" kecil di bawah kiri kotak dialog (semua dialog).
    this.skipUi = createSkipUi(this, {
      x: BOX_X + 6,
      y: boxY + boxH - 4,
      depth: 10,
      fontSize: 8,
      onSkip: () => this.goBack(),
    });
    items.push(...this.skipUi.button);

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

  // Ganti ilustrasi ke menunjukmeteor.png dengan fade halus (sekali saja).
  // Gambar lama (meteor-malam.png) tetap di bawahnya sampai fade selesai.
  private showPointed(): void {
    if (this.pointedShown || !this.textures.exists(POINT_KEY)) return;
    this.pointedShown = true;
    this.pointed = this.add
      .image(GAME_W / 2, 0, POINT_KEY)
      .setOrigin(0.5, 0)
      .setDisplaySize(IMAGE_W, IMAGE_H)
      .setAlpha(0);
    this.pointed.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.tweens.add({
      targets: this.pointed,
      alpha: 1,
      duration: 450,
      ease: "Sine.easeOut",
      onComplete: () => {
        this.meteor?.destroy();
        this.meteor = undefined;
      },
    });
  }

  // Ganti ilustrasi ke meteor-terjatuh.png dengan fade halus (sekali saja).
  private showFallen(): void {
    if (this.fallenShown || !this.textures.exists(FALLEN_KEY)) return;
    this.fallenShown = true;
    this.fallen = this.add
      .image(GAME_W / 2, 0, FALLEN_KEY)
      .setOrigin(0.5, 0)
      .setDisplaySize(IMAGE_W, IMAGE_H)
      .setAlpha(0);
    this.fallen.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.tweens.add({
      targets: this.fallen,
      alpha: 1,
      duration: 450,
      ease: "Sine.easeOut",
      onComplete: () => {
        this.pointed?.destroy();
        this.pointed = undefined;
        this.meteor?.destroy();
        this.meteor = undefined;
      },
    });
  }

  // Layar hitam penuh setelah meteor jatuh: semua gambar ditutup total,
  // tulisan "5 jam berlalu" tampil di tengah layar, lalu dialog FTRMAN
  // di atas hitam (tanpa potret).
  private startBlackout(): void {
    this.blackoutOpen = true;
    this.blackoutTitleShown = false;
    this.lineShownAt = this.time.now;
    this.typer?.stop();
    this.typer = undefined;
    this.dialog?.destroy();
    this.dialog = undefined;
    this.skipUi?.destroy();
    this.skipUi = undefined;
    const cover = this.add
      .rectangle(0, 0, GAME_W, GAME_H, 0x000000, 1)
      .setOrigin(0, 0);
    const name = crisp(
      this.add
        .text(BOX_X + 12, 0, t("FTRMAN", "FTRMAN"), {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontStyle: "bold",
          fontSize: "13px",
          color: "#ffd08a",
          letterSpacing: 0.5,
        })
        .setOrigin(0, 0)
        .setVisible(false)
    );
    const body = crisp(
      this.add.text(BOX_X + 12, 0, "", {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "16px",
        color: "#ffffff",
        wordWrap: { width: BOX_W - 34 },
        lineSpacing: 3,
        letterSpacing: 0.5,
      })
    );
    name.setY(GAME_H / 2 - 28);
    body.setY(GAME_H / 2 - 6);
    const hint = crisp(
      this.add
        .text(GAME_W - 16, GAME_H - 12, "\u25bc", {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: "10px",
          color: "#ffffff",
        })
        .setOrigin(1, 1)
        .setVisible(false)
    );
    this.blackoutLayer = this.add
      .container(0, 0, [cover, name, body, hint])
      .setDepth(20);
    this.showBlackoutTitle();
  }

  // Judul "5 jam berlalu" di tengah layar hitam: muncul lembut, terlihat
  // sekitar 1,5 detik, lalu hilang dan dialog hitam pertama mulai. Klik
  // atau F/Space saat judul tampil langsung melompat ke dialog pertama.
  private showBlackoutTitle(): void {
    this.blackoutTitleShown = false;
    this.lineShownAt = this.time.now;
    const name = this.blackoutLayer?.getAt(1) as
      | Phaser.GameObjects.Text
      | undefined;
    const body = this.blackoutLayer?.getAt(2) as
      | Phaser.GameObjects.Text
      | undefined;
    name?.setVisible(false);
    body?.setVisible(false);
    const title = crisp(
      this.add
        .text(
          GAME_W / 2,
          GAME_H / 2,
          t("5 jam berlalu", "5 hours later"),
          {
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: "34px",
            color: "#f6f1e3",
            letterSpacing: 2,
          }
        )
        .setOrigin(0.5, 0.5)
        .setAlpha(0)
    );
    this.blackoutTitleText = title;
    this.blackoutLayer?.add(title);
    this.tweens.add({
      targets: title,
      alpha: 1,
      duration: 500,
      ease: "Sine.easeOut",
      onComplete: () => {
        this.time.delayedCall(1500, () => {
          if (this.blackoutTitleShown || !this.scene.isActive()) return;
          this.tweens.add({
            targets: title,
            alpha: 0,
            duration: 400,
            ease: "Sine.easeIn",
            onComplete: () => this.showBlackLine(0),
          });
        });
      },
    });
  }

  // Satu baris dialog di layar hitam (efek ketik sama seperti dialog biasa).
  private showBlackLine(index: number): void {
    if (!this.blackoutLayer) return;
    this.blackoutTitleShown = true;
    this.blackoutTitleText?.destroy();
    this.blackoutTitleText = undefined;
    this.blackoutIndex = index;
    this.lineShownAt = this.time.now;
    this.typer?.stop();
    this.typer = undefined;
    const name = this.blackoutLayer.getAt(1) as Phaser.GameObjects.Text;
    const body = this.blackoutLayer.getAt(2) as Phaser.GameObjects.Text;
    const hint = this.blackoutLayer.getAt(3) as Phaser.GameObjects.Text;
    name.setVisible(true);
    body.setVisible(true);
    hint.setVisible(false);
    hint.setAlpha(1);
    this.tweens.killTweensOf(hint);
    const line = BLACK_LINES[index];
    this.typer = typeText(this, body, t(line.text, line.textEn), {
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
  }

  // Cerita bagian ini selesai: meteor sudah jatuh. Pemain pindah ke
  // tempat kosong sementara (bukan kembali ke parkiran Malang).
  // Lanjutannya menyusul nanti.
  private goBack(): void {
    if (this.leaving) return;
    this.leaving = true;
    markMeteorFallen();
    this.cameras.main.fadeOut(320, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => this.scene.start("TempatKosong", { wakeUp: true })
    );
  }
}
