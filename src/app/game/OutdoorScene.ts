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
import {
  hasFathirNewsTalked,
  hasFathirTripAccepted,
  hasPaperUsed,
  hasSeenMeteorNews,
  markFathirNewsTalked,
  markFathirTripAccepted,
  markPaperUsed,
  markWalkTalked,
} from "./progress";
import { consumePendingSpawn, isPlayerMode } from "./saveData";
import { touchInput } from "./touchInput";
import { t } from "../lang";
import { type Typewriter, typeText } from "./typewriter";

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
  /** Posisi X tulisan di layar. Kosong = posisi bawaan tepi. */
  x?: number;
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
  /** Bis tidak bisa diinteraksi (mis. bis yang sudah membawa pemain). */
  locked?: boolean;
  /** Cermin gambar: pakai true kalau bis harus menghadap kiri. */
  flipX?: boolean;
};

// Potret dialog: ambil bagian atas gambar Fathir saja (kepala sampai dada,
// logo sekolah kelihatan) lalu jadikan tekstur sendiri.
function buildFathirPortrait(scene: Phaser.Scene): void {
  if (scene.textures.exists("fathir-portrait")) return;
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
    .addCanvas("fathir-portrait", canvas)
    ?.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

// Ikon gelembung obrolan (logo pesan) untuk petunjuk ngobrol di samping
// Fathir. Digambar sendiri supaya tidak perlu file gambar baru.
export function drawChatBubble(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  g.setVisible(false);
  // Badan gelembung.
  g.fillStyle(0x0b1220, 0.92);
  g.fillRoundedRect(0, 0, 26, 20, 6);
  g.lineStyle(2, 0xffffff, 1);
  g.strokeRoundedRect(1, 1, 24, 18, 6);
  // Ekor gelembung di kiri bawah (mengarah ke Fathir).
  g.fillStyle(0x0b1220, 0.92);
  g.fillTriangle(5, 18, 13, 18, 4, 26);
  g.lineStyle(2, 0xffffff, 1);
  g.lineBetween(5, 19, 4, 26);
  g.lineBetween(4, 26, 12, 18);
  // Tiga titik isi pesan.
  g.fillStyle(0xffffff, 1);
  g.fillCircle(9, 10, 1.6);
  g.fillCircle(13, 10, 1.6);
  g.fillCircle(17, 10, 1.6);
  g.generateTexture(key, 28, 28);
  g.destroy();
}

// Kertas save melayang rendah di KANAN bis, seperti item yang melayang di
// tanah (hanya mode player, setelah ajakan Fathir diterima). Sengaja jauh
// dari zona bis supaya tombol F tetap bisa dipakai naik bis.
// Digambar sendiri: kertas putih polos bergaris.
const PAPER_X = 224;
// Jarak pemain ke kertas saat petunjuk "ambil kertas" muncul. Dibuat kecil
// dan di kanan zona bis (x 60 ± 110) supaya tidak menutupi tombol naik bis.
const PAPER_NEAR = 56;
// Tinggi kertas di atas garis tanah: rendah, jadi terlihat seperti item
// yang melayang dekat tanah, bukan sejajar jendela bis.
const PAPER_ABOVE_GROUND = 42;
const PAPER_W = 38;
const PAPER_H = 50;

function drawSavePaper(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  g.setVisible(false);
  // Badan kertas putih.
  g.fillStyle(0xfdfbf3, 1);
  g.fillRect(0, 0, PAPER_W, PAPER_H);
  // Lipatan kecil di pojok kanan atas.
  g.fillStyle(0xe8e2cf, 1);
  g.fillTriangle(PAPER_W - 10, 0, PAPER_W, 0, PAPER_W, 10);
  // Garis-garis halus isi kertas.
  g.lineStyle(1, 0xb9c4d4, 0.9);
  for (let y = 9; y < PAPER_H - 5; y += 6) {
    g.lineBetween(5, y, PAPER_W - 5, y);
  }
  // Garis tepi tipis.
  g.lineStyle(1, 0x8a8574, 1);
  g.strokeRect(0.5, 0.5, PAPER_W - 1, PAPER_H - 1);
  g.generateTexture(key, PAPER_W, PAPER_H);
  g.destroy();
}

// Tombol/petunjuk/menu bis tetap di posisi awal ini, tidak ikut bergeser
// saat gambar bis dimundurkan (bus.x). Kecuali disebut lain, bus.x = 0 saja.
const BUS_INTERACT_X = 60;

// Tempat yang layar judul chapternya sudah tampil di sesi ini.
const chaptersShown = new Set<string>();

export type OutdoorPlace = {
  key: string;
  bgKey: string;
  /** Kosong + proceduralBg=true = latar digambar sendiri (tanpa file gambar). */
  bgPath?: string;
  /** Skala karakter pemain (default 1). Kecil = terasa lebih jauh. */
  playerScale?: number;
  /** Latar dibuat di canvas (dipakai Malang selagi belum ada gambarnya). */
  proceduralBg?: boolean;
  /** Posisi garis tanah di gambar (0 = atas, 1 = bawah). */
  groundRatio: number;
  startX: number;
  left: EdgePrompt;
  right: EdgePrompt;
  /** Bis yang bisa diinteraksi (opsional). */
  bus?: BusStop;
  /** Pintu yang bisa dipakai masuk (opsional). */
  door?: DoorStop;
  /** NPC yang bisa diajak ngobrol (opsional). */
  npc?: NpcFriend;
  /** Isi obrolan khusus tempat ini; kosong = obrolan Fathir di depan rumah. */
  chat?: Record<string, ChatNode>;
  /**
   * Layar judul chapter: muncul sekali saat scene dibuka, menutup penuh
   * layar dengan latar hitam, lalu hilang sendiri sebelum pemain bisa jalan.
   */
  chapter?: { title: string; subtitle: string };
};

// NPC tetap (tidak jalan) yang bisa diajak ngobrol. Gambar Fathir-npc.png
// dipakai utuh untuk badannya; potret dialog diambil bagian atas saja
// (kepala sampai dada, logo sekolah kelihatan).
export type NpcFriend = {
  x: number;
  name: string;
  /** Geser naik/turun dari garis tanah (negatif = lebih ke atas/jauh). */
  y?: number;
  /** Skala gambar; makin kecil makin terlihat jauh. */
  scale?: number;
};

// Tinggi Fathir di layar. Gambar asli 142x327; badannya dari y=14 sampai
// y=317, jadi skala 0.26 membuat tingginya ±79 px, sepadan dengan pemain.
const FATHIR_SCALE = 0.26;

type ChatChoice = { text: string; textEn: string; next: string };

type ChatNode = {
  speaker: "fathir" | "kamu";
  text: string;
  textEn: string;
  /** Baris berikutnya; kosong = percakapan selesai. */
  next?: string;
  /** Pilihan jawaban; kalau ada, pemain memilih dulu. */
  choices?: ChatChoice[];
};

// Isi obrolan dengan Fathir (sementara).
const FATHIR_CHAT: Record<string, ChatNode> = {
  start: {
    speaker: "fathir",
    text: "loh mau ke mana?",
    textEn: "oh, where are you going?",
    choices: [
      {
        text: "mau melihat website kamu",
        textEn: "I want to see your website",
        next: "web0",
      },
      {
        text: "mau jalan jalan",
        textEn: "just going for a walk",
        next: "walk0",
      },
    ],
  },
  // Jawaban pilihan ikut tampil sebagai baris pemain (seperti "ok" /
  // "nanti saja"), baru Fathir membalas.
  web0: {
    speaker: "kamu",
    text: "mau melihat website kamu",
    textEn: "I want to see your website",
    next: "web1",
  },
  walk0: {
    speaker: "kamu",
    text: "mau jalan jalan",
    textEn: "just going for a walk",
    next: "walk1",
  },
  web1: {
    speaker: "fathir",
    text: "oh salken aku fathir",
    textEn: "oh, nice to meet you, I am Fathir",
    next: "web2",
  },
  web2: {
    speaker: "kamu",
    text: "hi",
    textEn: "hi",
  },
  walk1: {
    speaker: "fathir",
    text: "ohh...",
    textEn: "ohh...",
    next: "walk2",
  },
  walk2: {
    speaker: "fathir",
    text: "kamu udh lihat berita tv di rumah blum?",
    textEn: "have you seen the TV news at home?",
    next: "walk3",
  },
  walk3: {
    speaker: "fathir",
    text: "ada berita baru, coba saja lihat ",
    textEn: "there is new news, take a look ",
    choices: [
      { text: "ok", textEn: "ok", next: "ok1" },
      { text: "nanti saja", textEn: "maybe later", next: "later1" },
    ],
  },
  ok1: {
    speaker: "kamu",
    text: "ok",
    textEn: "ok",
  },
  later1: {
    speaker: "kamu",
    text: "nanti saja",
    textEn: "maybe later",
    next: "later2",
  },
  later2: {
    speaker: "fathir",
    text: "ok",
    textEn: "ok",
  },

  // --- Sapaan otomatis setelah berita TV ditonton -------------------------
  // Begitu pemain keluar rumah, Fathir langsung membuka percakapan ini.
  // Node yang sama dipakai lagi kalau pemain menolak: Fathir bertanya ulang.
  news0: {
    speaker: "fathir",
    text: "kamu sudah melihat beritanya kan?",
    textEn: "you have seen the news, right?",
    next: "news1",
  },
  news1: {
    speaker: "fathir",
    text: "apakah kamu mau melihatnya?",
    textEn: "do you want to see it?",
    choices: [
      { text: "ayo!", textEn: "let's go!", next: "newsAyo0" },
      { text: "gak dulu deh", textEn: "not right now", next: "newsNo0" },
    ],
  },
  newsAyo0: {
    speaker: "kamu",
    text: "ayo!",
    textEn: "let's go!",
    next: "newsAyo1",
  },
  newsAyo1: {
    speaker: "fathir",
    text: "kalau begitu ayo!",
    textEn: "then let's go!",
    next: "newsAyo2",
  },
  newsAyo2: {
    speaker: "fathir",
    text: "kalau begitu ayo naik bis ke malang!",
    textEn: "then let's take the bus to malang!",
    next: "newsAyo3",
  },
  newsAyo3: {
    speaker: "fathir",
    text: "lumayan, di malang pemandangannya bagus",
    textEn: "it is worth it, malang has great views",
    next: "newsAyo4",
  },
  newsAyo4: {
    speaker: "kamu",
    text: "AYO!",
    textEn: "LET'S GO!",
  },
  newsNo0: {
    speaker: "kamu",
    text: "gak dulu deh",
    textEn: "not right now",
    next: "newsNo1",
  },
  newsNo1: {
    speaker: "fathir",
    text: "oh...",
    textEn: "oh...",
    next: "newsNo2",
  },
  newsNo2: {
    speaker: "fathir",
    text: "ok",
    textEn: "ok",
  },

  // --- Sapaan setelah percakapan berita selesai ---------------------------
  // Pilihan sama, tapi balasan Fathir berbeda karena ia sudah menjelaskan.
  // Ajakannya sendiri baru muncul saat pemain memilih "mau jalan jalan".
  help: {
    speaker: "fathir",
    text: "ada yang bisa saya bantu?",
    textEn: "can I help you?",
    choices: [
      {
        text: "mau melihat website kamu",
        textEn: "I want to see your website",
        next: "web0b",
      },
      {
        text: "mau jalan jalan",
        textEn: "just going for a walk",
        next: "walk0b",
      },
    ],
  },
  web0b: {
    speaker: "kamu",
    text: "mau melihat website kamu",
    textEn: "I want to see your website",
    next: "web1b",
  },
  web1b: {
    speaker: "fathir",
    text: "oh, yang tadi itu ya",
    textEn: "oh, the one from earlier",
    next: "web2b",
  },
  web2b: {
    speaker: "fathir",
    text: "silahkan, masih sama kok",
    textEn: "go ahead, it is still the same",
    next: "web3b",
  },
  web3b: {
    speaker: "kamu",
    text: "ok makasih",
    textEn: "ok, thanks",
  },
  walk0b: {
    speaker: "kamu",
    text: "mau jalan jalan",
    textEn: "just going for a walk",
    next: "walk1b",
  },
  walk1b: {
    speaker: "fathir",
    text: "oh, jalan jalan lagi?",
    textEn: "oh, walking again?",
    // Lanjutannya dipilih di resolveChatNext: kalau pemain sudah menerima
    // ajakan, Fathir menyarankan naik bis; kalau belum, ia menawarkannya.
  },
  walk2b: {
    speaker: "fathir",
    text: "kalau mau ke malang, naik bis saja",
    textEn: "if you want to go to malang, just take the bus",
    next: "walk3b",
  },
  walk3b: {
    speaker: "kamu",
    text: "siap!",
    textEn: "got it!",
  },

  // --- Fathir menawarkan bis ke malang ------------------------------------
  // Muncul setelah pemain memilih "mau jalan jalan" tapi belum menerima
  // ajakan. Pemain yang memutuskan dulu, baru rute bis terbuka.
  busAsk0: {
    speaker: "fathir",
    text: "mau naik bis ke malang?",
    textEn: "want to take the bus to malang?",
    choices: [
      { text: "ayo!", textEn: "let's go!", next: "busAyo0" },
      { text: "gak dulu deh", textEn: "not right now", next: "busNo0" },
    ],
  },
  busAyo0: {
    speaker: "kamu",
    text: "ayo!",
    textEn: "let's go!",
    next: "busAyo1",
  },
  busAyo1: {
    speaker: "fathir",
    text: "sip, nanti kita naik bis ke malang",
    textEn: "cool, we will take the bus to malang later",
    next: "busAyo2",
  },
  busAyo2: {
    speaker: "kamu",
    text: "AYO!",
    textEn: "LET'S GO!",
  },
  busNo0: {
    speaker: "kamu",
    text: "gak dulu deh",
    textEn: "not right now",
    next: "busNo1",
  },
  busNo1: {
    speaker: "fathir",
    text: "oh... ok",
    textEn: "oh... ok",
  },
};

export const HOUSE_PLACE: OutdoorPlace = {
  key: "House",
  bgKey: "house-bg",
  bgPath: "/images/rumah-sore.png",
  groundRatio: 0.785,
  // Spawn di depan pintu rumah (pemain keluar lewat pintu kamar).
  startX: 464,
  // Fathir berdiri di depan sisi kanan rumah (di layar tampil di kiri
  // rumah), dinaikkan sedikit supaya terlihat lebih jauh ke ujung jalan.
  // Skala 0.265 -> tinggi ±80 px, sepadan dengan karakter pemain (±79 px).
  npc: { x: 380, name: "Fathir", y: -20, scale: 0.265 },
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
    options: [{ label: "kota", labelEn: "city", targetScene: "Kota" }, { label: "sekolah", labelEn: "school", targetScene: "Sekolah" }],
    storyOptions: [
      { label: "malang city(story)", targetScene: "MalangStory" },
    ],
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

// Obrolan Fathir di depan warung Malang: satu sapaan + tiga pilihan jawaban.
const MALANG_CHAT: Record<string, ChatNode> = {
  start: {
    speaker: "fathir",
    text: "ada yang bisa ku bantu?",
    textEn: "can I help you?",
    choices: [
      { text: "nih bang 2000", textEn: "here, 2000 sir", next: "uang2k" },
      { text: "nih 5000", textEn: "here, 5000", next: "uang5k" },
      { text: "kita ke mana nih", textEn: "where do we go now", next: "kemana" },
    ],
  },
  // Pilihan 1: dikira tukang parkir.
  uang2k: {
    speaker: "kamu",
    text: "nih bang 2000",
    textEn: "here, 2000 sir",
    next: "parkir1",
  },
  parkir1: {
    speaker: "fathir",
    text: "GUA BUKAN TUKANG PARKIR!",
    textEn: "I AM NOT A PARKING ATTENDANT!",
  },
  // Pilihan 2: dikasih 5000, Fathir malah bicara tidak jelas.
  uang5k: {
    speaker: "kamu",
    text: "nih 5000",
    textEn: "here, 5000",
    next: "limaribu1",
  },
  limaribu1: {
    speaker: "fathir",
    text: "lima ribu?",
    textEn: "five thousand?",
    next: "ngaco1",
  },
  ngaco1: {
    speaker: "fathir",
    text: "AMSSRBLHGSHARKM",
    textEn: "AMSSRBLHGSHARKM",
    next: "huh1",
  },
  huh1: {
    speaker: "kamu",
    text: "huh",
    textEn: "huh",
    next: "huh2",
  },
  huh2: {
    speaker: "kamu",
    text: "ngomong apasih dia",
    textEn: "what is he even saying",
  },
  // Pilihan 3: tanya arah jalan.
  kemana: {
    speaker: "kamu",
    text: "kita ke mana nih",
    textEn: "where do we go now",
    next: "sana1",
  },
  sana1: {
    speaker: "fathir",
    text: "silahkan lanjut ke sana",
    textEn: "please go on over there",
    next: "sana2",
  },
  sana2: {
    speaker: "kamu",
    text: "ke sana mana?",
    textEn: "over there where?",
    next: "sana3",
  },
  sana3: {
    speaker: "kamu",
    text: "kamu pernah ke sini?",
    textEn: "have you ever been here?",
    next: "sana4",
  },
  sana4: {
    speaker: "fathir",
    text: "belum :)",
    textEn: "no :)",
  },
};

// Tujuan cerita setelah naik bis: pemandangan malam di Malang
// (pemandanganmalam.png). Bis ada di kanan, menghadap kiri, dan tidak bisa
// dipakai kembali; Fathir berdiri di kiri bis.
export const MALANG_PLACE: OutdoorPlace = {
  key: "Malang",
  bgKey: "malang-bg",
  bgPath: "/images/pemandanganmalam.png",
  groundRatio: 0.76,
  // Muncul persis di depan moncong bis setelah turun.
  startX: 560,
  // Tepi kiri membuka scene cerita malam bersama Fathir (MalamScene).
  left: {
    label: "lihat pemandangan",
    labelEn: "see the view",
    arrow: "◀",
    targetScene: "MalamStory",
    // Tulisan panjang: digeser ke kanan supaya tidak terpotong tepi layar.
    x: 130,
  },
  right: { label: "bis", labelEn: "bus" },
  // Pemain dan Fathir dibuat lebih kecil di sini supaya terasa jauh dan
  // sepadan dengan bis yang besar.
  playerScale: 0.75,
  // Fathir berdiri di depan warung (bukan lagi di rerumputan kiri).
  npc: { x: 505, name: "Fathir", y: -20, scale: 0.195 },
  chat: MALANG_CHAT,
  chapter: { title: "malam meteor", subtitle: "chapter 1" },
  bus: {
    // Bis menonjol di kanan map dan terkunci: tidak bisa diajak kembali.
    // Sebagian badan bis keluar layar di kanan, hanya sisi depan yang tampak,
    // dan warung di tengah latar tetap kelihatan.
    x: 800,
    scale: 0.68,
    locked: true,
    // bus1.png aslinya menghadap kanan -> dicerminkan supaya menghadap kiri.
    flipX: true,
    options: [],
  },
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

// Teks UI kecil (pilihan jawaban, petunjuk tombol): resolusi tinggi +
// filter LINEAR, jadi tidak terlihat kotak-kotak walau game pixelArt.
function crisp<T extends Phaser.GameObjects.Text>(text: T): T {
  text.setResolution(8);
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
  // NPC tetap di depan rumah + petunjuk ngobrol di atas kepalanya.
  private friend?: Phaser.GameObjects.Image;
  private friendPrompt?: Phaser.GameObjects.Container;
  // Kotak dialog dan pilihan jawaban.
  private dialog?: Phaser.GameObjects.Container;
  private dialogTyper?: Typewriter;
  private dialogOpen = false;
  private dialogNodeId = "start";
  private dialogChoiceIndex = 0;
  private dialogChoiceRows: Phaser.GameObjects.Text[] = [];
  private dialogChoiceCursor?: Phaser.GameObjects.Text;
  private dialogOpenedAt = 0;
  private interactBlockedUntil = 0;
  // Obrolan yang sedang berjalan adalah sapaan berita (ditandai selesai
  // begitu kotak dialognya ditutup).
  private pendingNewsTalk = false;
  // Kertas save melayang di depan muka bis (mode player saja).
  private paper?: Phaser.GameObjects.Container;
  private paperPrompt?: Phaser.GameObjects.Container;
  // Layar judul chapter: pemain belum bisa jalan selagi ini terbuka.
  private chapterLayer?: Phaser.GameObjects.Container;
  private chapterOpen = false;
  private chapterOpenedAt = 0;
  private chapterClosing = false;

  constructor(place: OutdoorPlace) {
    super(place.key);
    this.place = place;
  }

  init(data?: { spawnX?: number }): void {
    // Dimuat dari simpanan: spawn dari simpanan dipakai di sini.
    this.spawnX = data?.spawnX ?? consumePendingSpawn(this.place.key);
  }

  // Ladang hijau luas: langit, gunung jauh, dan hamparan sawah bergaris.
  // Digambar di canvas supaya Malang tetap punya latar selagi gambarnya
  // belum ada. Filter LINEAR dipasang di create(), jadi tidak terlihat pixel.
  private ensureFieldBackground(): void {
    if (this.textures.exists(this.place.bgKey)) return;
    const w = 1408;
    const h = 768;
    const horizon = Math.round(h * 0.56);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Langit: biru muda ke hijau pucat di dekat horizon.
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#8ec9e8");
    sky.addColorStop(1, "#e8f2d6");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon);

    // Gunung jauh (dua lapis, makin dekat makin hijau).
    const mountain = (baseY: number, peak: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      const steps = 9;
      for (let i = 0; i <= steps; i++) {
        const x = (w / steps) * i;
        const up = i % 2 === 0 ? peak : peak * 0.55;
        ctx.lineTo(x, baseY - up);
      }
      ctx.lineTo(w, baseY);
      ctx.closePath();
      ctx.fill();
    };
    mountain(horizon + 8, 92, "#9dc0b4");
    mountain(horizon + 8, 52, "#7cae8c");

    // Hamparan ladang: hijau cerah di horizon, makin tua ke bawah.
    const field = ctx.createLinearGradient(0, horizon, 0, h);
    field.addColorStop(0, "#7cc24f");
    field.addColorStop(1, "#3f7f2f");
    ctx.fillStyle = field;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Garis-garis sawah: tipis dan rapat di kejauhan, melebar ke bawah.
    let y = horizon + 6;
    let gap = 5;
    while (y < h) {
      ctx.strokeStyle = "rgba(30, 82, 24, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      y += gap;
      gap += 2.4;
    }

    // Beberapa pohon kecil di garis horizon sebagai penanda jarak.
    const tree = (x: number, size: number) => {
      ctx.fillStyle = "#3f6b32";
      ctx.beginPath();
      ctx.arc(x, horizon - size * 0.6, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#5a4632";
      ctx.fillRect(x - size * 0.12, horizon - size * 0.6, size * 0.24, size * 0.9);
    };
    tree(180, 16);
    tree(760, 12);
    tree(1180, 18);

    this.textures.addCanvas(this.place.bgKey, canvas)?.setFilter(
      Phaser.Textures.FilterMode.LINEAR
    );
  }

  preload(): void {
    if (
      !this.place.proceduralBg &&
      this.place.bgPath &&
      !this.textures.exists(this.place.bgKey)
    ) {
      this.load.image(this.place.bgKey, this.place.bgPath);
    }
    if (this.place.bus && !this.textures.exists("bus-sprite")) {
      this.load.image("bus-sprite", "/images/bus1.png?v=2");
    }
    if (this.place.npc) {
      if (!this.textures.exists("fathir-npc")) {
        this.load.image("fathir-npc", "/images/Fathir-npc.png");
      }
      // Foto FTRMAN untuk balasan pemain (sama dengan dialog Jepri).
      if (!this.textures.exists("ftrman-action")) {
        this.load.image("ftrman-action", "/images/FTRMAN-action.png");
      }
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
    this.dialogOpen = false;
    this.pendingNewsTalk = false;
    this.dialog = undefined;
    this.dialogChoiceRows = [];
    this.dialogChoiceCursor = undefined;
    this.menuOpen = false;
    this.menuIndex = 0;
    this.menuRows = [];
    this.menu = undefined;
    this.paper = undefined;
    this.paperPrompt = undefined;
    this.chapterLayer = undefined;
    this.chapterOpen = false;
    this.chapterClosing = false;

    // --- Latar: gambar 1408x768 diskalakan selebar dunia ---
    // Malang belum punya gambar: ladang digambar sendiri di canvas.
    if (this.place.proceduralBg) this.ensureFieldBackground();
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
        .setFlipX(!!bus.flipX)
        .setDepth(4);
    }

    // --- Karakter ---
    const startX = this.spawnX ?? this.place.startX;
    this.shadow = this.add
      .image(startX, this.groundY, "outdoor-shadow")
      .setOrigin(0.5, 0.5)
      .setDepth(5);
    const playerScale = this.place.playerScale ?? 1;
    this.shadow.setScale(playerScale);
    this.player = this.add
      .sprite(startX, this.groundY, PLAYER_KEY_WALK_RIGHT, 0)
      .setOrigin(0.5, 1)
      .setScale(playerScale)
      .setDepth(6);

    // React (tombol Esc di overlay) menyuruh menu bis ditutup, lalu React
    // membuka pause. Tanpa handler ini menu bis akan tetap terlihat di
    // belakang pause.
    this.game.events.on("ftrman:close-bus-menu", () => {
      if (this.menuOpen) this.closeMenu();
    });

    // React memberi tahu setelah kertas dipakai buat menyimpan: kertas
    // hilang dan tidak muncul lagi di sesi ini.
    this.game.events.on("ftrman:paper-saved", () => {
      markPaperUsed();
      this.paper?.destroy();
      this.paper = undefined;
      this.paperPrompt?.setVisible(false);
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
      // Kalau simpanan dimuat dan ajakan sudah diterima, kertas langsung
      // melayang lagi di depan bis (mode player saja).
      this.maybeSpawnPaper();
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

    // --- Fathir berdiri di depan rumah ---
    if (this.place.npc) {
      const friend = this.place.npc;
      const friendScale = friend.scale ?? FATHIR_SCALE;
      // Gambar Fathir punya ±10 px kosong di bawah telapak kaki; geser turun
      // sedikit supaya kakinya benar-benar menyentuh tanah.
      const feetY = this.groundY + (friend.y ?? 0) + 10 * friendScale;
      buildFathirPortrait(this);
      this.add
        .image(friend.x, feetY, "outdoor-shadow")
        .setOrigin(0.5, 0.5)
        .setDepth(5)
        .setScale(1.1, 1);
      this.friend = this.add
        .image(friend.x, feetY, "fathir-npc")
        .setOrigin(0.5, 1)
        // Di bawah pemain (depth 6) supaya pemain yang lewat selalu di depan.
        .setDepth(5.4)
        .setScale(friendScale);
      this.friend.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      // Nama kecil tepat di atas kepala, sama seperti nama "jepri" di kamar.
      // y=14 di gambar asli = ujung rambut, jadi label ditaruh sedikit di atasnya.
      const nameY = feetY - this.friend.displayHeight + 14 * friendScale - 3;
      smooth(
        this.add
          .text(friend.x, nameY, friend.name, textStyle(13, 3))
          .setOrigin(0.5, 1)
          .setDepth(5.4)
      );
      // Petunjuk ngobrol: ikon gelembung pesan + huruf "F", di samping
      // badan Fathir (tidak menutupi namanya).
      drawChatBubble(this, "chat-bubble");
      const keyBadge = crisp(
        this.add
          .text(16, 0, "F", {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontStyle: "bold",
            fontSize: "15px",
            color: "#ffa52d",
            stroke: "#0b1220",
            strokeThickness: 3,
          })
          .setOrigin(0, 0.5)
      );
      this.friendPrompt = this.add
        .container(friend.x + 24, feetY - this.friend.displayHeight - 18, [
          this.add.image(0, 0, "chat-bubble").setOrigin(0.5, 0.5),
          keyBadge,
        ])
        .setDepth(10)
        .setVisible(false);

      // Berita TV sudah ditonton tapi Fathir belum membahasnya: begitu pemain
      // keluar rumah, Fathir langsung membuka percakapan (tanpa tekan F).
      // Jeda kecil supaya fade-in scene selesai dulu.
      if (
        !this.place.chat &&
        hasSeenMeteorNews() &&
        !hasFathirNewsTalked()
      ) {
        this.time.delayedCall(420, () => {
          if (!this.scene.isActive()) return;
          this.openChat("news0");
        });
      }
    }

    // --- Kamera jauh, ikut horizontal ---
    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, worldH);
    cam.setZoom(ZOOM);
    cam.setRoundPixels(true);
    cam.startFollow(this.player, true, 0.12, 0);
    cam.centerOn(this.player.x, worldH / 2);
    cam.fadeIn(320, 0, 0, 0);

    // --- Layar judul chapter (mis. "malam meteor" saat tiba di Malang) ---
    this.showChapter();
  }

  // Layar hitam penuh dengan judul chapter. Pemain belum bisa jalan sampai
  // layar ini memudar (otomatis setelah ±2,3 detik, atau tekan F/Esc).
  private showChapter(): void {
    const chapter = this.place.chapter;
    if (!chapter) return;
    // Layar judul hanya sekali per tempat: kembali dari scene cerita malam
    // tidak perlu menampilkan "malam meteor" lagi.
    if (chaptersShown.has(this.place.key)) return;
    chaptersShown.add(this.place.key);
    // Latar hitam dibuat besar sekali (empat kali layar) supaya apa pun
    // zoom kamera, seluruh layar tetap tertutup. Ukuran aslinya dirapikan
    // oleh layoutChapter() setelah kamera dihitung.
    const bg = this.add
      .rectangle(0, 0, 2400, 1400, 0x000000, 1)
      .setOrigin(0.5, 0.5);
    const title = smooth(
      this.add
        .text(0, -18, chapter.title, {
          fontFamily: "Georgia, 'Times New Roman', serif",
          fontSize: "56px",
          color: "#f6f1e3",
        })
        .setOrigin(0.5, 0.5)
    );
    const line = this.add
      .rectangle(0, 30, 120, 2, 0xf6f1e3, 0.45)
      .setOrigin(0.5, 0.5);
    const subtitle = smooth(
      this.add
        .text(0, 58, chapter.subtitle, {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: "24px",
          color: "#c9c2b2",
        })
        .setOrigin(0.5, 0.5)
    );

    // Titik (0,0) kontainer = titik tengah layar. Semua isi otomatis di
    // tengah, dan latar hitam mengikuti ukuran layar di layoutChapter().
    this.chapterLayer = this.add
      .container(0, 0, [bg, title, line, subtitle])
      .setDepth(100);
    this.chapterOpen = true;
    this.chapterClosing = false;
    this.chapterOpenedAt = this.time.now;
    this.layoutChapter();

    title.setAlpha(0);
    line.setAlpha(0);
    subtitle.setAlpha(0);
    this.tweens.add({
      targets: [title, line, subtitle],
      alpha: 1,
      duration: 700,
      ease: "Sine.easeOut",
    });
    this.time.delayedCall(2300, () => this.closeChapter());
  }

  // Pasang layar judul tepat di tengah layar dan selebar layar.
  private layoutChapter(): void {
    const layer = this.chapterLayer;
    if (!layer) return;
    const cam = this.cameras.main;
    // Hitung ulang area pandang supaya ukurannya sudah benar walau scene
    // baru dibuat (worldView baru terisi setelah render pertama).
    cam.preRender();
    const view = cam.worldView;
    const w = view.width;
    const h = view.height;
    layer.setPosition(view.centerX, view.centerY);
    const bg = layer.getAt(0) as Phaser.GameObjects.Rectangle;
    // Sedikit lebih besar dari layar: tidak ada celah di tepi.
    bg.setSize(w + 12, h + 12);
  }

  private closeChapter(): void {
    if (!this.chapterOpen || this.chapterClosing) return;
    this.chapterClosing = true;
    const layer = this.chapterLayer;
    if (!layer) {
      this.chapterOpen = false;
      return;
    }
    this.tweens.add({
      targets: layer,
      alpha: 0,
      duration: 500,
      ease: "Sine.easeIn",
      onComplete: () => {
        layer.destroy();
        if (this.chapterLayer === layer) this.chapterLayer = undefined;
        this.chapterOpen = false;
        this.chapterClosing = false;
      },
    });
  }

  // Layar judul bisa diloncati: F, Esc, Spasi, atau sentuhan layar.
  private updateChapter(): void {
    if (this.chapterClosing) return;
    // Ikuti kamera: kalau kamera bergeser sedikit, layar hitam tetap menutup.
    this.layoutChapter();
    if (this.time.now - this.chapterOpenedAt < 450) return;
    const skip =
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      Phaser.Input.Keyboard.JustDown(this.keyEsc) ||
      Phaser.Input.Keyboard.JustDown(this.cursors.space) ||
      touchInput.interactPressed;
    if (!skip) return;
    touchInput.interactPressed = false;
    this.closeChapter();
  }

  // --- Obrolan dengan Fathir ---
  // startId dipakai sapaan otomatis; tanpa itu, sapaan dipilih dari progres:
  // "help" kalau percakapan berita sudah lewat, "start" kalau belum.
  private openChat(startId?: string): void {
    if (this.dialogOpen || this.time.now < this.interactBlockedUntil) return;
    const start = startId ?? this.defaultChatStart();
    this.dialogOpen = true;
    this.pendingNewsTalk = start === "news0";
    this.player.stop();
    this.player.setTexture(this.playerSheet, 0);
    this.friendPrompt?.setVisible(false);
    this.showChatNode(start);
  }

  // Isi obrolan tempat ini: MALANG_CHAT di ladang, FATHIR_CHAT di rumah.
  private get chat(): Record<string, ChatNode> {
    return this.place.chat ?? FATHIR_CHAT;
  }

  // Sapaan awal obrolan manual (tanpa startId dari ajakan otomatis).
  private defaultChatStart(): string {
    if (this.place.chat) return "start";
    return hasFathirNewsTalked() ? "help" : "start";
  }

  // Gambar satu baris obrolan (kotak di bawah) plus pilihan jawaban kalau ada.
  private showChatNode(id: string): void {
    const node = this.chat[id];
    if (!node) {
      this.closeChat();
      return;
    }
    // Pilihan "mau jalan jalan" sudah diambil -> berita TV kamar menyala.
    if (id === "walk0" || id === "walk0b") markWalkTalked();
    // Pemain memilih "ayo!": rute bis ke malang terbuka setelah ini.
    if (id === "newsAyo0" || id === "busAyo0") markFathirTripAccepted();
    this.dialogNodeId = id;
    this.dialogChoiceIndex = 0;
    this.dialogChoiceRows = [];
    this.dialogChoiceCursor = undefined;
    this.dialogTyper?.stop();
    this.dialogTyper = undefined;
    this.dialog?.destroy();
    this.dialog = undefined;

    const view = this.cameras.main.worldView;
    const boxW = Math.min(view.width - 40, 620);
    const boxH = 66;
    const boxX = view.centerX - boxW / 2;
    const boxY = view.bottom - boxH - 18;
    // Karakter (potret) berdiri di atas kotak dialog, menempel di tepi atas
    // kiri kotak, seperti sebelumnya.
    const portraitH = 110;
    const items: Phaser.GameObjects.GameObject[] = [];

    // Area klik layar penuh (paling bawah): klik = lanjut / tutup.
    const screenHit = this.add
      .zone(view.centerX, view.centerY, view.width, view.height)
      .setInteractive();
    screenHit.on("pointerdown", () => this.advanceChat());
    items.push(screenHit);

    // Panel hitam + garis putih, sama seperti kotak dialog di kamar.
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.9);
    panel.fillRect(boxX, boxY, boxW, boxH);
    panel.lineStyle(2, 0xffffff, 1);
    panel.strokeRect(boxX + 1, boxY + 1, boxW - 2, boxH - 2);
    items.push(panel);

    // Setiap pembicara punya gambar: Fathir potret kepala-dada, FTRMAN
    // memakai foto FTRMAN-action.png (sama seperti dialog Jepri).
    const isFathir = node.speaker === "fathir";
    const portraitKey = isFathir ? "fathir-portrait" : "ftrman-action";
    const portraitSrc = this.textures
      .get(portraitKey)
      .getSourceImage() as HTMLImageElement;
    const portraitW = Math.round(portraitH * (portraitSrc.width / portraitSrc.height));
    const portrait = this.add
      .image(boxX + 8, boxY + 2, portraitKey)
      .setOrigin(0, 1);
    portrait.setDisplaySize(portraitW, portraitH);
    portrait.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    items.push(portrait);
    const nameX = boxX + 8 + portraitW + 6;

    // Nama kecil persis di samping gambar, di tepi atas kotak.
    items.push(
      smooth(
        this.add
          .text(
            nameX,
            boxY - 2,
            isFathir ? this.place.npc!.name : "FTRMAN",
            {
              fontFamily: "Arial, Helvetica, sans-serif",
              fontStyle: "bold",
              fontSize: "15px",
              color: "#ffffff",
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
    // Isi dialog di dalam kotak, selebar kotak. Teks muncul satu per satu;
    // klik/tekan untuk langsung menampilkan semuanya.
    const body = smooth(
      this.add.text(boxX + 12, boxY + 14, "", {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "17px",
        color: "#ffffff",
        wordWrap: { width: boxW - 26 },
      })
    );
    items.push(body);
    this.dialogTyper = typeText(this, body, t(node.text, node.textEn), {
      speed: 20,
    });

    if (node.choices?.length) {
      // Panel pilihan jawaban: kecil, di kanan atas kotak dialog.
      const rowH = 28;
      const choiceW = Math.min(view.width - 80, 260);
      const choiceH = node.choices.length * rowH + 24;
      const choiceX = boxX + boxW - choiceW - 4;
      const choiceY = Math.max(view.top + 8, boxY - choiceH - 8);
      const choicePanel = this.add.graphics();
      choicePanel.fillStyle(0x0b1220, 0.92);
      choicePanel.fillRect(choiceX, choiceY, choiceW, choiceH);
      choicePanel.lineStyle(2, 0xffd08a, 0.9);
      choicePanel.strokeRect(choiceX + 1, choiceY + 1, choiceW - 2, choiceH - 2);
      items.push(choicePanel);

      const firstY = choiceY + 8 + rowH / 2;
      this.dialogChoiceRows = node.choices.map((choice, i) => {
        const row = crisp(
          this.add
            .text(choiceX + 20, firstY + i * rowH, t(choice.text, choice.textEn), {
              fontFamily: "Arial, Helvetica, sans-serif",
              fontStyle: "bold",
              fontSize: "16px",
              color: "#ffffff",
            })
            .setOrigin(0, 0.5)
        );
        const hit = this.add
          .rectangle(choiceX + 8, firstY + i * rowH, choiceW - 16, rowH, 0xffffff, 0)
          .setOrigin(0, 0.5)
          .setInteractive({ useHandCursor: true });
        hit.on("pointerdown", () => {
          this.dialogChoiceIndex = i;
          this.confirmChatChoice();
        });
        items.push(hit);
        items.push(row);
        return row;
      });
      this.dialogChoiceCursor = crisp(
        this.add
          .text(choiceX + 8, firstY, "\u25b6", {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontSize: "11px",
            color: "#ffd08a",
          })
          .setOrigin(0, 0.5)
      );
      items.push(this.dialogChoiceCursor);
      items.push(
        crisp(
          this.add
            .text(
              choiceX + choiceW - 6,
              choiceY + choiceH - 3,
              t("[W/S] pilih \u00b7 [F] ok", "[W/S] choose \u00b7 [F] ok"),
              {
                fontFamily: "Arial, Helvetica, sans-serif",
                fontStyle: "bold",
                fontSize: "11px",
                color: "#d5deea",
              }
            )
            .setOrigin(1, 1)
        )
      );
    } else {
      // Panah lanjut di kanan bawah kotak.
      const hint = crisp(
        this.add
          .text(boxX + boxW - 12, boxY + boxH - 8, "\u25bc", {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontSize: "11px",
            color: "#ffffff",
          })
          .setOrigin(1, 1)
      );
      this.tweens.add({
        targets: hint,
        alpha: 0.35,
        duration: 420,
        yoyo: true,
        repeat: -1,
      });
      items.push(hint);
    }

    this.dialog = this.add.container(0, 0, items).setDepth(20);
    this.dialogOpenedAt = this.time.now;
    this.refreshChatChoices();
  }

  private refreshChatChoices(): void {
    this.dialogChoiceRows.forEach((row, i) => {
      row.setColor(i === this.dialogChoiceIndex ? "#ffffff" : "#b8c2cf");
    });
    const active = this.dialogChoiceRows[this.dialogChoiceIndex];
    if (this.dialogChoiceCursor && active) this.dialogChoiceCursor.y = active.y;
  }

  // Lanjut ke baris berikutnya / tutup. Diabaikan kalau sedang memilih.
  private advanceChat(): void {
    // Masih mengetik: klik/tekan pertama langsung menampilkan semua teks.
    if (this.dialogTyper && !this.dialogTyper.done) {
      this.dialogTyper.finish();
      return;
    }
    const node = this.chat[this.dialogNodeId];
    if (!node || node.choices?.length) return;
    if (this.time.now - this.dialogOpenedAt < 200) return;
    const next = this.resolveChatNext(this.dialogNodeId);
    if (next) this.showChatNode(next);
    else this.closeChat();
  }

  // Lanjutan sebuah node. Sebagian node bercabang menurut progres, mis.
  // Fathir baru menyarankan bis kalau pemain sudah menerima ajakannya.
  private resolveChatNext(id: string): string | undefined {
    if (id === "walk1b") {
      return hasFathirTripAccepted() ? "walk2b" : "busAsk0";
    }
    return this.chat[id]?.next;
  }

  private confirmChatChoice(): void {
    const node = this.chat[this.dialogNodeId];
    const choice = node?.choices?.[this.dialogChoiceIndex];
    if (!choice) return;
    this.showChatNode(choice.next);
  }

  private updateChat(): void {
    const node = this.chat[this.dialogNodeId];
    if (!node) {
      this.closeChat();
      return;
    }
    const choices = node.choices;
    if (choices?.length) {
      const up =
        Phaser.Input.Keyboard.JustDown(this.keyUp) ||
        Phaser.Input.Keyboard.JustDown(this.keyW);
      const down =
        Phaser.Input.Keyboard.JustDown(this.keyDown) ||
        Phaser.Input.Keyboard.JustDown(this.keyS);
      if (up || down) {
        this.dialogChoiceIndex =
          (this.dialogChoiceIndex + (down ? 1 : -1) + choices.length) %
          choices.length;
        this.refreshChatChoices();
      }
      if (
        Phaser.Input.Keyboard.JustDown(this.keyF) ||
        touchInput.interactPressed
      ) {
        touchInput.interactPressed = false;
        this.confirmChatChoice();
      }
      return;
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      touchInput.interactPressed
    ) {
      touchInput.interactPressed = false;
      this.advanceChat();
    }
  }

  private closeChat(): void {
    this.dialogTyper?.stop();
    this.dialogTyper = undefined;
    this.dialog?.destroy();
    this.dialog = undefined;
    this.dialogChoiceRows = [];
    this.dialogChoiceCursor = undefined;
    this.dialogOpen = false;
    // Percakapan berita selesai (diterima atau ditolak): ajakan otomatis
    // tidak diulang lagi saat pemain keluar rumah.
    if (this.pendingNewsTalk) {
      this.pendingNewsTalk = false;
      markFathirNewsTalked();
    }
    // Jangan langsung buka lagi kalau tombol F masih tertekan.
    this.interactBlockedUntil = this.time.now + 400;
    // Baru selesai mengobrol: kalau ajakan diterima, kertas save melayang
    // muncul di depan muka bis.
    this.maybeSpawnPaper();
  }

  // Munculkan kertas save melayang di depan muka bis. Syarat: tempat ini
  // punya bis (scene House), mode player, ajakan Fathir sudah diterima,
  // dan kertas belum dipakai buat menyimpan di sesi ini.
  private maybeSpawnPaper(): void {
    if (this.paper || !this.place.bus || this.place.bus.locked) return;
    if (!isPlayerMode()) return;
    if (!hasFathirTripAccepted() || hasPaperUsed()) return;
    drawSavePaper(this, "save-paper");
    const startX = this.place.npc?.x ?? PAPER_X;
    const targetY = this.groundY - PAPER_ABOVE_GROUND;
    const paperImg = this.add.image(0, 0, "save-paper").setOrigin(0.5, 0.5);
    paperImg.setInteractive({ useHandCursor: true });
    paperImg.on("pointerdown", () => this.openSavePaper());
    const label = smooth(
      this.add.text(0, 0, t("ambil kertas", "take paper"), textStyle(15, 3)).setOrigin(0.5, 0.5)
    );
    const keyHint = smooth(
      this.add.text(0, 16, "[F]", textStyle(12, 3)).setOrigin(0.5, 0.5).setColor("#ffd08a")
    );
    this.paperPrompt = this.add
      .container(PAPER_X, targetY - 52, [label, keyHint])
      .setDepth(11)
      .setVisible(false);
    // Kertas muncul dari arah Fathir, lalu turun ke depan muka bis.
    this.paper = this.add
      .container(startX, targetY - 70, [paperImg])
      .setDepth(11)
      .setAlpha(0);
    // Terbang dari arah Fathir ke depan muka bis, lalu melayang pelan.
    this.tweens.add({
      targets: this.paper,
      x: PAPER_X,
      y: targetY,
      alpha: 1,
      angle: 6,
      duration: 950,
      ease: "Sine.easeOut",
      onComplete: () => {
        if (!this.paper) return;
        this.tweens.add({
          targets: this.paper,
          y: targetY - 6,
          angle: -4,
          duration: 1300,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
        });
      },
    });
  }

  // Interact kertas: React membuka popup kertas (mode save game).
  private openSavePaper(): void {
    this.paperPrompt?.setVisible(false);
    this.game.events.emit("ftrman:open-save-paper", {
      scene: this.place.key,
      spawnX: Math.round(this.player.x),
    });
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
      .container(edge.x ?? x, this.groundY - 130, items)
      .setDepth(10)
      .setVisible(false);
  }

  update(_time: number, delta: number): void {
    if (this.leaving) return;

    // --- Layar judul chapter masih tampil: pemain belum bisa jalan ---
    if (this.chapterOpen) {
      this.updateChapter();
      return;
    }

    // --- Dialog Fathir terbuka: pemain berhenti, input untuk dialog saja ---
    if (this.dialogOpen) {
      this.updateChat();
      return;
    }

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
    // Bis terkunci (mis. bis yang sudah membawa pemain ke Malang) tidak
    // menampilkan petunjuk dan tidak bisa dibuka menunya.
    const nearBus =
      !!bus && !bus.locked && Math.abs(this.player.x - BUS_INTERACT_X) <= 110;
    const door = this.place.door;
    const nearDoor = !!door && Math.abs(this.player.x - door.x) <= 44;
    const friend = this.place.npc;
    const nearFriend = !!friend && Math.abs(this.player.x - friend.x) <= 46;
    const nearPaper =
      !!this.paper && Math.abs(this.player.x - PAPER_X) <= PAPER_NEAR;
    // Kalau ada bis yang bisa dinaiki, petunjuk kiri diganti petunjuk bis.
    // Bis terkunci (Malang) tidak punya petunjuk, jadi tulisan tepi kiri tetap ada.
    const busOwnsLeftEdge = !!bus && !bus.locked;
    this.leftPrompt.setVisible(nearLeft && !busOwnsLeftEdge);
    this.rightPrompt.setVisible(nearRight);
    if (nearLeft && !busOwnsLeftEdge)
      this.leftPrompt.y = this.groundY - 130 + this.bob();
    if (nearRight) this.rightPrompt.y = this.groundY - 130 + this.bob();
    if (bus) this.busPrompt.setVisible(nearBus && !nearDoor && !nearPaper);
    this.paperPrompt?.setVisible(nearPaper && !nearDoor);
    this.friendPrompt?.setVisible(nearFriend && !nearDoor);
    // Petunjuk pintu rumah (mis. "masuk rumah" + [F]) selalu ikut posisi
    // pemain; sebelumnya petunjuk ini dibuat tapi tidak pernah ditampilkan.
    if (this.doorPrompt) {
      this.doorPrompt.setVisible(nearDoor);
      if (nearDoor) this.doorPrompt.y = this.place.door!.promptY + this.bob();
    }

    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      touchInput.interactPressed
    ) {
      touchInput.interactPressed = false;
      if (nearDoor && door) {
        this.goTo(door.targetScene, door.spawnX);
        return;
      }
      if (nearPaper) {
        this.openSavePaper();
        return;
      }
      if (nearFriend && this.time.now >= this.interactBlockedUntil) {
        this.openChat();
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
    // Rute cerita cuma muncul setelah pemain menjawab "ayo!" ke ajakan
    // Fathir. Kalau pemain menolak, rute ini belum ada di menu bis.
    this.menuOptions = [
      ...(hasFathirTripAccepted()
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

    // Teks petunjuk dibuat 15 px + resolusi tinggi: ukuran 13 px terlalu
    // kecil setelah zoom kamera 0,8, jadi huruf "s" terbaca seperti "g".
    this.menuHint = crisp(
      this.add
        .text(
          0,
          h / 2 - 15,
                    t("[W/S] pilih \u00b7 [F] ok", "[W/S] choose \u00b7 [F] ok"),
          menuTextStyle(15, 2)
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
    this.menuHint
      .setText(t("[W/S] pilih \u00b7 [F] ok", "[W/S] choose \u00b7 [F] ok"))
      .setColor("#c9d4e2")
      .setFontSize(15);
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
      // Dummy: rute belum ada. Teks sengaja lebih besar dari petunjuk tombol
      // supaya kata "soon" tetap jelas.
      this.menuHint
        .setText(t("coming soon", "coming soon"))
        .setColor("#ffd08a")
        .setFontSize(18);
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
