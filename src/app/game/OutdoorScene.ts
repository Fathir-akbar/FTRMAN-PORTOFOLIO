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
  hasF4IntroDone,
  hasFathirNewsTalked,
  hasFathirTripAccepted,
  hasMeteorFallen,
  hasPaperUsed,
  hasPaper2Used,
  hasSeenMeteorNews,
  hasStoryStarted,
  hasSwordHeld,
  hasWakeUpShown,
  hasZombieDefeated,
  hasZombie2Defeated,
  hasBossDefeated,
  hasF4HelperUnlocked,
  hasLabCutsceneDone,
  getExtraZombiesDefeated,
  markBossDefeated,
  markF4HelperUnlocked,
  markExtraZombieDefeated,
  markF4IntroDone,
  markFathirNewsTalked,
  markFathirTripAccepted,
  markPaperUsed,
  markPaper2Used,
  markSwordHeld,
  markWakeUpShown,
  markZombieDefeated,
  markZombie2Defeated,
  markWalkTalked,
  snapshotProgress,
} from "./progress";
import { playSceneMusic } from "./music";
import {
  consumePendingSpawn,
  FIRST_SAVE_NAME,
  isPlayerMode,
  upsertNamedSave,
} from "./saveData";
import { touchInput } from "./touchInput";
import { updateFootsteps } from "./footsteps";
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

// Animasi FTRMAN terbangun di TempatKosong (ftrmanbangun.png): semua pose
// tidur sampai berdiri digambar berjajar dalam satu gambar. Jarak antarpose
// tidak rata dan ada 9 pose, jadi potongan grid tetap akan memotong badan.
// Karena itu batas tiap pose dicari dari kolom kosongnya (buildWakeFrames);
// file gambarnya tidak diubah sama sekali. Animasi berhenti di frame 8
// (pose ke-8 dari 1, indeks 7): tingginya 137 px (y 124-260) dan tengah
// badannya 24,2 px dari tepi kiri potongannya. Pose ke-9 (berdiri penuh)
// tidak dipakai. Frame berdiri karakter normal (hero-walk-right frame 0)
// tingginya 79 px dan badannya di tengah frame 64 px. Skala bangun
// disamakan ke tinggi 79 px itu, lalu frame 8 ditaruh pas di posisi pemain
// (kaki dan tengah badan), supaya langsung nyambung ke karakter diam utama
// saat animasi selesai.
const WAKE_KEY = "ftrman-bangun";
// Frame 8 (pose ke-8 dari 1, indeks 7): animasi berhenti di sini, lalu
// langsung ganti ke karakter diam utama. Pose ke-9 tidak dipakai.
const WAKE_LAST_FRAME = 7;
const WAKE_FRAME8_H = 137;
const WAKE_FRAME8_CENTER_REL_X = 24.2;
const WAKE_STANDING_HERO_H = 79;
// Lama FTRMAN tergeletak tidur sebelum mulai bangun (ms).
const WAKE_SLEEP_MS = 3000;
// Jeda tampil tiap pose saat bangun (pose 1 sampai frame 8). Makin besar
// makin pelan: bangunnya dibuat lambat dan berat, bukan loncat cepat.
const WAKE_STEP_MS = [600, 650, 700, 700, 750, 850, 900];
// Batas bawah karakter di gambar asli (px dari atas gambar 360): tiap pose
// kakinya mentok di y \u00b1260-265, jadi sprite digeser turun sebesar ini
// supaya kaki benar-benar menyentuh garis tanah (bukan melayang).
const WAKE_FLOOR_Y = 262;
// Jumlah pose hasil potongan gambar bangun (dibangun ulang tiap sesi
// game baru, karena tekstur Phaser dibuang saat game ditutup).
let wakePoseCount = 0;

// Cari batas tiap pose dari kolom kosong gambarnya, lalu daftarkan tiap
// pose sebagai frame tekstur sendiri ("wake0", "wake1", ...). Pose
// dipisahkan celah kolom kosong selebar >= 4 px; badan sendiri tidak
// punya celah selebar itu di tengahnya.
function buildWakeFrames(scene: Phaser.Scene): number {
  const texture = scene.textures.get(WAKE_KEY);
  // Pose sudah dipotong di sesi game ini? Pakai saja, tidak dipotong ulang.
  // Pengecekan ke tekstur, bukan variabel luar, karena variabel luar tidak
  // ikut hilang saat game ditutup lalu dibuka lagi.
  if (texture.has("wake0")) {
    let count = 0;
    while (texture.has(`wake${count}`)) count++;
    wakePoseCount = count;
    return count;
  }
  const src = texture.getSourceImage() as HTMLImageElement;
  const w = src.width;
  const h = src.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return 0;
  ctx.drawImage(src, 0, 0);
  const data = ctx.getImageData(0, 0, w, h).data;
  const colHas: boolean[] = [];
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      if (data[row + x * 4 + 3] > 10) colHas[x] = true;
    }
  }
  const segments: Array<[number, number]> = [];
  let start = -1;
  let last = -1;
  let gap = 0;
  for (let x = 0; x < w; x++) {
    if (colHas[x]) {
      if (start < 0) start = x;
      last = x;
      gap = 0;
    } else if (start >= 0 && ++gap >= 4) {
      segments.push([start, last]);
      start = -1;
      gap = 0;
    }
  }
  if (start >= 0) segments.push([start, last]);
  const poses = segments.filter(([a, b]) => b - a + 1 >= 20);
  poses.forEach(([a, b], i) => {
    texture.add(`wake${i}`, 0, a, 0, b - a + 1, h);
  });
  wakePoseCount = poses.length;
  return wakePoseCount;
}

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

// Potret dialog F4: bulatan gelap dengan cincin biru muda dan tulisan
// "F4", plus garis-garis suara kecil. Digambar sendiri di canvas supaya
// tidak perlu file gambar baru.
function buildF4Portrait(scene: Phaser.Scene): void {
  if (scene.textures.exists("f4-portrait")) return;
  const size = 160;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // Latar gelap.
  const bg = ctx.createRadialGradient(80, 80, 10, 80, 80, 90);
  bg.addColorStop(0, "#1b2b3a");
  bg.addColorStop(1, "#080c14");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  // Cincin cahaya.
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
  // Tulisan F4.
  ctx.fillStyle = "#dff6ff";
  ctx.font = "bold 54px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("F4", 80, 76);
  // Garis suara di bawah.
  ctx.fillStyle = "#8fe7ff";
  [6, 12, 8, 14, 9].forEach((h, i) => {
    ctx.fillRect(56 + i * 12, 112 - h, 5, h * 2 * 0.5);
  });
  scene.textures
    .addCanvas("f4-portrait", canvas)
    ?.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

// Pedang FTRMAN: bilah biru muda bercahaya, gagang emas dan kayu.
// Digambar sendiri di tekstur supaya bisa dipegang tanpa file gambar baru.
const SWORD_TEX_W = 34;
const SWORD_TEX_H = 84;
function drawSwordTexture(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  g.setVisible(false);
  const cx = SWORD_TEX_W / 2;
  // Aura energi di sekeliling bilah.
  g.fillStyle(0x8fe7ff, 0.16);
  g.fillEllipse(cx, 30, 26, 62);
  // Bilah.
  g.fillStyle(0xdfefff, 1);
  g.fillTriangle(cx, 3, cx - 5, 14, cx + 5, 14);
  g.fillRect(cx - 5, 14, 10, 38);
  g.fillStyle(0x9fd6f5, 1);
  g.fillRect(cx + 1, 14, 4, 38);
  // Pelindung (guard).
  g.fillStyle(0xd8b45a, 1);
  g.fillRect(cx - 11, 52, 22, 5);
  // Gagang.
  g.fillStyle(0x4a3222, 1);
  g.fillRect(cx - 3, 57, 6, 16);
  // Ujung gagang.
  g.fillStyle(0xd8b45a, 1);
  g.fillCircle(cx, 77, 4);
  g.generateTexture(key, SWORD_TEX_W, SWORD_TEX_H);
  g.destroy();
}

// --- FTRMAN berpedang -------------------------------------------------
// Jalan dan lari masing-masing pakai lembar sendiri (ftrmanswordwalk.png
// dan ftrmanswordrun.png, 6 frame 140x140). Tebas dan mati masih dari
// lembar ftrman-sword-sheet.png: baris 0-1 jalan/lari lama (tidak dipakai
// lagi), baris 2 tebas (frame 12-17), baris 3 mati (18-23).
const SWORD_KEY = "ftrman-sword-sheet";
const SWORD_WALK_KEY = "ftrman-sword-walk";
const SWORD_RUN_KEY = "ftrman-sword-run";
const SWORD_FRAME_W = 140;
const SWORD_FRAME_H = 140;
// Skala gambar berpedang supaya tingginya sepadan dengan pemain biasa.
const SWORD_SCALE = 0.85;

// --- Zombie (public/images/zombie.png) ---------------------------------
// Lembar gambar berisi 5 baris animasi: WALK (RIGHT) 6 frame, AGGRESSIVE
// WALK (RIGHT) 7 frame, TAKING DAMAGE 5 frame, DYING 9 frame, DEATH 3
// frame. Tiap baris dipotong jadi frame sendiri (ukuran tiap baris beda)
// supaya animasinya tidak bergeser.
const ZOMBIE_KEY = "zombie-sheet";
const ZOMBIE_SCALE = 1.55;
// Turunkan sedikit supaya telapak kaki zombie pas di garis bayangannya.
const ZOMBIE_Y_OFFSET = 8;
// Kecepatan jalan zombie (px per ms): jalannya biasa lalu agresif kalau
// sudah dekat.
const ZOMBIE_WALK_SPEED = 0.055;
const ZOMBIE_AGGRO_SPEED = 0.08;
// Jarak zombie berhenti di depan pemain lalu menyerang.
const ZOMBIE_STOP_GAP = 46;
// Jarak awal zombie muncul di kanan pemain (di luar layar).
const ZOMBIE_SPAWN_GAP = 420;
// HP zombie dan besar damage pedang: 3 tebasan untuk mengalahkannya.
const ZOMBIE_HP = 100;
const SWORD_DAMAGE = 40;
// Lama satu ayunan pedang (ms) dan jeda antarayunan. Sama dengan panjang
// animasi serang 6 frame (14 fps).
const SWING_MS = 430;
const SWING_COOLDOWN_MS = 430;
// Damage per serangan zombie dan jeda serangannya.
const ZOMBIE_ATTACK_DAMAGE = 10;
const ZOMBIE_ATTACK_GAP_MS = 1300;
// Jumlah zombie tambahan setelah zombie kedua.
const EXTRA_ZOMBIES = 12;

// --- Bos zombie di ujung kanan gua (public/images/boszombie.png) --------
// Lembar gambar 600x327 berisi 4 baris pose: jalan 12 frame, lari 8 frame,
// mati 9 frame, dan hantam tanah 7 frame. Label teks di kiri atas tiap baris
// tidak ikut terpotong karena crop per frame diambil dari kotak badannya.
const BOSS_KEY = "boss-zombie-sheet";
// Bos zombie pertama dibuat mudah dikalahkan (tanpa zombi kecil). Setelah
// kalah, muncul 3 bos zombie yang menyerang bersama dan jauh lebih sakit.
const BOSS_HP = 200;
const BOSS_SCALE = 2.4;
const BOSS_Y_OFFSET = 10;
const BOSS_WALK_SPEED = 0.045;
const BOSS_AGGRO_SPEED = 0.055;
const BOSS_STOP_GAP = 64;
const BOSS_ATTACK_DAMAGE = 10;
const BOSS_ATTACK_GAP_MS = 1600;

// --- Gelombang 3 bos zombie setelah bos pertama kalah -------------------
const SQUAD_BOSS_HP = 500;
const SQUAD_BOSS_DAMAGE = 18;
const SQUAD_BOSS_ATTACK_GAP_MS = 1200;
const SQUAD_BOSS_WALK_SPEED = 0.06;
const SQUAD_BOSS_AGGRO_SPEED = 0.08;
const SQUAD_BOSS_XS = [340, 510, 680];

// --- F4 sebagai bantuan (public/images/F4help.png) -----------------------
// Lembar 600x300 berisi 10 frame 120x150 (2 baris x 5 kolom). Frame 0-4
// terbang menebas ke kanan, frame 5-9 urutan mendarat; frame ke-10
// (indeks 9) adalah pose berdiri.
const F4HELP_KEY = "f4-help-sheet";
const F4HELP_FRAME_W = 120;
const F4HELP_FRAME_H = 150;
const F4HELP_FRAME_COUNT = 10;
const F4HELP_STAND_FRAME = 9;
const F4HELP_SCALE = 0.74;
// Jeda 5 detik sebelum F4 bisa dipanggil lagi.
const F4_SUMMON_COOLDOWN_MS = 5000;
const F4HELP_FLY_Y = 16;
// Pemain baru "dilihat" bos kalau sudah sedekat ini dengan ujung kanan gua.
const BOSS_ACTIVATE_RANGE = 560;
// Jarak posisi bos dari tepi kanan gambar dalamtanah terakhir (sebelum
// gambar ujunggua.png).
const BOSS_POST_MARGIN = 90;

// --- Ujung gua ---------------------------------------------------------
// Satu gambar penutup (ujunggua.png) ditambahkan setelah 5 gambar gua.
const END_BG_KEY = "tempat-kosong-end-bg";
const END_NEAR = 66;
// Jarak titik interaksi "lanjutkan?" dari tepi kanan dunia.
const END_INTERACT_MARGIN = 70;
// Jarak zombi kecil tambahan dari bos saat bos mulai mengejar.
const BOSS_MINION_OFFSETS = [-170, 130];

// Tiap frame disimpan sebagai kotak sendiri [x0, y0, x1, y1] yang pas dengan
// badannya. Ini penting untuk baris lari: sebagian pose kakinya lebih tinggi
// di lembar aslinya, jadi kalau dipotong per baris penuh badannya terlihat
// melayang saat animasi lari diputar.
type BossRowFrames = {
  name: string;
  boxes: Array<[number, number, number, number]>;
};
const BOSS_ROWS: BossRowFrames[] = [
  {
    name: "walk",
    boxes: [
      [10, 16, 53, 72], [60, 16, 101, 72], [107, 16, 150, 72],
      [157, 16, 199, 72], [206, 16, 247, 72], [255, 16, 296, 72],
      [303, 16, 344, 72], [352, 16, 393, 72], [401, 16, 442, 72],
      [449, 16, 491, 72], [498, 16, 540, 72], [547, 16, 589, 72],
    ],
  },
  {
    name: "aggro",
    boxes: [
      [8, 96, 63, 150], [67, 97, 123, 150], [126, 96, 181, 150],
      [185, 97, 239, 150], [242, 97, 300, 148], [304, 98, 358, 150],
      [362, 98, 416, 150], [420, 98, 473, 150],
    ],
  },
  {
    name: "dying",
    boxes: [
      [9, 171, 66, 228], [69, 171, 124, 235], [131, 179, 190, 228],
      [196, 189, 257, 228], [261, 194, 322, 228], [326, 196, 389, 235],
      [392, 202, 452, 235], [456, 206, 521, 235], [526, 206, 591, 235],
    ],
  },
  {
    name: "slam",
    boxes: [
      [16, 257, 66, 317], [93, 251, 154, 324], [174, 258, 239, 324],
      [264, 253, 329, 324], [357, 257, 426, 324], [444, 262, 508, 324],
      [531, 257, 581, 317],
    ],
  },
];

function buildBossFrames(scene: Phaser.Scene): void {
  const texture = scene.textures.get(BOSS_KEY);
  if (!texture || texture.has("boss-walk-0")) return;
  for (const row of BOSS_ROWS) {
    row.boxes.forEach(([x0, y0, x1, y1], i) => {
      texture.add(`boss-${row.name}-${i}`, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    });
  }
}

// Loker tempat FTRMAN bisa bersembunyi dari zombie (digambar sendiri).
const LOCKER_TEX_W = 58;
const LOCKER_TEX_H = 104;
const LOCKER_NEAR = 58;
function drawLockerTexture(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  g.setVisible(false);
  // Bayangan badan + rangka logam.
  g.fillStyle(0x2f3a3a, 1);
  g.fillRect(2, 0, LOCKER_TEX_W - 4, LOCKER_TEX_H);
  g.fillStyle(0x56635f, 1);
  g.fillRect(5, 3, LOCKER_TEX_W - 10, LOCKER_TEX_H - 9);
  // Pintu kiri & kanan (loker dua pintu).
  g.fillStyle(0x6d7a74, 1);
  g.fillRect(8, 7, 20, 85);
  g.fillRect(30, 7, 20, 85);
  g.lineStyle(1, 0x2f3a3a, 1);
  g.strokeRect(8, 7, 20, 85);
  g.strokeRect(30, 7, 20, 85);
  // Celah udara atas.
  g.lineStyle(1, 0x2f3a3a, 0.9);
  for (let y = 15; y <= 25; y += 4) {
    g.lineBetween(12, y, 24, y);
    g.lineBetween(34, y, 46, y);
  }
  // Gagang pintu.
  g.fillStyle(0xe0e6e4, 1);
  g.fillRect(24, 46, 3, 10);
  g.fillRect(31, 46, 3, 10);
  // Kaki loker.
  g.fillStyle(0x1f2928, 1);
  g.fillRect(4, LOCKER_TEX_H - 6, 8, 6);
  g.fillRect(LOCKER_TEX_W - 12, LOCKER_TEX_H - 6, 8, 6);
  g.generateTexture(key, LOCKER_TEX_W, LOCKER_TEX_H);
  g.destroy();
}

// Posisi loker di sepanjang gua (dunia 1200 x 5 = 6000 px).
const LOCKER_XS = [900, 1900, 2900, 3900, 4900, 5520];

type Enemy = {
  kind: "zombie" | "boss";
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  hp: number;
  maxHp: number;
  state: "approach" | "hurt" | "dying" | "dead";
  hurtUntil: number;
  attackUntil: number;
  nextAttackAt: number;
  safeUntil: number;
  passive: boolean;
  hpBar: Phaser.GameObjects.Graphics;
  hpText?: Phaser.GameObjects.Text;
  // Bos berdiri diam di ujung kanan sampai pemain mendekat.
  dormant?: boolean;
  homeX?: number;
  // Jalan mondar-mandir pelan saat pemain bersembunyi di loker.
  patrolDir?: number;
  patrolMin?: number;
  patrolMax?: number;
  attackDamage: number;
  attackGapMs: number;
  stopGap: number;
};

type ZombieRow = { name: string; y: number; h: number; x: number; w: number; count: number };
const ZOMBIE_ROWS: ZombieRow[] = [
  { name: "walk", y: 21, h: 51, x: 2, w: 50, count: 6 },
  { name: "aggro", y: 87, h: 53, x: 2, w: 50, count: 7 },
  { name: "damage", y: 153, h: 54, x: 4, w: 50, count: 5 },
  { name: "dying", y: 221, h: 52, x: 0, w: 66, count: 9 },
  { name: "death", y: 293, h: 27, x: 6, w: 73, count: 3 },
];

function buildZombieFrames(scene: Phaser.Scene): void {
  const texture = scene.textures.get(ZOMBIE_KEY);
  if (!texture || texture.has("walk-0")) return;
  for (const row of ZOMBIE_ROWS) {
    for (let i = 0; i < row.count; i++) {
      texture.add(
        `${row.name}-${i}`,
        0,
        row.x + i * row.w,
        row.y,
        row.w,
        row.h
      );
    }
  }
}

// Potret bulat untuk bar HP (kiri bawah): gambar karakter FTRMAN di dalam
// lingkaran putih bergaris hitam. Digambar di canvas, tanpa file baru.
function drawHudPortrait(scene: Phaser.Scene, key: string): void {
  if (scene.textures.exists(key)) return;
  const size = 72;
  const r = 34;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, r - 4, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  if (scene.textures.exists(PLAYER_KEY_WALK_RIGHT)) {
    const img = scene.textures
      .get(PLAYER_KEY_WALK_RIGHT)
      .getSourceImage() as HTMLImageElement;
    const scale = 0.86;
    const dw = PLAYER_FRAME_W * scale;
    const dh = PLAYER_FRAME_H * scale;
    ctx.drawImage(
      img,
      0,
      0,
      PLAYER_FRAME_W,
      PLAYER_FRAME_H,
      size / 2 - dw / 2,
      size / 2 - dh / 2 + 4,
      dw,
      dh
    );
  }
  ctx.restore();
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
  ctx.stroke();
  scene.textures
    .addCanvas(key, canvas)
    ?.setFilter(Phaser.Textures.FilterMode.LINEAR);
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

// Kertas save kedua muncul di TempatKosong, tepat di kanan posisi spawn
// FTRMAN (180) setelah animasi bangun selesai ("di mana ini?"). Diambil
// dengan F / klik seperti kertas pertama di depan bis.
const PAPER2_X = 280;
const PAPER2_NEAR = 56;

// Tempat yang layar judul chapternya sudah tampil di sesi ini.
const chaptersShown = new Set<string>();

export type OutdoorPlace = {
  key: string;
  bgKey: string;
  /** Lebar dunia (px). Kosong = WORLD_W. Tempat kosong dibuat lebih panjang. */
  worldW?: number;
  /** Latar diulang ke kanan sebanyak ini kali (default 1). */
  bgRepeat?: number;
  /** Kosong + proceduralBg=true = latar digambar sendiri (tanpa file gambar). */
  bgPath?: string;
  /** Skala karakter pemain (default 1). Kecil = terasa lebih jauh. */
  playerScale?: number;
  /** Latar dibuat di canvas (dipakai Malang selagi belum ada gambarnya). */
  proceduralBg?: boolean;
  /**
   * Latar dibuat sendiri di canvas untuk tempat kosong (setelah meteor
   * jatuh). Polos dan gelap, sengaja dibuat beda dari ladang hijau
   * (`proceduralBg`) supaya tidak tertukar.
   */
  emptyBg?: boolean;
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

// Pembicara dialog: Fathir, FTRMAN ("kamu" = balasan pilihan lama),
// dan di tempat kosong: FTRMAN sendiri, F4, serta "misterius" (F4 sebelum
// namanya disebut).
type ChatSpeaker = "fathir" | "kamu" | "ftrman" | "f4" | "misterius";

type ChatNode = {
  speaker: ChatSpeaker;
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
    next: "walk2",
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

// Obrolan pertama dengan F4 (AI di dalam tubuh FTRMAN). Diputar otomatis
// begitu animasi bangun selesai. Dua pilihan jawaban bertemu lagi di node
// "join", lalu berlanjut ke permintaan memakai pedang. Node "sword_end"
// dibuka setelah pedang diambil ("ayo kita lanjutkan tuan").
const TEMPAT_KOSONG_CHAT: Record<string, ChatNode> = {
  wake0: {
    speaker: "ftrman",
    text: "apa yang telah terjadi?",
    textEn: "what has happened?",
    next: "wake1",
  },
  wake1: {
    speaker: "ftrman",
    text: "aku benar benar tidak ingat",
    textEn: "I really do not remember",
    next: "wake2",
  },
  wake2: {
    speaker: "misterius",
    text: "kau pingsan",
    textEn: "you fainted",
    next: "wake3",
  },
  wake3: {
    speaker: "ftrman",
    text: "hah siapa di sana???",
    textEn: "huh, who is there???",
    next: "wake4",
  },
  wake4: {
    speaker: "misterius",
    text: "tunggu kamu lupa aku??",
    textEn: "wait, did you forget me??",
    next: "wake5",
  },
  wake5: {
    speaker: "misterius",
    text: "biar aku cek tubuh mu",
    textEn: "let me check your body",
    next: "wake6",
  },
  wake6: {
    speaker: "ftrman",
    text: "!",
    textEn: "!",
    next: "wake7",
  },
  wake7: {
    speaker: "misterius",
    text: "ya, otak mu mengalami lupa ingatan yang lumayan serius",
    textEn: "yes, your brain has a fairly serious memory loss",
    next: "wake8",
  },
  wake8: {
    speaker: "misterius",
    text: "biarkan aku memperkenalkan diriku kembali",
    textEn: "let me introduce myself again",
    next: "wake9",
  },
  wake9: {
    speaker: "misterius",
    text: "perkenalkan aku F4, AI yang selalu membantu dirimu di manapun",
    textEn: "I am F4, the AI that always helps you anywhere",
    next: "wake10",
  },
  wake10: {
    speaker: "f4",
    text: "jika kamu bertanya aku ada di mana",
    textEn: "if you ask where I am",
    next: "wake11",
  },
  wake11: {
    speaker: "f4",
    text: "aku berada di dalam tubuhmu",
    textEn: "I am inside your body",
    choices: [
      { text: "sejak kapan?..", textEn: "since when?..", next: "pilih1" },
      { text: "berarti kamu...", textEn: "so you are...", next: "pilih2" },
    ],
  },
  // Pilihan 1: sejak kapan F4 masuk ke tubuh FTRMAN.
  pilih1: {
    speaker: "ftrman",
    text: "sejak kapan kamu masuk ke dalam tubuhku?",
    textEn: "since when did you get inside my body?",
    next: "pilih1a",
  },
  pilih1a: {
    speaker: "f4",
    text: "dahulu anda sendiri yang merancang saya, dan memberikan sebuah persetujuan untuk melindungi anda",
    textEn: "long ago you designed me yourself, and gave an approval to protect you",
    next: "pilih1b",
  },
  pilih1b: {
    speaker: "f4",
    text: "dan kabar buruk, aku tidak sempat menyelamatkan yang lain",
    textEn: "and the bad news, I could not save the others",
    next: "pilih1c",
  },
  pilih1c: {
    speaker: "f4",
    text: "dan kabar baiknya, anda selamat",
    textEn: "and the good news, you survived",
    next: "join",
  },
  // Pilihan 2: apakah F4 yang menyelamatkan FTRMAN.
  pilih2: {
    speaker: "ftrman",
    text: "berarti kamu yang menyelamatkan aku tadi?",
    textEn: "so you are the one who saved me?",
    next: "pilih2a",
  },
  pilih2a: {
    speaker: "f4",
    text: "tentu saja tuan",
    textEn: "of course, master",
    next: "join",
  },
  // Kedua pilihan bertemu di sini.
  join: {
    speaker: "f4",
    text: "untuk yang lainnya saya... kurang tau keadaannya",
    textEn: "for the others I... do not know their condition",
    next: "join1",
  },
  join1: {
    speaker: "ftrman",
    text: "kalau begitu kita harus selamatkan semuanya!",
    textEn: "then we must save them all!",
    next: "join2",
  },
  join2: {
    speaker: "f4",
    text: "sebentar dulu ftrman",
    textEn: "wait a moment, ftrman",
    next: "join3",
  },
  join3: {
    speaker: "f4",
    text: "kau harus menggunakan pedang untuk berjaga jaga, karena aku mendengar suara aneh",
    textEn: "you should use a sword to stay ready, because I hear a strange sound",
    next: "join4",
  },
  join4: {
    speaker: "ftrman",
    text: "baiklah",
    textEn: "alright",
  },
  // Dibuka setelah pedangnya diambil (tekan F di "pick up").
  sword_end: {
    speaker: "ftrman",
    text: "wow pedang ini dari mana?",
    textEn: "wow, where did this sword come from?",
    next: "sword_end2",
  },
  sword_end2: {
    speaker: "f4",
    text: "kau yang menciptakannya tuan, dan kau tidak memberitahu aku",
    textEn: "you created it, master, and you did not tell me",
    next: "sword_end3",
  },
  sword_end3: {
    speaker: "f4",
    text: "ayo kita lanjutkan tuan",
    textEn: "let us go on, master",
  },
  // Dibuka otomatis setelah zombie pertama di tempat kosong dikalahkan.
  zombie1: {
    speaker: "ftrman",
    text: "HAAH?!",
    textEn: "HAAH?!",
    next: "zombie2",
  },
  zombie2: {
    speaker: "ftrman",
    text: "ini salah satu dari mereka yang tidak selamat???",
    textEn: "is this one of those who did not survive???",
    next: "zombie3",
  },
  zombie3: {
    speaker: "f4",
    text: "dari data yang ku tangkap",
    textEn: "from the data I captured",
    next: "zombie4",
  },
  zombie4: {
    speaker: "f4",
    text: "ini bukan salah satu dari mereka yang terkena meteor",
    textEn: "this is not one of those hit by the meteor",
    next: "zombie5",
  },
  zombie5: {
    speaker: "f4",
    text: "tetapi ini semacam experimen gagal dari sebuah lab",
    textEn: "this is some kind of failed experiment from a lab",
  },
  // Dibuka saat bos zombie di ujung gua mulai mengejar.
  boss1: {
    speaker: "ftrman",
    text: "itu zombi besar?!",
    textEn: "that's a giant zombie?!",
    next: "boss2",
  },
  boss2: {
    speaker: "f4",
    text: "tenang, aku akan ada di sisi mu",
    textEn: "relax, I will be by your side",
  },
  // Bantuan F4 saat darah FTRMAN tinggal 10%.
  f4_rescue1: {
    speaker: "f4",
    text: "FTRMAN!",
    textEn: "FTRMAN!",
  },
  f4_rescue2: {
    speaker: "f4",
    text: "kau bisa memanggil ku jika butuh bantuan",
    textEn: "you can call me if you need help",
  },
  // Gelombang 3 bos zombie setelah bos pertama kalah.
  boss_wave1: {
    speaker: "ftrman",
    text: "eh?!",
    textEn: "eh?!",
    next: "boss_wave2",
  },
  boss_wave2: {
    speaker: "ftrman",
    text: "ada banyak sekali zombinya!",
    textEn: "there are so many zombies!",
    next: "boss_wave3",
  },
  boss_wave3: {
    speaker: "f4",
    text: "tetap maju dan lawan!",
    textEn: "keep moving forward and fight!",
  },
};

// Tempat kosong sementara setelah meteor jatuh.
// Pemain muncul di sini setelah dialog terakhir di scene malam
// ("akh terlambat") -- tidak kembali ke parkiran Malang. Kedua tepi
// ditutup dulu: labelnya cuma "..." tanpa tujuan, karena lanjutannya
// belum dibuat. Latarnya digambar sendiri (emptyBg) supaya tempat ini
// tidak terlihat seperti ladang hijau. Dunia dibuat lebih lebar (worldW)
// supaya jalannya terasa lebih panjang saat F4 menyuruh maju.
export const TEMPAT_KOSONG_PLACE: OutdoorPlace = {
  key: "TempatKosong",
  bgKey: "tempat-kosong-bg",
  bgPath: "/images/dalamtanah.png",
  worldW: 1200,
  // Gambar gua diulang ke kanan sampai lima kali, jadi dunianya 5x lebih panjang.
  bgRepeat: 5,
  // Garis tanah mengikuti jalan setapak di gambar dalamtanah.png.
  groundRatio: 0.63,
  startX: 180,
  left: { label: "...", labelEn: "..." },
  right: { label: "...", labelEn: "..." },
  emptyBg: true,
  chat: TEMPAT_KOSONG_CHAT,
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
  private keyE!: Phaser.Input.Keyboard.Key;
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
  // Peringatan "skip?" yang muncul setelah tombol "skip" di kotak dialog
  // ditekan. Pemain harus memilih dulu sebelum dialog diloncati.
  private skipConfirm?: Phaser.GameObjects.Container;
  private skipConfirmRows: Phaser.GameObjects.Text[] = [];
  private skipConfirmCursor?: Phaser.GameObjects.Text;
  private skipConfirmIndex = 0;
  private dialogOpenedAt = 0;
  private interactBlockedUntil = 0;
  // Obrolan yang sedang berjalan adalah sapaan berita (ditandai selesai
  // begitu kotak dialognya ditutup).
  private pendingNewsTalk = false;
  // Kertas save melayang di depan muka bis (mode player saja).
  private paper?: Phaser.GameObjects.Container;
  private paperPrompt?: Phaser.GameObjects.Container;
  private paperX = PAPER_X;
  // Kertas save kedua di TempatKosong (setelah animasi bangun selesai).
  private paper2?: Phaser.GameObjects.Container;
  private paper2Prompt?: Phaser.GameObjects.Container;
  // Layar judul chapter: pemain belum bisa jalan selagi ini terbuka.
  private chapterLayer?: Phaser.GameObjects.Container;
  private chapterOpen = false;
  private malangAutosaved = false;
  private chapterOpenedAt = 0;
  private chapterClosing = false;
  // Animasi bangun FTRMAN di tempat kosong: pemain belum bisa jalan
  // selama animasi diputar (sekali saja saat pertama tiba dari cerita
  // malam, bukan saat simpanan dimuat langsung ke tempat ini).
  private wakeUpRequested = false;
  private wakeUpPlaying = false;
  // Dialog F4 sudah dijadwalkan (supaya tidak dijadwalkan dua kali).
  private f4IntroScheduled = false;

  // --- Cerita F4 di tempat kosong ---------------------------------------
  // Aksi yang dijalankan setelah kotak dialog terakhir ditutup (mis. mulai
  // memunculkan pedang). Kosong = tidak ada lanjutan.
  private chatEndAction?: () => void;
  // Panel tujuan (objective) di kiri atas layar: teks tujuan di kiri,
  // animasi 3 garis "F4 sedang bicara" di kanan.
  private objective?: Phaser.GameObjects.Container;
  private objectiveText?: Phaser.GameObjects.Text;
  private objectiveBars: Phaser.GameObjects.Rectangle[] = [];
  // Pedang: muncul dari cahaya yang berkumpul, lalu "pick up".
  private sword?: Phaser.GameObjects.Image;
  private swordPrompt?: Phaser.GameObjects.Container;
  private swordReady = false;
  private swordHeld = false;
  // --- Musuh zombie + ayunan pedang + HP ------------------------------
  // Satu zombie muncul dari kanan setelah dialog pedang selesai.
  private zombie?: Enemy;
  // Bos zombie di ujung kanan gua (gambar terakhir).
  private boss?: Enemy;
  private bossIntroShown = false;
  private bossIntroPanning = false;
  private bossFightStartX?: number;
  private worldCenterY = 0;
  private zombieScheduled = false;
  private nextZombieScheduled = false;
  // Loker persembunyian + status pemain sedang bersembunyi.
  private lockerPrompt?: Phaser.GameObjects.Container;
  private lockerPromptLabel?: Phaser.GameObjects.Text;
  private hiddenLockerIndex = -1;
  // Dua zombi kecil yang muncul saat melawan bos.
  private bossMinions: Enemy[] = [];
  private bossMinionsSpawned = false;
  // 3 bos zombie gelombang kedua (menyerang bersama setelah bos pertama kalah).
  private bossSquad: Enemy[] = [];
  private bossWaveTriggered = false;
  // Posisi bos di ujung kanan gambar dalamtanah terakhir.
  private bossHomeX = 0;
  // Interaksi "lanjutkan?" di ujung gua + pesan dummy-nya.
  private endPrompt?: Phaser.GameObjects.Container;
  private endNotice?: Phaser.GameObjects.Container;
  // Pemain sedang mati (HP habis) lalu bangkit lagi di titik mulai bertarung.
  private dying = false;
  // Posisi pemain saat pertarungan dimulai (titik ulang setelah mati).
  private fightStartX?: number;
  // Waktu mulai ayunan pedang (-1 = tidak sedang mengayun).
  private swingStartAt = -1;
  private swingHitDone = false;
  private nextSwingAt = 0;
  private attackQueued = false;
  // HP pemain (0-100) + bar HP kiri bawah.
  private playerHp = 100;
  private hpBarShown = 100;
  private hpDisplay?: Phaser.GameObjects.Container;
  private hpBar?: Phaser.GameObjects.Graphics;
  // --- Bantuan F4 -------------------------------------------------------
  // Adegan F4 datang saat darah FTRMAN 10% (sekali per pertarungan bos).
  private f4RescueTriggered = false;
  // Selama adegan/gerakan F4 berlangsung, pemain dan musuh diam dulu.
  private f4CutsceneActive = false;
  // Tombol F4 kanan layar sudah muncul (bisa dipanggil dengan E).
  private f4SummonUnlocked = false;
  // F4 sedang terbang memanggil bantuan (dari tombol E).
  private f4SummonBusy = false;
  private f4SummonQueued = false;
  // Dialog F4 sudah dijadwalkan (setelah simpanan kedua): pemain diam dulu
  // sampai dialognya muncul.
  private f4IntroPending = false;
  // Batas gerak pemain selama tahap "ambil pedang": tidak bisa keliling map
  // dulu, ke kiri mentok di dekat pedang.
  private arenaMinX?: number;
  private arenaMaxX?: number;
  private f4Sprite?: Phaser.GameObjects.Sprite;
  private f4Button?: Phaser.GameObjects.Container;
  private f4CooldownText?: Phaser.GameObjects.Text;
  private f4CooldownUntil = 0;

  constructor(place: OutdoorPlace) {
    super(place.key);
    this.place = place;
  }

  init(data?: { spawnX?: number; wakeUp?: boolean }): void {
    // Dimuat dari simpanan: spawn dari simpanan dipakai di sini.
    // wakeUp hanya dari cerita malam (kedatangan pertama di TempatKosong).
    this.wakeUpRequested = !!data?.wakeUp;
    this.spawnX = data?.spawnX ?? consumePendingSpawn(this.place.key);
    this.malangAutosaved = false;
    playSceneMusic(this.place.key);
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

  // Tempat kosong sementara setelah meteor jatuh: langit malam gelap
  // tanpa bintang, tanah abu-abu polos tanpa pohon, objek, atau pintu.
  // Sengaja dibuat beda dari ladang hijau (`ensureFieldBackground`) supaya
  // tempat ini terasa hampa. Batasnya gelap supaya latar terasa berhenti
  // di tengah jalan.
  private ensureEmptyBackground(): void {
    if (this.textures.exists(this.place.bgKey)) return;
    const w = 1408;
    const h = 768;
    const horizon = Math.round(h * this.place.groundRatio);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Langit malam gelap ke kelabu dekat horizon.
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#0d1020");
    sky.addColorStop(1, "#2b2f3a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon);

    // Tanah abu-abu gelap, makin gelap ke bawah. Sengaja polos.
    const ground = ctx.createLinearGradient(0, horizon, 0, h);
    ground.addColorStop(0, "#4a4d45");
    ground.addColorStop(1, "#23241f");
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Tanah retak samar: garis tipis ke bawah seperti permukaan kosong.
    ctx.strokeStyle = "rgba(12, 12, 10, 0.5)";
    ctx.lineWidth = 2;
    for (const x of [220, 520, 940, 1180]) {
      ctx.beginPath();
      ctx.moveTo(x, horizon);
      ctx.lineTo(x + 28, h);
      ctx.stroke();
    }
    // Garis tanah.
    ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(w, horizon);
    ctx.stroke();

    // Kabut gelap di tepi kiri & kanan supaya latar terasa berhenti.
    const edgeFade = (x0: number, x1: number) => {
      const fade = ctx.createLinearGradient(x0, 0, x1, 0);
      fade.addColorStop(0, "rgba(6, 6, 10, 1)");
      fade.addColorStop(1, "rgba(6, 6, 10, 0)");
      ctx.fillStyle = fade;
      ctx.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), h);
    };
    edgeFade(0, 380);
    edgeFade(w, w - 380);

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
    if (this.place.npc && !hasLabCutsceneDone()) {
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
    // Animasi bangun hanya untuk tempat kosong (setelah meteor jatuh).
    if (this.place.emptyBg && !this.textures.exists(WAKE_KEY)) {
      this.load.image(WAKE_KEY, "/images/ftrmanbangun.png");
    }
    // Tempat kosong juga memakai dialog FTRMAN sendiri (tanpa NPC Fathir).
    if (this.place.emptyBg && !this.textures.exists("ftrman-action")) {
      this.load.image("ftrman-action", "/images/FTRMAN-action.png");
    }
    // Zombie: hanya di tempat kosong.
    if (this.place.emptyBg && !this.textures.exists(ZOMBIE_KEY)) {
      this.load.image(ZOMBIE_KEY, "/images/zombie.png");
    }
    // Lembar gambar FTRMAN berpedang (jalan, lari, serang, mati).
    if (this.place.emptyBg && !this.textures.exists(SWORD_KEY)) {
      this.load.spritesheet(
        SWORD_KEY,
        "/images/ftrman-sword-sheet.png?v=4",
        { frameWidth: SWORD_FRAME_W, frameHeight: SWORD_FRAME_H }
      );
    }
    if (this.place.emptyBg && !this.textures.exists(SWORD_WALK_KEY)) {
      this.load.spritesheet(
        SWORD_WALK_KEY,
        "/images/ftrmanswordwalk.png?v=4",
        { frameWidth: SWORD_FRAME_W, frameHeight: SWORD_FRAME_H }
      );
    }
    if (this.place.emptyBg && !this.textures.exists(SWORD_RUN_KEY)) {
      this.load.spritesheet(
        SWORD_RUN_KEY,
        "/images/ftrmanswordrun.png?v=4",
        { frameWidth: SWORD_FRAME_W, frameHeight: SWORD_FRAME_H }
      );
    }
    if (this.place.emptyBg && !this.textures.exists(BOSS_KEY)) {
      this.load.image(BOSS_KEY, "/images/boszombie.png");
    }
    if (this.place.emptyBg && !this.textures.exists(F4HELP_KEY)) {
      this.load.spritesheet(F4HELP_KEY, "/images/F4help.png", {
        frameWidth: F4HELP_FRAME_W,
        frameHeight: F4HELP_FRAME_H,
      });
    }
    if (this.place.emptyBg && !this.textures.exists(END_BG_KEY)) {
      this.load.image(END_BG_KEY, "/images/ujunggua.png");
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
    this.skipConfirm = undefined;
    this.skipConfirmRows = [];
    this.skipConfirmIndex = 0;
    this.menuOpen = false;
    this.menuIndex = 0;
    this.menuRows = [];
    this.menu = undefined;
    this.paper = undefined;
    this.paperPrompt = undefined;
    this.paperX = PAPER_X;
    this.paper2 = undefined;
    this.paper2Prompt = undefined;
    this.chapterLayer = undefined;
    this.chapterOpen = false;
    this.chapterClosing = false;
    this.wakeUpPlaying = false;
    this.f4IntroScheduled = false;
    this.f4IntroPending = false;
    this.arenaMinX = undefined;
    this.arenaMaxX = undefined;
    this.chatEndAction = undefined;
    this.objective = undefined;
    this.objectiveText = undefined;
    this.objectiveBars = [];
    this.sword = undefined;
    this.swordPrompt = undefined;
    this.swordReady = false;
    this.swordHeld = false;
    this.zombie = undefined;
    this.boss = undefined;
    this.zombieScheduled = false;
    this.nextZombieScheduled = false;
    this.lockerPrompt = undefined;
    this.lockerPromptLabel = undefined;
    this.hiddenLockerIndex = -1;
    this.bossMinions = [];
    this.bossMinionsSpawned = false;
    this.bossSquad = [];
    this.bossWaveTriggered = false;
    this.bossHomeX = 0;
    this.bossIntroShown = false;
    this.bossIntroPanning = false;
    this.bossFightStartX = undefined;
    this.endPrompt = undefined;
    this.endNotice = undefined;
    this.dying = false;
    this.fightStartX = undefined;
    this.swingStartAt = -1;
    this.swingHitDone = false;
    this.nextSwingAt = 0;
    this.attackQueued = false;
    this.playerHp = 100;
    this.hpBarShown = 100;
    this.hpDisplay = undefined;
    this.hpBar = undefined;
    this.f4RescueTriggered = false;
    this.f4CutsceneActive = false;
    this.f4SummonUnlocked = false;
    this.f4SummonBusy = false;
    this.f4SummonQueued = false;
    this.f4Sprite = undefined;
    this.f4Button = undefined;
    this.f4CooldownText = undefined;
    this.f4CooldownUntil = 0;

    // --- Latar: gambar 1408x768 diskalakan selebar dunia ---
    // Malang belum punya gambar: ladang digambar sendiri di canvas.
    if (this.place.proceduralBg) this.ensureFieldBackground();
    if (this.place.emptyBg) {
      if (!this.place.bgPath) this.ensureEmptyBackground();
      buildF4Portrait(this);
      drawSwordTexture(this, "ftrman-sword");
      buildZombieFrames(this);
      this.buildZombieAnims();
      buildBossFrames(this);
      this.buildBossAnims();
      this.buildF4HelpAnims();
      this.buildSwordAnims();
      drawHudPortrait(this, "hud-portrait");
      drawLockerTexture(this, "cave-locker");
    }
    const source = this.textures
      .get(this.place.bgKey)
      .getSourceImage() as HTMLImageElement;
    const tileW = this.place.worldW ?? WORLD_W;
    const bgRepeat = this.place.bgRepeat ?? 1;
    const mainW = tileW * bgRepeat;
    const worldH = Math.round((source.height / source.width) * tileW);
    this.groundY = Math.round(worldH * this.place.groundRatio);

    // Gambar ilustrasi (bukan pixel art) -> pakai filter halus, bukan NEAREST.
    this.textures
      .get(this.place.bgKey)
      .setFilter(Phaser.Textures.FilterMode.LINEAR);

    for (let i = 0; i < bgRepeat; i++) {
      this.add
        .image(i * tileW, 0, this.place.bgKey)
        .setOrigin(0, 0)
        .setDisplaySize(tileW, worldH)
        .setDepth(0);
    }

    // Gambar ujung gua (ujunggua.png) ditambahkan setelah gambar terakhir.
    // Skalanya disamakan dengan gambar gua: 1 px gambar = 1 px dunia. Lalu
    // gambar digeser vertikal supaya jalan setapaknya sejajar groundY.
    let worldW = mainW;
    if (this.place.emptyBg && this.textures.exists(END_BG_KEY)) {
      const endSource = this.textures
        .get(END_BG_KEY)
        .getSourceImage() as HTMLImageElement;
      const endScale = tileW / source.width;
      const endW = Math.round(endSource.width * endScale);
      const endDisplayH = Math.round(endSource.height * endScale);
      const endTop = Math.round(this.groundY - endDisplayH * 0.65);
      this.add
        .image(mainW, endTop, END_BG_KEY)
        .setOrigin(0, 0)
        .setDisplaySize(endW, endDisplayH)
        .setDepth(0);
      this.textures.get(END_BG_KEY).setFilter(Phaser.Textures.FilterMode.LINEAR);
      worldW = mainW + endW;
    }
    this.worldW = worldW;
    this.worldCenterY = worldH / 2;
    // Bos tetap di ujung kanan gambar dalamtanah terakhir (sebelum ujunggua).
    this.bossHomeX = mainW - BOSS_POST_MARGIN;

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
    if (this.place.emptyBg) this.buildZombieAnims();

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

    // Loker persembunyian + bos zombie + titik "lanjutkan?" di ujung gua.
    if (this.place.emptyBg) {
      this.buildLockers();
      this.buildEndPrompt();
      if (!hasBossDefeated()) this.spawnBoss();
    }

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

    // React memberi tahu setelah kertas kedua dipakai buat menyimpan.
    // Setelah simpanan dibuat, dialog F4 masuk sendiri 2 detik kemudian.
    this.game.events.on("ftrman:paper2-saved", () => {
      markPaper2Used();
      this.paper2?.destroy();
      this.paper2 = undefined;
      this.paper2Prompt?.setVisible(false);
      this.scheduleF4Intro(2000);
    });

    // --- Input ---
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey("A", false);
    this.keyD = this.input.keyboard!.addKey("D", false);
    this.keyF = this.input.keyboard!.addKey("F", false);
    this.keyE = this.input.keyboard!.addKey("E", false);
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

    // Klik kiri mouse (atau tap layar) = tebas pedang. Diproses di update()
    // supaya klik untuk dialog/pilihan/menu tidak ikut menebas.
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0) return;
      this.attackQueued = true;
      // Klik kiri di layar judul chapter = lanjut (sama seperti F/Esc/Spasi).
      if (
        this.chapterOpen &&
        !this.chapterClosing &&
        this.time.now - this.chapterOpenedAt >= 450
      ) {
        this.closeChapter();
      }
    });

    // --- Tulisan di tepi kiri & kanan ---
    this.leftPrompt = this.buildPrompt(this.place.left, 64);
    this.rightPrompt = this.buildPrompt(this.place.right, worldW - 64);

    // --- Petunjuk di atas bis ---
    if (this.place.bus) {
      this.busPrompt = this.buildBusPrompt();
      this.buildMenu(this.place.bus);
      // Kalau simpanan dimuat dan ajakan sudah diterima, kertas langsung
      // melayang lagi di depan bis (mode player saja). Kecuali pemain masuk
      // dari simpanan yang dibuat di kertas itu: kertasnya tidak perlu
      // muncul lagi karena sudah dipakai menyimpan.
      if (this.spawnX !== PAPER_X) this.maybeSpawnPaper();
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
    if (this.place.npc && !hasLabCutsceneDone()) {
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
        !hasFathirNewsTalked() &&
        !hasLabCutsceneDone()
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

    // Tombol bantuan F4 di kanan layar tetap muncul kalau sudah terbuka.
    if (this.place.emptyBg && hasF4HelperUnlocked()) {
      this.f4SummonUnlocked = true;
      this.showF4Button();
    }

    // --- Layar judul chapter (mis. "malam meteor" saat tiba di Malang) ---
    this.showChapter();

    // Setelah cutscene lab (bersambung) selesai, tampilkan objective
    // "game sedang bersambung" di map rumah.
    if (this.place.key === "House" && hasLabCutsceneDone()) {
      this.showObjectiveHud(
        true,
        t("game sedang bersambung, mohon bersabar", "game is continuing, please be patient")
      );
    }

    // Animasi bangun FTRMAN di tempat kosong (hanya saat pertama tiba dari
    // cerita malam; statusnya mengikuti simpanan, jadi animasi tetap jalan
    // setelah keluar game lalu main lagi dari awal atau dari simpanan lama).
    if (this.place.emptyBg && this.wakeUpRequested && !hasWakeUpShown()) {
      this.wakeUpRequested = false;
      this.startWakeUp(playerScale);
    } else if (this.place.emptyBg) {
      // Dimuat langsung dari simpanan ke TempatKosong: kertas kedua tetap
      // muncul, kecuali sudah dipakai menyimpan di sesi ini, atau pemain
      // masuk dari simpanan yang dibuat di kertas itu (spawnX PAPER2_X).
      if (
        hasMeteorFallen() &&
        isPlayerMode() &&
        this.spawnX !== PAPER2_X
      ) {
        this.maybeSpawnPaper2();
      }
      // Cerita F4 sudah lewat: panel tujuan tetap tampil dan pedang tetap
      // dipegang setelah game dimuat ulang.
      if (hasF4IntroDone()) {
        this.showObjectiveHud(
          true,
          hasSwordHeld()
            ? undefined
            : t("ambil pedang", "pick up sword")
        );
        if (hasSwordHeld()) this.attachSword();
        if (hasZombieDefeated()) {
          // Zombie pertama sudah kalah: bar HP tetap tampil. Zombie
          // berikutnya muncul lagi dari kanan kalau masih ada.
          this.showHpHud();
          if (hasSwordHeld()) {
            this.scheduleNextZombie(2000);
          }
        } else if (hasSwordHeld()) {
          // Pedang sudah dipegang tapi zombie belum kalah: zombie muncul
          // lagi dari kanan.
          this.scheduleZombie(2000);
        }
      } else if (hasWakeUpShown()) {
        // Masuk lagi ke tempat ini dari simpanan (mis. simpanan "di mana
        // ini?"): dialog F4 muncul 2 detik kemudian.
        this.scheduleF4Intro(2000);
      }
    }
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
        // Autosave "malam meteor" setelah scene malam meteor (Malang) lewat.
        if (
          this.place.key === "Malang" &&
          isPlayerMode() &&
          hasStoryStarted() &&
          !this.malangAutosaved
        ) {
          this.malangAutosaved = true;
          try {
            upsertNamedSave(
              FIRST_SAVE_NAME,
              "Malang",
              this.place.startX,
              snapshotProgress()
            );
            this.game.events.emit("ftrman:saves-changed");
            this.game.events.emit("ftrman:auto-saved");
          } catch {
            // Abaikan kegagalan penyimpanan.
          }
        }
      },
    });
  }

  // Animasi FTRMAN terbangun di tempat kosong (ftrmanbangun.png): pemain
  // tergeletak tidur dulu ±3 detik (napas pelan), baru bangkit perlahan
  // pose demi pose. Animasi berhenti di frame 8, lalu langsung ganti ke
  // karakter diam utama; setelah itu pemain bisa jalan lagi. Di titik
  // frame 8 itu, simpanan kedua berjudul "di mana ini?" dibuat otomatis
  // (mode player saja) — simpanan pertama tetap ada dan tampil paling atas.
  // Dipanggil sekali saat pertama tiba dari cerita malam; statusnya
  // disimpan di progress supaya tidak hilang saat game ditutup lalu dibuka lagi.
  private startWakeUp(playerScale: number): void {
    if (!this.textures.exists(WAKE_KEY)) return;
    // Potong gambarnya per pose dari celah kolom kosongnya (sekali saja).
    const poseCount = buildWakeFrames(this);
    if (poseCount < 2) return;
    // Frame terakhir yang boleh tampil: frame 8, tidak lebih. Kalau gambar
    // dipotong lebih pendek dari itu, berhenti di pose terakhir yang ada.
    const lastFrame = Math.min(WAKE_LAST_FRAME, poseCount - 1);
    markWakeUpShown();
    this.wakeUpPlaying = true;
    this.player.stop();
    this.player.setVisible(false);
    this.shadow.setVisible(false);
    // Pose terakhir yang dipakai (frame 8): tingginya ±137 px di gambar
    // asli, supaya sama dengan pemain biasa (88 px sebelum playerScale).
    const wakeScale = (WAKE_STANDING_HERO_H / WAKE_FRAME8_H) * playerScale;
    // Sprite diturunkan: alas gambar (360 px) tidak dipakai penuh \u2014 kaki
    // tiap pose mentok di y \u00b1262, jadi titik bawah sprite ditaruh supaya
    // kaki tepat menyentuh garis tanah.
    const srcImg = this.textures
      .get(WAKE_KEY)
      .getSourceImage() as HTMLImageElement;
    const floorOffset = srcImg.height - WAKE_FLOOR_Y;
    const wake = this.add
      .sprite(this.player.x, this.groundY + floorOffset * wakeScale, WAKE_KEY, "wake0")
      .setOrigin(0.5, 1)
      .setScale(wakeScale)
      .setDepth(6);
    wake.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    // Selama tidur, badan naik turun sangat pelan (seperti bernapas):
    // geser y naik-turun \u00b11,5 px, lama, supaya tidak terlihat kaku diam.
    const baseY = wake.y;
    const breathe = this.tweens.add({
      targets: wake,
      y: baseY - 1.5 * wakeScale,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    const finishWakeUp = () => {
      markWakeUpShown();
      this.player.setVisible(true);
      this.shadow.setVisible(true);
      this.player.stop();
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
      this.wakeUpPlaying = false;
      // Sambung ke karakter diam utama dengan silang-pudar pendek (160 ms):
      // tetap terasa langsung, tapi tidak ada gambar yang meloncat hilang.
      this.player.setAlpha(0);
      this.tweens.add({
        targets: this.player,
        alpha: 1,
        duration: 160,
        ease: "Sine.easeOut",
      });
      this.tweens.add({
        targets: wake,
        alpha: 0,
        duration: 160,
        ease: "Sine.easeOut",
        onComplete: () => wake.destroy(),
      });
      // Kertas simpanan kedua ("di mana ini?") muncul sekarang. Dialog F4
      // baru dimulai setelah pemain memakai kertas itu untuk menyimpan.
      this.maybeSpawnPaper2();
    };

    // Frame 8 ditaruh pas di posisi pemain: kaki di garis tanah, tengah
    // badan di tengah badan pemain. Setelah frame 8 tampil, langsung
    // ganti ke karakter diam utama tanpa jeda \u2014 jadi terlihat nyambung,
    // tidak meloncat. Pose ke-9 (berdiri penuh) tidak dipakai.
    const alignFinalPose = () => {
      const frame = wake.frame;
      const centerRel = WAKE_FRAME8_CENTER_REL_X;
      wake.setX(
        this.player.x + (frame.halfWidth - centerRel) * wakeScale
      );
      wake.setY(this.groundY + floorOffset * wakeScale);
    };

    // Tidur dulu \u00b13 detik, baru bangun perlahan pose demi pose.
    // Tiap pose tampil agak lama (WAKE_STEP_MS) dan muncul halus dari
    // alpha rendah supaya transisi antarpose tidak meloncat \u2014 gerakan
    // terlihat berat dan pelan.
    this.time.delayedCall(WAKE_SLEEP_MS, () => {
      if (!this.scene.isActive() || !wake.active) {
        this.wakeUpPlaying = false;
        return;
      }
      breathe.stop();
      wake.setY(baseY);
      let step = 0;
      const nextPose = () => {
        step += 1;
        if (step > lastFrame) {
          finishWakeUp();
          return;
        }
        const isFinal = step === lastFrame;
        if (isFinal) {
          // Frame 8: berhenti di sini. Pasangkan ke posisi pemain, tampilkan
          // sebentar, lalu ganti ke karakter diam utama. Pose ke-9 (berdiri
          // penuh) tidak dipakai sama sekali. Perpindahan ke frame 8 juga
          // disilang-pudarkan supaya gerakannya tetap halus.
          const ghost = this.add
            .sprite(wake.x, wake.y, WAKE_KEY, wake.frame.name)
            .setOrigin(0.5, 1)
            .setScale(wakeScale)
            .setDepth(5.9)
            .setAlpha(0.9);
          wake.setFrame(`wake${step}`);
          wake.setAlpha(1);
          alignFinalPose();
          this.tweens.add({
            targets: ghost,
            alpha: 0,
            duration: 360,
            ease: "Sine.easeOut",
            onComplete: () => ghost.destroy(),
          });
          this.time.delayedCall(450, finishWakeUp);
          return;
        }
        // Silang-pudar: salinan pose lama memudar pelan di atas pose baru,
        // jadi perpindahan antarpose tidak terlihat seperti gambar meloncat.
        const ghost = this.add
          .sprite(wake.x, wake.y, WAKE_KEY, wake.frame.name)
          .setOrigin(0.5, 1)
          .setScale(wakeScale)
          .setDepth(5.9)
          .setAlpha(0.9);
        wake.setFrame(`wake${step}`);
        wake.setAlpha(1);
        wake.setY(baseY + 2 * wakeScale);
        this.tweens.add({
          targets: wake,
          y: baseY,
          duration: 320,
          ease: "Sine.easeOut",
        });
        this.tweens.add({
          targets: ghost,
          alpha: 0,
          duration: 360,
          ease: "Sine.easeOut",
          onComplete: () => ghost.destroy(),
        });
        this.time.delayedCall(WAKE_STEP_MS[step - 1] ?? 800, nextPose);
      };
      nextPose();
    });
  }

  // --- Cerita F4 setelah FTRMAN bangun -----------------------------------
  // Dialog F4 masuk sendiri tanpa tekan F. Selama kotak dialog terbuka
  // pemain tidak bisa jalan, dan tombol jalan (A/D/panah) tidak bisa
  // meloncati dialog: hanya F atau klik yang melanjutkan.
  // Dialog F4 baru boleh muncul setelah simpanan kedua dibuat, atau saat
  // pemain masuk lagi ke tempat ini dari simpanan. Ditunda `delay` ms
  // dulu supaya pemain sempat melihat tempatnya.
  private scheduleF4Intro(delay: number): void {
    if (!this.place.emptyBg || this.f4IntroScheduled) return;
    if (this.dialogOpen || hasF4IntroDone()) return;
    this.f4IntroScheduled = true;
    // Pemain tidak bisa jalan dulu sampai dialog F4 muncul.
    this.f4IntroPending = true;
    this.attackQueued = false;
    this.player.stop();
    this.player.anims.timeScale = 1;
    if (this.swordSheetActive()) {
      this.playerSheet = SWORD_KEY;
      this.player.setTexture(SWORD_KEY, 0);
    } else {
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
    }
    this.time.delayedCall(delay, () => {
      this.f4IntroScheduled = false;
      if (!this.scene.isActive() || this.dialogOpen || hasF4IntroDone()) {
        this.f4IntroPending = false;
        return;
      }
      this.startF4Intro();
    });
  }

  private startF4Intro(): void {
    if (this.dialogOpen || !this.place.emptyBg) {
      this.f4IntroPending = false;
      return;
    }
    this.player.stop();
    this.player.setTexture(this.playerSheet, 0);
    this.openChat("wake0");
    // Dialog sudah terbuka (dialogOpen yang menahan pemain) atau gagal buka:
    // lepas kunci diam supaya pemain tidak terkunci selamanya.
    this.f4IntroPending = false;
    // Lanjutan hanya dipasang kalau dialognya benar-benar terbuka.
    if (!this.dialogOpen) return;
    this.chatEndAction = () => {
      markF4IntroDone();
      // F4 minta FTRMAN memakai pedang: pedang terbentuk dari cahaya.
      this.spawnSwordPickup();
    };
  }

  // Panel tujuan (objective) kecil di kanan atas layar, tanpa kotak
  // berwarna: teks tujuan di kiri, animasi 3 garis "F4 sedang bicara" di
  // kanan. Teks berganti pelan: "oke kalau begitu aku akan arahkan kamu
  // dari sini ya", "kalau begitu", lalu "silahkan maju terus ke depan",
  // dan tetap tampil setelah itu.
  private showObjectiveHud(immediate: boolean, text?: string): void {
    if (!this.objective) {
      const items: Phaser.GameObjects.GameObject[] = [];

      // Teks kecil, rata kanan, dengan garis tepi tipis supaya tetap terbaca
      // di latar apa pun tanpa kotak.
      this.objectiveText = smooth(
        this.add
          .text(0, 0, "", {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontSize: "13px",
            color: "#ffffff",
            stroke: "#0b1220",
            strokeThickness: 3,
            align: "right",
            wordWrap: { width: 168 },
          })
          .setOrigin(1, 0)
      );
      items.push(this.objectiveText);

      // Tiga garis kecil di sisi kanan teks: tingginya naik-turun seperti
      // suara F4 yang sedang bicara di dalam tubuh FTRMAN.
      this.objectiveBars = [];
      for (let i = 0; i < 3; i++) {
        const bar = this.add
          .rectangle(8 + i * 7, 16, 4, 16, 0x8fe7ff, 1)
          .setOrigin(0.5, 1);
        this.objectiveBars.push(bar);
        items.push(bar);
        this.tweens.add({
          targets: bar,
          scaleY: 0.3,
          duration: 320 + i * 120,
          yoyo: true,
          repeat: -1,
          delay: i * 90,
          ease: "Sine.easeInOut",
        });
      }

      this.objective = this.add.container(0, 0, items).setDepth(30);
      this.updateObjectiveLayout();
    }

    const lines = text
      ? [text]
      : [
          t(
            "oke kalau begitu aku akan arahkan kamu dari sini ya",
            "ok, then I will guide you from here"
          ),
          t("kalau begitu", "in that case"),
          t("silahkan maju terus ke depan", "please keep going forward"),
        ];
    if (immediate) {
      this.objectiveText?.setText(lines[lines.length - 1]);
      return;
    }
    // Tiap kalimat tampil sebentar, lalu ganti ke kalimat berikutnya.
    // Kalimat terakhir tetap di situ.
    this.objectiveText?.setText(lines[0]);
    this.time.delayedCall(2500, () => this.objectiveText?.setText(lines[1]));
    this.time.delayedCall(5000, () => this.objectiveText?.setText(lines[2]));
  }

  // Panel tujuan menempel di kanan atas layar (ikut kamera tiap frame).
  private updateObjectiveLayout(): void {
    const objective = this.objective;
    if (!objective) return;
    const cam = this.cameras.main;
    cam.preRender();
    const view = cam.worldView;
    // Tiga garis bicara ada di kanan teks (sampai ±21 px lokal), jadi
    // kontainer digeser masuk secukupnya supaya garisnya tidak terpotong
    // tepi kanan layar. Sisanya digeser lagi ke kiri sedikit.
    objective.setPosition(view.right - 46, view.y + 8);
    // Kamera memakai zoom 0,8: panel diskalakan balik supaya ukurannya
    // tetap sama seperti saat zoom 1.
    objective.setScale(1 / ZOOM);
  }

  // Pedang muncul dari titik-titik cahaya yang terkumpul, lalu melayang
  // dengan tulisan "pick up". Ditaruh di kiri FTRMAN supaya tidak
  // bertumpuk dengan kertas simpanan kedua di kanan.
  private spawnSwordPickup(): void {
    if (this.sword || !this.textures.exists("ftrman-sword")) return;
    const s = this.place.playerScale ?? 1;
    const x = this.player.x - 52;
    const y = this.groundY - 26 * s;
    // Cahaya berkumpul: titik-titik kecil tertarik ke satu titik.
    for (let i = 0; i < 14; i++) {
      const angle = (Math.PI * 2 * i) / 14;
      const dist = 42 + (i % 4) * 14;
      const dot = this.add
        .image(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist * 0.55, "outdoor-dust")
        .setDepth(6.4)
        .setTint(0x9fe8ff)
        .setScale(2.6)
        .setAlpha(0);
      this.tweens.add({
        targets: dot,
        x,
        y,
        alpha: 1,
        scale: 1.4,
        delay: i * 35,
        duration: 520,
        ease: "Sine.easeIn",
        onComplete: () => {
          this.tweens.add({
            targets: dot,
            alpha: 0,
            duration: 200,
            onComplete: () => dot.destroy(),
          });
        },
      });
    }
    this.time.delayedCall(760, () => {
      if (!this.scene.isActive()) return;
      const sword = this.add
        .image(x, y, "ftrman-sword")
        .setOrigin(0.5, 1)
        .setDepth(6.5)
        .setAngle(-18)
        .setScale(0);
      sword.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.sword = sword;
      this.tweens.add({
        targets: sword,
        scale: 0.8,
        duration: 430,
        ease: "Back.easeOut",
      });
      this.tweens.add({
        targets: sword,
        y: y - 5,
        duration: 1200,
        yoyo: true,
        repeat: -1,
        delay: 430,
        ease: "Sine.easeInOut",
      });
      this.swordReady = true;
      // Selama tahap "ambil pedang", pemain dibatasi di sekitar pedang:
      // tidak bisa keliling map dulu, ke kiri mentok di dekat pedang.
      this.arenaMinX = Math.max(PLAYER_FRAME_W / 2 + 6, x - 24);
      this.arenaMaxX = Math.min(
        this.worldW - PLAYER_FRAME_W / 2 - 6,
        this.player.x + 120
      );
      // Objective saat pedang muncul.
      this.showObjectiveHud(true, t("ambil pedang", "pick up sword"));
      this.buildSwordPrompt(x, y);
    });
  }

  private buildSwordPrompt(x: number, y: number): void {
    const label = smooth(
      this.add.text(0, 0, t("pick up", "pick up"), textStyle(15, 3)).setOrigin(0.5, 0.5)
    );
    const key = smooth(
      this.add
        .text(0, 16, "[F]", textStyle(12, 3))
        .setOrigin(0.5, 0.5)
        .setColor("#ffd08a")
    );
    this.swordPrompt = this.add
      .container(x, y - 74, [label, key])
      .setDepth(11)
      .setVisible(false);
  }

  // F ditekan di dekat pedang: pedang terbang ke tangan, lalu F4 menyuruh
  // lanjut ("ayo kita lanjutkan tuan"). Setelah itu panel tujuan muncul.
  private pickUpSword(): void {
    const sword = this.sword;
    if (!sword) return;
    this.swordReady = false;
    // Pedang sudah diambil: batas gerak tahap "ambil pedang" dilepas.
    this.arenaMinX = undefined;
    this.arenaMaxX = undefined;
    this.swordPrompt?.destroy();
    this.swordPrompt = undefined;
    this.tweens.killTweensOf(sword);
    const s = this.place.playerScale ?? 1;
    this.tweens.add({
      targets: sword,
      x: this.player.x + 13 * s,
      y: this.groundY - 28 * s,
      angle: -22,
      scale: 0.8,
      duration: 420,
      ease: "Sine.easeOut",
      onComplete: () => {
        markSwordHeld();
        // Langsung ganti ke gambar FTRMAN yang memegang pedang.
        this.enableSwordMode();
        this.interactBlockedUntil = 0;
        this.openChat("sword_end");
        const afterSword = () => {
          this.showObjectiveHud(false);
          // Setelah dialog selesai, zombie pertama muncul dari kanan.
          this.scheduleZombie(2600);
        };
        if (this.dialogOpen) {
          this.chatEndAction = afterSword;
        } else {
          afterSword();
        }
      },
    });
  }

  // Daftar animasi FTRMAN berpedang (global, dibuat sekali).
  private buildSwordAnims(): void {
    if (!this.textures.exists(SWORD_KEY)) return;
    const defs: Array<[string, string, number, number, number]> = [
      ["sword-walk", SWORD_WALK_KEY, 0, 5, 8],
      ["sword-run", SWORD_RUN_KEY, 0, 5, 14],
      ["sword-attack", SWORD_KEY, 12, 17, 14],
      ["sword-death", SWORD_KEY, 18, 23, 8],
    ];
    for (const [key, sheet, start, end, frameRate] of defs) {
      if (this.anims.exists(key)) {
        // Animasi jalan/lari lama memakai lembar gabungan; buat ulang
        // kalau lembar teksurnya sudah beda.
        if (key === "sword-walk" || key === "sword-run") {
          const anim = this.anims.get(key);
          const frameKey = anim?.frames[0]?.textureKey;
          if (frameKey === sheet) continue;
          this.anims.remove(key);
        } else {
          continue;
        }
      }
      if (!this.textures.exists(sheet)) continue;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(sheet, { start, end }),
        frameRate,
        repeat: key === "sword-attack" || key === "sword-death" ? 0 : -1,
      });
    }
  }

  // Gambar pemain sedang memakai lembar berpedang.
  private swordSheetActive(): boolean {
    return this.swordHeld && this.textures.exists(SWORD_KEY);
  }

  // Pedang sudah dipegang (dipakai saat ambil pedang dan saat simpanan
  // dimuat): gambar pedang melayang prosedural dibuang, pemain langsung
  // memakai lembar gambar ftrman-sword-sheet.png.
  private attachSword(): void {
    this.enableSwordMode();
  }

  private enableSwordMode(): void {
    // Buang pedang prosedural (yang melayang/di tangan).
    this.tweens.killTweensOf(this.sword as object);
    this.sword?.destroy();
    this.sword = undefined;
    this.swordPrompt?.destroy();
    this.swordPrompt = undefined;
    this.swordReady = false;
    this.swordHeld = true;
    if (!this.textures.exists(SWORD_KEY)) return;
    this.buildSwordAnims();
    this.player.stop();
    this.player.setTexture(SWORD_KEY, 0);
    this.player.setScale((this.place.playerScale ?? 1) * SWORD_SCALE);
    this.player.setFlipX(this.facingLeft);
    this.playerSheet = SWORD_KEY;
  }

  // Pedang mengikuti tangan FTRMAN; sedikit bergoyang saat berjalan.
  // Saat menebas (F), pedang diayun ke depan lalu kembali.
  private updateSwordPose(): void {
    const sword = this.sword;
    if (!sword || !this.swordHeld) return;
    const s = this.place.playerScale ?? 1;
    const sway = this.player.anims.isPlaying
      ? Math.sin(this.time.now / 90) * 3
      : Math.sin(this.time.now / 620) * 1.4;
    const dir = this.facingLeft ? -1 : 1;
    let swing = 0;
    if (this.swingStartAt >= 0) {
      const p = (this.time.now - this.swingStartAt) / SWING_MS;
      if (p >= 1) {
        this.swingStartAt = -1;
      } else {
        swing = Math.sin(Math.PI * Phaser.Math.Clamp(p, 0, 1)) * 110;
      }
    }
    sword.setScale(0.8);
    sword.setFlipX(this.facingLeft);
    sword.setAngle(dir * (-22 + swing) + (swing ? 0 : sway));
    sword.setPosition(this.player.x + dir * 13 * s, this.groundY - 28 * s);
  }

  // --- Zombie -----------------------------------------------------------

  // Daftar animasi zombie dari tiap baris lembar gambarnya.
  private buildZombieAnims(): void {
    const rates: Record<string, [number, number]> = {
      walk: [8, -1],
      aggro: [11, -1],
      damage: [14, 0],
      dying: [10, 0],
      death: [6, 0],
    };
    for (const row of ZOMBIE_ROWS) {
      const key = `zombie-${row.name}`;
      if (this.anims.exists(key)) continue;
      const rate = rates[row.name];
      if (!rate) continue;
      this.anims.create({
        key,
        frames: Array.from({ length: row.count }, (_, i) => ({
          key: ZOMBIE_KEY,
          frame: `${row.name}-${i}`,
        })),
        frameRate: rate[0],
        repeat: rate[1],
      });
    }
  }

  // Animasi bos zombie dari lembar boszombie.png (dibuat sekali).
  private buildBossAnims(): void {
    if (!this.textures.exists(BOSS_KEY)) return;
    const defs: Array<[string, string, number, number]> = [
      ["boss-walk", "walk", 8, -1],
      ["boss-aggro", "aggro", 11, -1],
      ["boss-damage", "walk", 14, 0],
      ["boss-dying", "dying", 10, 0],
      ["boss-slam", "slam", 12, 0],
    ];
    for (const [key, rowName, frameRate, repeat] of defs) {
      if (this.anims.exists(key)) continue;
      const row = BOSS_ROWS.find((r) => r.name === rowName);
      if (!row) continue;
      this.anims.create({
        key,
        frames: row.boxes.map((_, i) => ({
          key: BOSS_KEY,
          frame: `boss-${row.name}-${i}`,
        })),
        frameRate,
        repeat,
      });
    }
  }

  // Animasi F4 terbang menebas (frame 0-4, menghadap kanan).
  private buildF4HelpAnims(): void {
    if (!this.textures.exists(F4HELP_KEY)) return;
    this.textures.get(F4HELP_KEY).setFilter(Phaser.Textures.FilterMode.LINEAR);
    if (this.anims.exists("f4-help-fly")) return;
    this.anims.create({
      key: "f4-help-fly",
      frames: this.anims.generateFrameNumbers(F4HELP_KEY, { start: 0, end: 4 }),
      frameRate: 16,
      repeat: -1,
    });
  }

  // Loker-loker di sepanjang gua.
  private buildLockers(): void {
    if (!this.textures.exists("cave-locker")) return;
    for (const x of LOCKER_XS) {
      this.add
        .image(x, this.groundY + 4, "outdoor-shadow")
        .setOrigin(0.5, 0.5)
        .setScale(2.2, 1.2)
        .setDepth(5.5);
      this.add
        .image(x, this.groundY, "cave-locker")
        .setOrigin(0.5, 1)
        .setDepth(5.8);
    }
    const label = smooth(
      this.add.text(0, 0, "", textStyle(15, 3)).setOrigin(0.5, 0.5)
    );
    const key = smooth(
      this.add
        .text(0, 16, "[F]", textStyle(12, 3))
        .setOrigin(0.5, 0.5)
        .setColor("#ffd08a")
    );
    this.lockerPromptLabel = label;
    this.lockerPrompt = this.add
      .container(0, this.groundY - 140, [label, key])
      .setDepth(11)
      .setVisible(false);
  }

  private nearestLockerIndex(): number {
    let best = -1;
    let bestDist = LOCKER_NEAR;
    for (let i = 0; i < LOCKER_XS.length; i++) {
      const dist = Math.abs(this.player.x - LOCKER_XS[i]);
      if (dist <= bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }

  private isPlayerHidden(): boolean {
    return this.hiddenLockerIndex >= 0;
  }

  private enterLocker(index: number): void {
    const x = LOCKER_XS[index];
    if (x === undefined) return;
    this.hiddenLockerIndex = index;
    this.attackQueued = false;
    this.swingStartAt = -1;
    this.player.stop();
    this.player.x = x;
    this.player.setVisible(false);
    this.shadow.setVisible(false);
  }

  private exitLocker(): void {
    if (!this.isPlayerHidden()) return;
    this.hiddenLockerIndex = -1;
    this.player.setVisible(true);
    this.shadow.setVisible(true);
    // Kembalikan tekstur berdiri yang benar (jangan pakai nama animasi).
    if (this.swordSheetActive()) {
      this.playerSheet = SWORD_KEY;
      this.player.setScale((this.place.playerScale ?? 1) * SWORD_SCALE);
      this.player.setTexture(SWORD_KEY, 0);
    } else {
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
      this.player.setScale(this.place.playerScale ?? 1);
    }
    this.player.setFlipX(this.facingLeft);
  }

  // Saat pemain sembunyi di loker, zombie berjalan santai mondar-mandir:
  // tidak mengejar dan tidak menyerang pemain.
  private wanderEnemyWhileHidden(
    e: Enemy,
    delta: number,
    walkAnim: string
  ): void {
    const speed =
      (e.kind === "boss" ? BOSS_WALK_SPEED : ZOMBIE_WALK_SPEED) * 0.65;
    let minX = Math.max(40, e.patrolMin ?? 40);
    let maxX = Math.min(this.worldW - 40, e.patrolMax ?? this.worldW - 40);
    // Zombie yang tadinya mengejar pemain bisa jauh dari area patrolinya.
    // Geser area patroli ke posisi zombie sekarang supaya tidak teleport
    // balik ke tempat lamanya (terlihat seperti menghilang).
    if (e.sprite.x < minX || e.sprite.x > maxX) {
      minX = Math.max(40, e.sprite.x - 150);
      maxX = Math.min(this.worldW - 40, e.sprite.x + 150);
      e.patrolMin = minX;
      e.patrolMax = maxX;
    }
    let dir = e.patrolDir ?? 1;
    let nx = e.sprite.x + dir * speed * delta;
    if (nx <= minX) {
      dir = 1;
      nx = Math.max(minX, e.sprite.x);
    } else if (nx >= maxX) {
      dir = -1;
      nx = Math.min(maxX, e.sprite.x);
    }
    e.patrolDir = dir;
    e.sprite.x = nx;
    e.shadow.x = nx;
    e.sprite.setFlipX(dir < 0);
    this.playEnemyAnim(e, walkAnim);
  }

  private updateLockerPrompt(): void {
    const prompt = this.lockerPrompt;
    const label = this.lockerPromptLabel;
    if (!prompt || !label) return;
    if (this.isPlayerHidden()) {
      label.setText(t("keluar loker", "leave locker"));
      prompt.setPosition(LOCKER_XS[this.hiddenLockerIndex], this.groundY - 148 + this.bob());
      prompt.setVisible(true);
      return;
    }
    const near = this.nearestLockerIndex();
    if (near < 0) {
      prompt.setVisible(false);
      return;
    }
    label.setText("hide");
    prompt.setPosition(LOCKER_XS[near], this.groundY - 148 + this.bob());
    prompt.setVisible(true);
  }

  // Titik interaksi "lanjutkan?" di ujung kanan gua (dummy).
  private buildEndPrompt(): void {
    if (!this.place.emptyBg) return;
    const x = this.worldW - END_INTERACT_MARGIN;
    const label = smooth(
      this.add.text(0, 0, t("lanjutkan?", "continue?"), textStyle(17, 3)).setOrigin(0.5, 0.5)
    );
    const key = smooth(
      this.add
        .text(0, 18, "[F]", textStyle(13, 3))
        .setOrigin(0.5, 0.5)
        .setColor("#ffd08a")
    );
    this.endPrompt = this.add
      .container(x, this.groundY - 140, [label, key])
      .setDepth(11)
      .setVisible(false);
  }

  private nearCaveEnd(): boolean {
    if (!this.place.emptyBg) return false;
    return Math.abs(this.player.x - (this.worldW - END_INTERACT_MARGIN)) <= END_NEAR;
  }

  // Dummy: belum ada lanjutan setelah ujung gua.
  private showEndNotice(): void {
    this.endNotice?.destroy();
    const items: Phaser.GameObjects.GameObject[] = [];
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.9);
    panel.fillRect(-180, -28, 360, 56);
    panel.lineStyle(2, 0xffffff, 1);
    panel.strokeRect(-179, -27, 358, 54);
    items.push(panel);
    items.push(
      smooth(
        this.add
          .text(0, 0, t("belum ada lanjutan", "no continuation yet"), {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontStyle: "bold",
            fontSize: "18px",
            color: "#ffffff",
          })
          .setOrigin(0.5, 0.5)
      )
    );
    const notice = this.add.container(0, 0, items).setDepth(35).setScale(1 / ZOOM);
    this.endNotice = notice;
    this.updateEndNoticeLayout();
    this.time.delayedCall(2400, () => {
      if (this.endNotice === notice) {
        notice.destroy();
        this.endNotice = undefined;
      }
    });
  }

  private goToLab(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(320, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => this.scene.start("LabScene")
    );
  }

  private updateEndNoticeLayout(): void {
    const notice = this.endNotice;
    if (!notice) return;
    const cam = this.cameras.main;
    cam.preRender();
    const view = cam.worldView;
    notice.setPosition(view.centerX, view.bottom - 100);
  }

  // Jadwalkan zombie muncul (sekali saja).
  private scheduleZombie(delay: number): void {
    if (!this.place.emptyBg || this.zombieScheduled || this.zombie) return;
    if (hasZombieDefeated()) return;
    this.zombieScheduled = true;
    this.time.delayedCall(delay, () => {
      this.zombieScheduled = false;
      if (!this.scene.isActive() || this.zombie) return;
      this.spawnZombie();
    });
  }

  // Masih ada zombie lanjutan (kedua dan seterusnya) yang belum kalah?
  private hasPendingNextZombie(): boolean {
    if (!hasZombieDefeated()) return false;
    if (!hasZombie2Defeated()) return true;
    return getExtraZombiesDefeated() < EXTRA_ZOMBIES;
  }

  // Zombie lanjutan muncul setelah dialog zombie pertama selesai atau
  // setelah zombie sebelumnya kalah. Dijadwalkan supaya tidak dobel saat
  // simpanan dimuat ulang atau setelah pemain mati.
  private scheduleNextZombie(delay: number, graceMs = 0): void {
    if (!this.place.emptyBg || this.nextZombieScheduled || this.zombie) return;
    if (!this.hasPendingNextZombie()) return;
    this.nextZombieScheduled = true;
    this.time.delayedCall(delay, () => {
      this.nextZombieScheduled = false;
      this.spawnNextZombie(graceMs);
    });
  }

  private spawnNextZombie(graceMs = 0): void {
    if (!this.scene.isActive() || this.zombie) return;
    if (!this.hasPendingNextZombie()) return;
    this.spawnZombie(graceMs, false);
  }

  // Zombie muncul dari kanan (di luar layar), lalu jalan menghampiri
  // pemain: jalan biasa dulu, lalu agresif saat sudah dekat. `graceMs` > 0:
  // zombie diam dulu selama itu (dipakai setelah pemain bangkit lagi).
  // `passive` true = tidak pernah menyerang pemain (zombie pertama).
  private spawnZombie(graceMs = 0, passive = true): void {
    if (!this.textures.exists(ZOMBIE_KEY)) return;
    buildZombieFrames(this);
    this.buildZombieAnims();
    // Titik mulai bertarung: posisi pemain saat zombie pertama muncul.
    if (this.fightStartX === undefined) this.fightStartX = this.player.x;
    // Zombie muncul langsung di dalam map (tidak pernah di luar batas kanan).
    const x = Phaser.Math.Clamp(
      this.player.x + ZOMBIE_SPAWN_GAP,
      Math.min(this.player.x + 200, this.worldW - 80),
      this.worldW - 80
    );
    const shadow = this.add
      .image(x, this.groundY, "outdoor-shadow")
      .setOrigin(0.5, 0.5)
      .setDepth(5.5)
      .setScale(ZOMBIE_SCALE, 1);
    const sprite = this.add
      .sprite(x, this.groundY + ZOMBIE_Y_OFFSET, ZOMBIE_KEY, "aggro-0")
      .setOrigin(0.5, 1)
      .setScale(ZOMBIE_SCALE)
      .setDepth(6.2)
      .setFlipX(true);
    sprite.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    const hpBar = this.add.graphics().setDepth(6.9);
    this.zombie = {
      kind: "zombie",
      sprite,
      shadow,
      hp: ZOMBIE_HP,
      maxHp: ZOMBIE_HP,
      state: "approach",
      hurtUntil: 0,
      attackUntil: 0,
      nextAttackAt: this.time.now + 700,
      safeUntil: graceMs > 0 ? this.time.now + graceMs : 0,
      // Zombie pertama pasif (tidak menyerang); zombie kedua menyerang.
      passive,
      hpBar,
      attackDamage: ZOMBIE_ATTACK_DAMAGE,
      attackGapMs: ZOMBIE_ATTACK_GAP_MS,
      stopGap: ZOMBIE_STOP_GAP,
      patrolDir: -1,
      patrolMin: Math.max(40, x - 150),
      patrolMax: Math.min(this.worldW - 40, x + 150),
    };
    this.drawZombieHpBar(this.zombie);
    if (graceMs > 0) {
      // Aman dulu: diam berdiri, belum menyerang.
      sprite.setTexture(ZOMBIE_KEY, "walk-0");
    } else {
      this.playZombieAnim("zombie-aggro");
    }
  }

  // Buang zombie yang sedang ada (dipakai saat pemain bangkit lagi).
  private removeZombie(): void {
    const z = this.zombie;
    if (!z) return;
    this.tweens.killTweensOf(z.sprite);
    this.tweens.killTweensOf(z.shadow);
    z.state = "dead";
    z.sprite.destroy();
    z.shadow.destroy();
    z.hpBar.destroy();
    this.zombie = undefined;
  }

  // Garis HP merah di atas zombie: memendek saat kena damage. Untuk bos,
  // bar lebih besar dan ada persentase darah di dalam bar-nya.
  private drawZombieHpBar(z: Enemy): void {
    const g = z.hpBar;
    g.clear();
    if (z.state === "dying" || z.state === "dead") {
      z.hpText?.setVisible(false);
      return;
    }
    const p = Phaser.Math.Clamp(z.hp / z.maxHp, 0, 1);
    if (z.kind === "boss") {
      const w = 96;
      const h = 18;
      const x = z.sprite.x - w / 2;
      // Tinggi tetap (tidak ikut tinggi frame) supaya bar tidak naik-turun.
      const y = z.sprite.y - 57 * BOSS_SCALE - 14;
      g.fillStyle(0x0b0b0b, 0.9);
      g.fillRect(x - 2, y - 2, w + 4, h + 4);
      g.fillStyle(0x3a1010, 1);
      g.fillRect(x, y, w, h);
      if (p > 0) {
        g.fillStyle(0xe02020, 1);
        g.fillRect(x, y, w * p, h);
      }
      if (z.hpText) {
        z.hpText
          .setVisible(true)
          .setPosition(x + w / 2, y + h / 2)
          .setText(`${Math.ceil(p * 100)}%`);
      }
      return;
    }
    const w = 56;
    const h = 6;
    const x = z.sprite.x - w / 2;
    const y = z.sprite.y - 94;
    g.fillStyle(0x0b0b0b, 0.85);
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    if (p > 0) {
      g.fillStyle(0xe02020, 1);
      g.fillRect(x, y, w * p, h);
    }
  }

  private playEnemyAnim(
    enemy: Enemy | undefined,
    key: string,
    force = false
  ): void {
    const sprite = enemy?.sprite;
    if (!sprite || !sprite.active) return;
    if (!force && sprite.anims.currentAnim?.key === key && sprite.anims.isPlaying) {
      return;
    }
    sprite.play(key, force);
  }

  private playZombieAnim(key: string, force = false): void {
    this.playEnemyAnim(this.zombie, key, force);
  }

  // --- Bos zombie -------------------------------------------------------
  // Berdiri di ujung kanan gambar gua terakhir. Diam sampai pemain dekat,
  // lalu mengejar dan menyerang. Darahnya lebih banyak dan persentasenya
  // tampil di dalam bar HP.
  private spawnBoss(): void {
    if (!this.place.emptyBg || this.boss || hasBossDefeated()) return;
    if (!this.textures.exists(BOSS_KEY)) return;
    buildBossFrames(this);
    this.buildBossAnims();
    const x = this.bossHomeX || this.worldW - BOSS_POST_MARGIN;
    const shadow = this.add
      .image(x, this.groundY, "outdoor-shadow")
      .setOrigin(0.5, 0.5)
      .setDepth(5.5)
      .setScale(3.4, 1.8);
    const sprite = this.add
      .sprite(x, this.groundY + BOSS_Y_OFFSET, BOSS_KEY, "boss-walk-0")
      .setOrigin(0.5, 1)
      .setScale(BOSS_SCALE)
      .setDepth(6.2)
      .setFlipX(true);
    sprite.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    const hpBar = this.add.graphics().setDepth(6.9);
    const hpText = crisp(
      this.add.text(0, 0, "100%", {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontStyle: "bold",
        fontSize: "11px",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 2,
      })
    )
      .setOrigin(0.5, 0.5)
      .setDepth(7)
      .setVisible(false);
    this.boss = {
      kind: "boss",
      sprite,
      shadow,
      hp: BOSS_HP,
      maxHp: BOSS_HP,
      state: "approach",
      hurtUntil: 0,
      attackUntil: 0,
      nextAttackAt: this.time.now + 700,
      safeUntil: 0,
      passive: false,
      hpBar,
      hpText,
      dormant: true,
      homeX: x,
      attackDamage: BOSS_ATTACK_DAMAGE,
      attackGapMs: BOSS_ATTACK_GAP_MS,
      stopGap: BOSS_STOP_GAP,
      patrolDir: -1,
      patrolMin: Math.max(40, x - 70),
      patrolMax: Math.min(this.worldW - 40, x + 70),
    };
    this.drawZombieHpBar(this.boss);
  }

  private updateBoss(delta: number): void {
    const b = this.boss;
    if (!b || b.state === "dying" || b.state === "dead") return;
    const now = this.time.now;
    b.sprite.setFlipX(b.sprite.x >= this.player.x);
    this.drawZombieHpBar(b);
    // Pemain bersembunyi di loker: bos jalan santai, tidak menyerang.
    if (this.isPlayerHidden()) {
      this.wanderEnemyWhileHidden(b, delta, "boss-walk");
      return;
    }
    if (b.dormant) {
      if (this.player.x < b.sprite.x - BOSS_ACTIVATE_RANGE) {
        b.sprite.anims.stop();
        if (b.sprite.frame.name !== "boss-walk-0") {
          b.sprite.setTexture(BOSS_KEY, "boss-walk-0");
        }
        return;
      }
      b.dormant = false;
      // Bos pertama muncul sendirian (tanpa zombi kecil) dan mudah dikalahkan.
      const beginBossFight = () => {
        this.playEnemyAnim(b, "boss-aggro", true);
        if (this.zombie) this.playEnemyAnim(this.zombie, "zombie-aggro", true);
        this.showObjectiveHud(
          true,
          t("kalahkan zombi besar", "defeat the giant zombie")
        );
        b.nextAttackAt = this.time.now + 700;
      };
      if (!this.bossIntroShown) {
        this.bossIntroShown = true;
        this.startBossIntro(b, beginBossFight);
        return;
      }
      beginBossFight();
    }
    if (now < b.safeUntil || now < b.attackUntil) return;
    if (b.state === "hurt") {
      if (now >= b.hurtUntil) {
        b.state = "approach";
        this.playEnemyAnim(b, "boss-aggro", true);
      }
      return;
    }
    const dx = b.sprite.x - this.player.x;
    const dist = Math.abs(dx);
    if (dist > b.stopGap) {
      const close = dist < 180;
      this.playEnemyAnim(b, close ? "boss-aggro" : "boss-walk");
      const speed = close ? BOSS_AGGRO_SPEED : BOSS_WALK_SPEED;
      const dir = dx > 0 ? -1 : 1;
      let nx = b.sprite.x + dir * speed * delta;
      nx = Phaser.Math.Clamp(
        nx,
        dir < 0 ? this.player.x + b.stopGap : 0,
        dir > 0 ? this.player.x - b.stopGap : this.worldW + 20
      );
      b.sprite.x = nx;
      b.shadow.x = nx;
      return;
    }
    this.playEnemyAnim(b, "boss-aggro");
    if (now < b.nextAttackAt) return;
    b.nextAttackAt = now + b.attackGapMs;
    b.attackUntil = now + 520;
    this.playEnemyAnim(b, "boss-slam", true);
    const fromX = b.sprite.x;
    const toX = this.player.x + (dx > 0 ? 34 : -34);
    this.tweens.add({
      targets: b.sprite,
      x: toX,
      duration: 220,
      yoyo: true,
      ease: "Sine.easeIn",
      onComplete: () => {
        if (b.sprite.active) b.sprite.x = fromX;
        b.shadow.x = b.sprite.x;
      },
      onUpdate: () => {
        b.shadow.x = b.sprite.x;
      },
    });
    this.time.delayedCall(260, () => {
      if (!this.scene.isActive() || this.boss !== b || b.state !== "approach") return;
      if (this.isPlayerHidden()) return;
      this.damagePlayer(b.attackDamage);
    });
  }

  // Sebelum dialog bos: kamera geser ke bos dulu, baru dialog terbuka.
  // Setelah dialog selesai, kamera kembali ke pemain.
  private startBossIntro(b: Enemy, onDialogEnd: () => void): void {
    this.bossIntroPanning = true;
    // Selama kamera ke bos dan dialog, semua zombie diam dulu.
    const freeze = (e?: Enemy) => {
      if (!e?.sprite.active) return;
      const key = e.kind === "boss" ? BOSS_KEY : ZOMBIE_KEY;
      const frame = e.kind === "boss" ? "boss-walk-0" : "walk-0";
      e.sprite.anims.stop();
      e.sprite.setTexture(key, frame);
    };
    freeze(b);
    for (const m of this.bossMinions) freeze(m);
    freeze(this.zombie);
    const cam = this.cameras.main;
    const centerY = this.worldCenterY;
    cam.stopFollow();
    cam.pan(
      Phaser.Math.Clamp(b.sprite.x, 0, this.worldW),
      centerY,
      550,
      "Sine.easeInOut",
      true,
      (_c, progress) => {
        if (progress < 1) return;
        this.bossIntroPanning = false;
        if (!this.scene.isActive()) return;
        this.openChat("boss1");
        if (this.dialogOpen) {
          this.chatEndAction = () => {
            // Titik bangkit setelah mati saat melawan bos: posisi tepat
            // setelah dialog bos selesai.
            this.bossFightStartX = this.player.x;
            onDialogEnd();
            this.returnCameraToPlayer();
          };
        } else {
          this.bossFightStartX = this.player.x;
          onDialogEnd();
          this.returnCameraToPlayer();
        }
      }
    );
  }

  private returnCameraToPlayer(): void {
    const cam = this.cameras.main;
    cam.pan(
      this.player.x,
      this.worldCenterY,
      500,
      "Sine.easeInOut",
      true,
      (_c, progress) => {
        if (progress < 1 || !this.scene.isActive()) return;
        cam.startFollow(this.player, true, 0.12, 0);
        // startFollow menaruh kamera di posisi y pemain (dekat tanah);
        // kembalikan ke tengah dunia seperti posisi awal.
        cam.centerOnY(this.worldCenterY);
      }
    );
  }

  private hitBoss(): void {
    const b = this.boss;
    if (!b || b.state !== "approach") return;
    b.dormant = false;
    b.hp -= SWORD_DAMAGE;
    this.drawZombieHpBar(b);
    const spark = this.add
      .image(b.sprite.x, b.sprite.y - 30 * BOSS_SCALE, "outdoor-dust")
      .setTint(0xffffff)
      .setScale(8)
      .setDepth(6.8);
    this.tweens.add({
      targets: spark,
      alpha: 0,
      scale: 12,
      duration: 220,
      onComplete: () => spark.destroy(),
    });
    if (b.hp <= 0) {
      this.drawZombieHpBar(b);
      this.defeatBoss();
      return;
    }
    b.state = "hurt";
    b.hurtUntil = this.time.now + 400;
    this.playEnemyAnim(b, "boss-damage", true);
    const side = b.sprite.x >= this.player.x ? 1 : -1;
    const pushed = b.sprite.x + side * 12;
    const nx =
      side > 0
        ? Phaser.Math.Clamp(pushed, this.player.x + b.stopGap, this.worldW + 20)
        : Phaser.Math.Clamp(pushed, 0, this.player.x - b.stopGap);
    this.tweens.add({
      targets: b.sprite,
      x: nx,
      duration: 160,
      ease: "Sine.easeOut",
      onUpdate: () => {
        b.shadow.x = b.sprite.x;
      },
    });
    b.shadow.x = nx;
  }

  private defeatBoss(): void {
    const b = this.boss;
    if (!b) return;
    b.state = "dying";
    b.hpBar.clear();
    b.hpText?.setVisible(false);
    this.playEnemyAnim(b, "boss-dying", true);
    this.time.delayedCall(1400, () => {
      if (this.boss !== b || b.state !== "dying") return;
      b.state = "dead";
      this.tweens.add({
        targets: [b.sprite, b.shadow],
        alpha: 0,
        duration: 420,
        ease: "Sine.easeOut",
        onComplete: () => {
          b.sprite.destroy();
          b.shadow.destroy();
          b.hpBar.destroy();
          b.hpText?.destroy();
          if (this.boss === b) this.boss = undefined;
          // Bos pertama kalah: kamera maju memperlihatkan 3 bos zombie lagi.
          this.startBossWave();
        },
      });
    });
  }

  // --- Gelombang 3 bos zombie ------------------------------------------
  // Setelah bos pertama kalah, kamera geser ke depan memperlihatkan 3 bos
  // zombie, lalu dialog berjalan dan mereka menyerang bersama-sama.
  private startBossWave(): void {
    if (
      this.bossWaveTriggered ||
      hasBossDefeated() ||
      !this.place.emptyBg
    ) {
      return;
    }
    this.bossWaveTriggered = true;
    this.attackQueued = false;
    this.swingStartAt = -1;
    this.player.stop();
    if (this.swordSheetActive()) this.player.setTexture(SWORD_KEY, 0);
    this.spawnBossSquad();
    const focus = this.bossSquad[1]?.sprite.x ?? this.player.x + 400;
    this.bossIntroPanning = true;
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.pan(
      focus,
      this.worldCenterY,
      700,
      "Sine.easeInOut",
      true,
      (_c, progress) => {
        if (progress < 1) return;
        this.bossIntroPanning = false;
        if (!this.scene.isActive()) return;
        this.interactBlockedUntil = 0;
        this.openChat("boss_wave1");
        const begin = () => {
          this.startBossSquadFight();
          this.returnCameraToPlayer();
        };
        if (this.dialogOpen) this.chatEndAction = begin;
        else begin();
      }
    );
  }

  private spawnBossSquad(): void {
    if (!this.textures.exists(BOSS_KEY)) return;
    buildBossFrames(this);
    this.buildBossAnims();
    const now = this.time.now;
    SQUAD_BOSS_XS.forEach((offset, i) => {
      const x = Phaser.Math.Clamp(
        this.bossHomeX + offset,
        120,
        this.worldW - 120
      );
      const shadow = this.add
        .image(x, this.groundY, "outdoor-shadow")
        .setOrigin(0.5, 0.5)
        .setDepth(5.5)
        .setScale(3.4, 1.8);
      const sprite = this.add
        .sprite(x, this.groundY + BOSS_Y_OFFSET, BOSS_KEY, "boss-walk-0")
        .setOrigin(0.5, 1)
        .setScale(BOSS_SCALE)
        .setDepth(6.2)
        .setFlipX(true);
      sprite.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      const hpBar = this.add.graphics().setDepth(6.9);
      const hpText = crisp(
        this.add.text(0, 0, "100%", {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontStyle: "bold",
          fontSize: "11px",
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 2,
        })
      )
        .setOrigin(0.5, 0.5)
        .setDepth(7)
        .setVisible(false);
      const member: Enemy = {
        kind: "boss",
        sprite,
        shadow,
        hp: SQUAD_BOSS_HP,
        maxHp: SQUAD_BOSS_HP,
        state: "approach",
        hurtUntil: 0,
        attackUntil: 0,
        // Semua menyerang hampir bersamaan supaya pukulannya terasa sakit.
        nextAttackAt: now + 900,
        safeUntil: 0,
        passive: false,
        hpBar,
        hpText,
        attackDamage: SQUAD_BOSS_DAMAGE,
        attackGapMs: SQUAD_BOSS_ATTACK_GAP_MS,
        stopGap: 64 + i * 30,
        patrolDir: -1,
        patrolMin: Math.max(40, x - 70),
        patrolMax: Math.min(this.worldW - 40, x + 70),
      };
      this.bossSquad.push(member);
      this.drawZombieHpBar(member);
    });
  }

  private startBossSquadFight(): void {
    const now = this.time.now;
    for (const m of this.bossSquad) {
      if (m.state !== "approach" && m.state !== "hurt") continue;
      m.state = "approach";
      m.nextAttackAt = now + 900;
      m.attackUntil = 0;
      m.safeUntil = 0;
      this.playEnemyAnim(m, "boss-aggro", true);
    }
  }

  private updateBossSquad(delta: number): void {
    const now = this.time.now;
    for (const m of [...this.bossSquad]) {
      if (!m.sprite.active) continue;
      if (m.state === "dying" || m.state === "dead") continue;
      m.sprite.setFlipX(m.sprite.x >= this.player.x);
      this.drawZombieHpBar(m);
      if (this.isPlayerHidden()) {
        this.wanderEnemyWhileHidden(m, delta, "boss-walk");
        continue;
      }
      if (now < m.safeUntil || now < m.attackUntil) continue;
      if (m.state === "hurt") {
        if (now >= m.hurtUntil) {
          m.state = "approach";
          this.playEnemyAnim(m, "boss-aggro", true);
        }
        continue;
      }
      const dx = m.sprite.x - this.player.x;
      const dist = Math.abs(dx);
      if (dist > m.stopGap) {
        const close = dist < 180;
        this.playEnemyAnim(m, close ? "boss-aggro" : "boss-walk");
        const speed = close ? SQUAD_BOSS_AGGRO_SPEED : SQUAD_BOSS_WALK_SPEED;
        const dir = dx > 0 ? -1 : 1;
        let nx = m.sprite.x + dir * speed * delta;
        nx = Phaser.Math.Clamp(
          nx,
          dir < 0 ? this.player.x + m.stopGap : 0,
          dir > 0 ? this.player.x - m.stopGap : this.worldW + 20
        );
        m.sprite.x = nx;
        m.shadow.x = nx;
        continue;
      }
      this.playEnemyAnim(m, "boss-aggro");
      if (now < m.nextAttackAt) continue;
      m.nextAttackAt = now + m.attackGapMs;
      m.attackUntil = now + 520;
      this.playEnemyAnim(m, "boss-slam", true);
      const fromX = m.sprite.x;
      const toX = this.player.x + (dx > 0 ? 34 : -34);
      this.tweens.add({
        targets: m.sprite,
        x: toX,
        duration: 220,
        yoyo: true,
        ease: "Sine.easeIn",
        onComplete: () => {
          if (m.sprite.active) m.sprite.x = fromX;
          m.shadow.x = m.sprite.x;
        },
        onUpdate: () => {
          m.shadow.x = m.sprite.x;
        },
      });
      this.time.delayedCall(260, () => {
        if (!this.scene.isActive()) return;
        if (!this.bossSquad.includes(m)) return;
        if (m.state !== "approach") return;
        if (this.isPlayerHidden()) return;
        this.damagePlayer(m.attackDamage);
      });
    }
  }

  private defeatSquadBoss(m: Enemy): void {
    if (m.state === "dying" || m.state === "dead") return;
    m.state = "dying";
    m.hpBar.clear();
    m.hpText?.setVisible(false);
    this.playEnemyAnim(m, "boss-dying", true);
    this.time.delayedCall(1400, () => {
      if (m.state !== "dying") return;
      m.state = "dead";
      this.tweens.add({
        targets: [m.sprite, m.shadow],
        alpha: 0,
        duration: 420,
        ease: "Sine.easeOut",
        onComplete: () => {
          m.sprite.destroy();
          m.shadow.destroy();
          m.hpBar.destroy();
          m.hpText?.destroy();
          this.bossSquad = this.bossSquad.filter((e) => e !== m);
          const alive = this.bossSquad.some(
            (e) => e.state === "approach" || e.state === "hurt" || e.state === "dying"
          );
          if (!alive) this.onBossSquadCleared();
        },
      });
    });
  }

  private onBossSquadCleared(): void {
    if (hasBossDefeated()) return;
    markBossDefeated();
    this.showObjectiveHud(false);
  }

  private clearBossSquad(): void {
    for (const m of [...this.bossSquad]) {
      this.tweens.killTweensOf(m.sprite);
      this.tweens.killTweensOf(m.shadow);
      m.sprite.destroy();
      m.shadow.destroy();
      m.hpBar.destroy();
      m.hpText?.destroy();
    }
    this.bossSquad = [];
  }

  private hitSquadBoss(m: Enemy): void {
    if (m.state !== "approach") return;
    m.hp -= SWORD_DAMAGE;
    this.drawZombieHpBar(m);
    const spark = this.add
      .image(m.sprite.x, m.sprite.y - 30 * BOSS_SCALE, "outdoor-dust")
      .setTint(0xffffff)
      .setScale(8)
      .setDepth(6.8);
    this.tweens.add({
      targets: spark,
      alpha: 0,
      scale: 12,
      duration: 220,
      onComplete: () => spark.destroy(),
    });
    if (m.hp <= 0) {
      this.drawZombieHpBar(m);
      this.defeatSquadBoss(m);
      return;
    }
    m.state = "hurt";
    m.hurtUntil = this.time.now + 400;
    this.playEnemyAnim(m, "boss-damage", true);
    const side = m.sprite.x >= this.player.x ? 1 : -1;
    const pushed = m.sprite.x + side * 12;
    const nx =
      side > 0
        ? Phaser.Math.Clamp(pushed, this.player.x + m.stopGap, this.worldW + 20)
        : Phaser.Math.Clamp(pushed, 0, this.player.x - m.stopGap);
    this.tweens.add({
      targets: m.sprite,
      x: nx,
      duration: 160,
      ease: "Sine.easeOut",
      onUpdate: () => {
        m.shadow.x = m.sprite.x;
      },
    });
    m.shadow.x = nx;
  }

  private resetBoss(): void {
    if (!this.place.emptyBg || hasBossDefeated() || !this.boss) return;
    const b = this.boss;
    this.tweens.killTweensOf(b.sprite);
    b.state = "approach";
    b.dormant = true;
    b.hp = b.maxHp;
    b.hurtUntil = 0;
    b.attackUntil = 0;
    b.nextAttackAt = this.time.now + 700;
    b.safeUntil = this.time.now + 2000;
    b.sprite.setAlpha(1);
    b.sprite.x = b.homeX ?? this.bossHomeX;
    b.shadow.x = b.sprite.x;
    b.sprite.anims.stop();
    b.sprite.setTexture(BOSS_KEY, "boss-walk-0");
    b.sprite.setFlipX(true);
    this.drawZombieHpBar(b);
  }

  // --- F4 sebagai bantuan ----------------------------------------------
  // Semua karakter diam: hentikan animasi dan gerakan musuh saat adegan F4.
  private freezeAllEnemies(): void {
    const freeze = (e?: Enemy) => {
      if (!e?.sprite.active) return;
      this.tweens.killTweensOf(e.sprite);
      this.tweens.killTweensOf(e.shadow);
      const key = e.kind === "boss" ? BOSS_KEY : ZOMBIE_KEY;
      const frame = e.kind === "boss" ? "boss-walk-0" : "walk-0";
      e.sprite.anims.stop();
      e.sprite.setTexture(key, frame);
    };
    freeze(this.boss);
    freeze(this.zombie);
    for (const m of this.bossMinions) freeze(m);
    for (const m of this.bossSquad) freeze(m);
  }

  // Darah FTRMAN 10% saat melawan bos: dialog singkat "FTRMAN!", lalu
  // F4 terbang dari belakang FTRMAN menembus bos dan mengalahkannya.
  private startF4Rescue(): void {
    if (this.f4RescueTriggered) return;
    this.f4RescueTriggered = true;
    this.f4CutsceneActive = true;
    this.attackQueued = false;
    this.swingStartAt = -1;
    this.player.stop();
    this.player.anims.timeScale = 1;
    if (this.swordSheetActive()) {
      this.playerSheet = SWORD_KEY;
      this.player.setTexture(SWORD_KEY, 0);
    } else {
      this.player.setTexture(this.playerSheet, 0);
    }
    this.freezeAllEnemies();
    this.interactBlockedUntil = 0;
    this.openChat("f4_rescue1");
    if (this.dialogOpen) {
      this.chatEndAction = () => this.playF4RescueFlight();
    } else {
      this.playF4RescueFlight();
    }
  }

  // Terbangkan F4: mulai dari belakang FTRMAN, menembus bos, lalu mendarat
  // di depan FTRMAN menghadapnya (frame ke-10) dan bicara.
  private playF4RescueFlight(): void {
    if (!this.scene.isActive()) return;
    const boss = this.boss;
    const aliveSquad = this.bossSquad.filter(
      (m) => m.sprite.active && m.state !== "dying" && m.state !== "dead"
    );
    let dir = this.facingLeft ? -1 : 1;
    let targetX = this.player.x + dir * 170;
    let endX = targetX + dir * 100;
    if (boss && boss.state !== "dying" && boss.state !== "dead") {
      dir = boss.sprite.x < this.player.x ? -1 : 1;
      targetX = boss.sprite.x;
      endX = targetX + dir * 100;
    } else if (aliveSquad.length > 0) {
      const xs = aliveSquad.map((m) => m.sprite.x);
      const nearest = aliveSquad.reduce((a, b) =>
        Math.abs(a.sprite.x - this.player.x) <= Math.abs(b.sprite.x - this.player.x)
          ? a
          : b
      );
      dir = nearest.sprite.x < this.player.x ? -1 : 1;
      // F4 menembus semua bos: mulai dari yang terdekat sampai yang terjauh.
      targetX = dir > 0 ? Math.min(...xs) : Math.max(...xs);
      endX = (dir > 0 ? Math.max(...xs) : Math.min(...xs)) + dir * 100;
    }
    // FTRMAN menghadap ke arah F4 bergerak, supaya F4 muncul dari
    // belakangnya (bukan dari depan) walau sebelumnya menghadap kiri.
    this.facingLeft = dir < 0;
    if (this.swordSheetActive()) {
      this.playerSheet = SWORD_KEY;
      this.player.setTexture(SWORD_KEY, 0);
      this.player.setFlipX(this.facingLeft);
    } else {
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
    }
    this.launchF4Dash(dir, endX, targetX, () => {
      if (boss && this.boss === boss && boss.state !== "dying" && boss.state !== "dead") {
        this.killBossWithF4(boss);
      }
      for (const m of aliveSquad) {
        if (m.state === "dying" || m.state === "dead") continue;
        this.drawF4Impact(m.sprite.x);
        this.defeatSquadBoss(m);
      }
    }, () => {
      this.time.delayedCall(240, () => {
        if (!this.scene.isActive()) return;
        this.moveF4ToFrontAndSpeak(dir);
      });
    });
  }

  // F4 terbang cepat dari belakang FTRMAN ke titik endX. onPass dipanggil
  // saat F4 melewati passX (menembus musuh).
  private launchF4Dash(
    dir: number,
    endX: number,
    passX: number,
    onPass?: () => void,
    onDone?: () => void
  ): void {
    const f4 = this.add
      .sprite(this.player.x - dir * 90, this.groundY - F4HELP_FLY_Y, F4HELP_KEY, 0)
      .setOrigin(0.5, 1)
      .setScale(F4HELP_SCALE)
      .setDepth(8)
      .setFlipX(dir < 0)
      .setAlpha(0);
    f4.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.f4Sprite = f4;
    if (this.anims.exists("f4-help-fly")) f4.play("f4-help-fly");
    this.tweens.add({ targets: f4, alpha: 1, duration: 100 });
    let passed = false;
    const checkPass = () => {
      if (passed) return;
      const x = f4.x;
      if ((dir > 0 && x >= passX) || (dir < 0 && x <= passX)) {
        passed = true;
        onPass?.();
      }
    };
    this.tweens.add({
      targets: f4,
      x: endX,
      duration: 420,
      ease: "Quad.easeIn",
      onUpdate: checkPass,
      onComplete: () => {
        if (!f4.active) return;
        if (!passed) {
          passed = true;
          onPass?.();
        }
        onDone?.();
      },
    });
  }

  // Kilatan tebasan F4 saat menembus musuh.
  private drawF4Impact(x: number): void {
    const g = this.add.graphics().setDepth(7.5);
    const cy = this.groundY - 56;
    g.lineStyle(6, 0xdff6ff, 0.95);
    g.lineBetween(x - 78, cy + 34, x + 78, cy - 34);
    g.lineStyle(4, 0x8fe7ff, 0.9);
    g.lineBetween(x - 62, cy - 30, x + 62, cy + 30);
    this.tweens.add({
      targets: g,
      alpha: 0,
      duration: 320,
      ease: "Sine.easeOut",
      onComplete: () => g.destroy(),
    });
    const spark = this.add
      .image(x, cy, "outdoor-dust")
      .setTint(0x9fe8ff)
      .setScale(10)
      .setDepth(7.6);
    this.tweens.add({
      targets: spark,
      alpha: 0,
      scale: 18,
      duration: 320,
      onComplete: () => spark.destroy(),
    });
  }

  // Bos langsung mati ditembus F4, zombi kecilnya ikut tumbang.
  private killBossWithF4(b: Enemy): void {
    if (this.boss !== b) return;
    if (b.state === "dying" || b.state === "dead") return;
    this.drawF4Impact(b.sprite.x);
    this.defeatBoss();
    for (const m of [...this.bossMinions]) {
      if (m.state === "approach" || m.state === "hurt") {
        m.hp = 0;
        this.drawZombieHpBar(m);
        this.defeatMinion(m);
      }
    }
  }

  // F4 mendarat di depan FTRMAN, menghadap FTRMAN (frame ke-10), lalu bicara.
  private moveF4ToFrontAndSpeak(dir: number): void {
    const f4 = this.f4Sprite;
    if (!f4 || !f4.active) return;
    const standX = Phaser.Math.Clamp(
      this.player.x + dir * 76,
      48,
      this.worldW - 48
    );
    this.tweens.add({
      targets: f4,
      x: standX,
      y: this.groundY + 18,
      duration: 300,
      ease: "Sine.easeOut",
      onComplete: () => {
        if (!f4.active) return;
        f4.anims.stop();
        f4.setFlipX(dir > 0); // F4 di sisi depan FTRMAN: balik menghadap FTRMAN
        f4.setTexture(F4HELP_KEY, F4HELP_STAND_FRAME);
        f4.setPosition(standX, this.groundY + 18);
        this.interactBlockedUntil = 0;
        this.openChat("f4_rescue2");
        if (this.dialogOpen) {
          this.chatEndAction = () => this.hideF4AndUnlockButton();
        } else {
          this.hideF4AndUnlockButton();
        }
      },
    });
  }

  // Setelah F4 bicara: F4 hilang, tombol F4 + [E] muncul di kanan layar.
  private hideF4AndUnlockButton(): void {
    const f4 = this.f4Sprite;
    this.f4Sprite = undefined;
    if (f4 && f4.active) {
      this.tweens.add({
        targets: f4,
        alpha: 0,
        y: f4.y - 24,
        duration: 280,
        ease: "Sine.easeOut",
        onComplete: () => f4.destroy(),
      });
    }
    this.f4CutsceneActive = false;
    this.f4SummonBusy = false;
    this.f4SummonUnlocked = true;
    markF4HelperUnlocked();
    this.showF4Button();
  }

  // Tombol F4 di kanan layar dengan tulisan kecil [E] di atasnya.
  private showF4Button(): void {
    if (this.f4Button || !this.place.emptyBg) return;
    if (!this.textures.exists("f4-portrait")) buildF4Portrait(this);
    const icon = this.add
      .image(0, 0, "f4-portrait")
      .setDisplaySize(44, 44)
      .setOrigin(0.5, 0.5);
    const key = crisp(
      this.add
        .text(0, -32, "[E]", {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontStyle: "bold",
          fontSize: "13px",
          color: "#ffd08a",
          stroke: "#0b1220",
          strokeThickness: 3,
        })
        .setOrigin(0.5, 0.5)
    );
    const hit = this.add
      .rectangle(0, -4, 54, 82, 0xffffff, 0)
      .setOrigin(0.5, 0.5)
      .setInteractive({ useHandCursor: true });
    hit.on("pointerdown", () => {
      this.f4SummonQueued = true;
    });
    const cooldown = crisp(
      this.add
        .text(0, 28, "", {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontStyle: "bold",
          fontSize: "12px",
          color: "#ffd08a",
          stroke: "#0b1220",
          strokeThickness: 3,
        })
        .setOrigin(0.5, 0.5)
    ).setVisible(false);
    this.f4CooldownText = cooldown;
    this.f4Button = this.add
      .container(0, 0, [hit, icon, key, cooldown])
      .setDepth(32);
  }

  // Posisi tombol F4 menempel di sisi kanan layar.
  private updateF4ButtonLayout(): void {
    const btn = this.f4Button;
    if (!btn) return;
    const cam = this.cameras.main;
    cam.preRender();
    const view = cam.worldView;
    btn.setPosition(view.right - 34, view.centerY + 10);
    btn.setScale((1 / ZOOM) * 0.92);
    btn.setVisible(
      this.f4SummonUnlocked &&
        !this.f4CutsceneActive &&
        !this.f4SummonBusy &&
        !this.dialogOpen &&
        !this.dying
    );
    // Tampilkan sisa jeda 5 detik di bawah ikon F4.
    const remain = this.f4CooldownUntil - this.time.now;
    if (remain > 0) {
      btn.setAlpha(0.55);
      this.f4CooldownText
        ?.setVisible(true)
        .setText(`${Math.ceil(remain / 1000)}s`);
    } else {
      btn.setAlpha(1);
      this.f4CooldownText?.setVisible(false);
    }
  }

  // Panggil F4 dengan E (atau klik tombol): F4 terbang dari belakang FTRMAN
  // menembus musuh terdekat, lalu menghilang.
  private triggerF4Summon(): void {
    if (!this.f4SummonUnlocked || this.f4CutsceneActive || this.f4SummonBusy) return;
    if (this.dialogOpen || this.dying || this.isPlayerHidden()) return;
    // Masih jeda 5 detik: abaikan panggilan.
    if (this.time.now < this.f4CooldownUntil) return;
    this.f4CooldownUntil = this.time.now + F4_SUMMON_COOLDOWN_MS;
    this.attackQueued = false;
    this.f4SummonBusy = true;
    this.f4CutsceneActive = true;
    this.swingStartAt = -1;
    this.player.stop();
    this.freezeAllEnemies();
    const enemies: Enemy[] = [];
    const add = (e?: Enemy) => {
      if (e && (e.state === "approach" || e.state === "hurt")) enemies.push(e);
    };
    add(this.boss);
    add(this.zombie);
    for (const m of this.bossMinions) add(m);
    for (const m of this.bossSquad) add(m);
    let target: Enemy | undefined;
    let best = Infinity;
    for (const e of enemies) {
      const d = Math.abs(e.sprite.x - this.player.x);
      if (d < best) {
        best = d;
        target = e;
      }
    }
    const dir = target
      ? target.sprite.x < this.player.x
        ? -1
        : 1
      : this.facingLeft
        ? -1
        : 1;
    const targetX = target ? target.sprite.x : this.player.x + dir * 150;
    const endX = targetX + dir * (target ? 100 : 0);
    // FTRMAN menghadap ke arah F4 bergerak, supaya F4 muncul dari
    // belakangnya (bukan dari depan) walau sebelumnya menghadap kiri.
    this.facingLeft = dir < 0;
    if (this.swordSheetActive()) {
      this.playerSheet = SWORD_KEY;
      this.player.setTexture(SWORD_KEY, 0);
      this.player.setFlipX(this.facingLeft);
    } else {
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
    }
    this.launchF4Dash(dir, endX, targetX, () => {
      if (!target) return;
      if (target === this.boss) {
        this.killBossWithF4(target);
        return;
      }
      this.drawF4Impact(target.sprite.x);
      if (target === this.zombie) {
        target.hp = 0;
        this.drawZombieHpBar(target);
        this.defeatZombie();
        return;
      }
      if (this.bossSquad.includes(target)) {
        target.hp = 0;
        this.drawZombieHpBar(target);
        this.defeatSquadBoss(target);
        return;
      }
      target.hp = 0;
      this.drawZombieHpBar(target);
      this.defeatMinion(target);
    }, () => {
      const f4 = this.f4Sprite;
      this.f4Sprite = undefined;
      if (f4 && f4.active) {
        this.tweens.add({
          targets: f4,
          alpha: 0,
          y: f4.y - 20,
          duration: 240,
          ease: "Sine.easeOut",
          onComplete: () => f4.destroy(),
        });
      }
      this.f4CutsceneActive = false;
      this.f4SummonBusy = false;
    });
  }

  // Gerakkan zombie tiap frame: jalan ke pemain, lalu menyerang kalau dekat.
  private updateZombie(delta: number): void {
    const z = this.zombie;
    if (!z || z.state === "dying" || z.state === "dead") return;
    const now = this.time.now;
    // Zombie selalu menghadap pemain (gambar aslinya menghadap kanan).
    z.sprite.setFlipX(z.sprite.x >= this.player.x);
    this.drawZombieHpBar(z);
    // Pemain bersembunyi di loker: zombie jalan santai, tidak menyerang.
    if (this.isPlayerHidden()) {
      this.wanderEnemyWhileHidden(z, delta, "zombie-walk");
      return;
    }
    if (now < z.safeUntil || now < z.attackUntil) return;
    if (z.state === "hurt") {
      if (now >= z.hurtUntil) {
        z.state = "approach";
        this.playZombieAnim("zombie-aggro", true);
      }
      return;
    }
    const dx = z.sprite.x - this.player.x;
    const dist = Math.abs(dx);
    if (dist > ZOMBIE_STOP_GAP) {
      const close = dist < 150;
      this.playZombieAnim(close ? "zombie-aggro" : "zombie-walk");
      const speed = close ? ZOMBIE_AGGRO_SPEED : ZOMBIE_WALK_SPEED;
      // Jalan ke arah pemain, baik pemain di kiri maupun di kanan.
      const dir = dx > 0 ? -1 : 1;
      let nx = z.sprite.x + dir * speed * delta;
      nx = Phaser.Math.Clamp(
        nx,
        dir < 0 ? this.player.x + ZOMBIE_STOP_GAP : 0,
        dir > 0 ? this.player.x - ZOMBIE_STOP_GAP : this.worldW + 20
      );
      z.sprite.x = nx;
      z.shadow.x = z.sprite.x;
      return;
    }
    // Sudah di depan pemain: berhenti. Zombie baru menyerang setelah
    // pemain menebasnya dulu (awal pertemuan aman).
    this.playZombieAnim("zombie-aggro");
    if (z.passive) return;
    if (now < z.nextAttackAt) return;
    z.nextAttackAt = now + ZOMBIE_ATTACK_GAP_MS;
    z.attackUntil = now + 360;
    const fromX = z.sprite.x;
    const toX = this.player.x + (dx > 0 ? 26 : -26);
    this.tweens.add({
      targets: z.sprite,
      x: toX,
      duration: 150,
      yoyo: true,
      ease: "Sine.easeIn",
      onComplete: () => {
        if (z.sprite.active) z.sprite.x = fromX;
        z.shadow.x = z.sprite.x;
      },
      onUpdate: () => {
        z.shadow.x = z.sprite.x;
      },
    });
    this.time.delayedCall(140, () => {
      if (!this.scene.isActive() || this.zombie !== z || z.state !== "approach") return;
      if (this.isPlayerHidden()) return;
      this.damagePlayer(ZOMBIE_ATTACK_DAMAGE);
    });
  }

  // Dua zombi kecil tambahan saat melawan bos. Mereka muncul langsung di
  // dalam map (dekat bos), bukan dari luar map.
  private spawnBossMinions(): void {
    if (this.bossMinionsSpawned || this.bossMinions.length > 0) return;
    if (!this.place.emptyBg || !this.textures.exists(ZOMBIE_KEY)) return;
    this.bossMinionsSpawned = true;
    buildZombieFrames(this);
    this.buildZombieAnims();
    const now = this.time.now;
    const baseX = this.boss?.sprite.x ?? this.bossHomeX;
    for (const offset of BOSS_MINION_OFFSETS) {
      const x = Phaser.Math.Clamp(baseX + offset, 60, this.worldW - 60);
      const shadow = this.add
        .image(x, this.groundY, "outdoor-shadow")
        .setOrigin(0.5, 0.5)
        .setDepth(5.5)
        .setScale(ZOMBIE_SCALE, 1);
      const sprite = this.add
        .sprite(x, this.groundY + ZOMBIE_Y_OFFSET, ZOMBIE_KEY, "aggro-0")
        .setOrigin(0.5, 1)
        .setScale(ZOMBIE_SCALE)
        .setDepth(6.2)
        .setFlipX(true);
      sprite.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      const hpBar = this.add.graphics().setDepth(6.9);
      const minion: Enemy = {
        kind: "zombie",
        sprite,
        shadow,
        hp: ZOMBIE_HP,
        maxHp: ZOMBIE_HP,
        state: "approach",
        hurtUntil: 0,
        attackUntil: 0,
        nextAttackAt: now + 900,
        safeUntil: now + 500,
        passive: false,
        hpBar,
        attackDamage: ZOMBIE_ATTACK_DAMAGE,
        attackGapMs: ZOMBIE_ATTACK_GAP_MS,
        stopGap: ZOMBIE_STOP_GAP,
        patrolDir: 1,
        patrolMin: Math.max(40, x - 90),
        patrolMax: Math.min(this.worldW - 40, x + 90),
      };
      this.drawZombieHpBar(minion);
      // Diam dulu (frame jalan pertama) sampai dialog bos selesai.
      minion.sprite.setTexture(ZOMBIE_KEY, "walk-0");
      this.bossMinions.push(minion);
    }
  }

  private removeBossMinions(): void {
    for (const m of this.bossMinions) {
      this.tweens.killTweensOf(m.sprite);
      this.tweens.killTweensOf(m.shadow);
      m.state = "dead";
      m.sprite.destroy();
      m.shadow.destroy();
      m.hpBar.destroy();
      m.hpText?.destroy();
    }
    this.bossMinions = [];
    this.bossMinionsSpawned = false;
  }

  private updateBossMinions(delta: number): void {
    const now = this.time.now;
    for (const m of [...this.bossMinions]) {
      if (m.state === "dying" || m.state === "dead") continue;
      m.sprite.setFlipX(m.sprite.x >= this.player.x);
      this.drawZombieHpBar(m);
      if (this.isPlayerHidden()) {
        this.wanderEnemyWhileHidden(m, delta, "zombie-walk");
        continue;
      }
      if (now < m.safeUntil || now < m.attackUntil) continue;
      if (m.state === "hurt") {
        if (now >= m.hurtUntil) {
          m.state = "approach";
          this.playEnemyAnim(m, "zombie-aggro", true);
        }
        continue;
      }
      const dx = m.sprite.x - this.player.x;
      const dist = Math.abs(dx);
      if (dist > m.stopGap) {
        const close = dist < 150;
        this.playEnemyAnim(m, close ? "zombie-aggro" : "zombie-walk");
        const speed = close ? ZOMBIE_AGGRO_SPEED : ZOMBIE_WALK_SPEED;
        const dir = dx > 0 ? -1 : 1;
        const nx = Phaser.Math.Clamp(
          m.sprite.x + dir * speed * delta,
          40,
          this.worldW - 40
        );
        m.sprite.x = nx;
        m.shadow.x = nx;
        continue;
      }
      this.playEnemyAnim(m, "zombie-aggro");
      if (now < m.nextAttackAt) continue;
      m.nextAttackAt = now + m.attackGapMs;
      m.attackUntil = now + 360;
      const fromX = m.sprite.x;
      const toX = this.player.x + (dx > 0 ? 26 : -26);
      this.tweens.add({
        targets: m.sprite,
        x: toX,
        duration: 150,
        yoyo: true,
        ease: "Sine.easeIn",
        onComplete: () => {
          if (m.sprite.active) m.sprite.x = fromX;
          m.shadow.x = m.sprite.x;
        },
        onUpdate: () => {
          m.shadow.x = m.sprite.x;
        },
      });
      this.time.delayedCall(140, () => {
        if (!this.scene.isActive() || !this.bossMinions.includes(m)) return;
        if (m.state !== "approach" || this.isPlayerHidden()) return;
        this.damagePlayer(m.attackDamage);
      });
    }
  }

  private hitMinion(m: Enemy): void {
    if (m.state !== "approach") return;
    m.hp -= SWORD_DAMAGE;
    this.drawZombieHpBar(m);
    const spark = this.add
      .image(m.sprite.x, m.sprite.y - 26 * ZOMBIE_SCALE, "outdoor-dust")
      .setTint(0xffffff)
      .setScale(6)
      .setDepth(6.8);
    this.tweens.add({
      targets: spark,
      alpha: 0,
      scale: 9,
      duration: 220,
      onComplete: () => spark.destroy(),
    });
    if (m.hp <= 0) {
      this.drawZombieHpBar(m);
      this.defeatMinion(m);
      return;
    }
    m.state = "hurt";
    m.hurtUntil = this.time.now + 400;
    this.playEnemyAnim(m, "zombie-damage", true);
    const side = m.sprite.x >= this.player.x ? 1 : -1;
    const pushed = m.sprite.x + side * 18;
    const nx = Phaser.Math.Clamp(pushed, 40, this.worldW - 40);
    this.tweens.add({
      targets: m.sprite,
      x: nx,
      duration: 160,
      ease: "Sine.easeOut",
      onUpdate: () => {
        m.shadow.x = m.sprite.x;
      },
    });
    m.shadow.x = nx;
  }

  private defeatMinion(m: Enemy): void {
    if (m.state === "dying" || m.state === "dead") return;
    m.state = "dying";
    m.hpBar.clear();
    m.hpText?.setVisible(false);
    this.playEnemyAnim(m, "zombie-dying", true);
    this.time.delayedCall(920, () => {
      if (m.state !== "dying") return;
      this.playEnemyAnim(m, "zombie-death", true);
    });
    this.time.delayedCall(1500, () => {
      if (m.state !== "dying") return;
      m.state = "dead";
      this.tweens.add({
        targets: [m.sprite, m.shadow],
        alpha: 0,
        duration: 420,
        ease: "Sine.easeOut",
        onComplete: () => {
          m.sprite.destroy();
          m.shadow.destroy();
          m.hpBar.destroy();
          m.hpText?.destroy();
          this.bossMinions = this.bossMinions.filter((e) => e !== m);
        },
      });
    });
  }

  // Pemain menebas dengan F: bisa kapan saja selama pedang sudah dipegang,
  // walau tidak ada zombie di depannya. Hasilnya true = tombol F dipakai
  // untuk menebas.
  private trySwing(): boolean {
    if (!this.place.emptyBg || !this.swordHeld) return false;
    if (this.dying) return true;
    if (this.time.now < this.nextSwingAt) return true;
    this.nextSwingAt = this.time.now + SWING_COOLDOWN_MS;
    this.swingStartAt = this.time.now;
    this.swingHitDone = false;
    if (this.swordSheetActive() && this.anims.exists("sword-attack")) {
      // Animasi serang dari lembar gambar (pedang diayun di gambar).
      this.player.stop();
      this.player.setFlipX(this.facingLeft);
      this.player.play("sword-attack", true);
    } else {
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.drawSlashArc();
    }
    return true;
  }

  // Busur cahaya tipis di depan pemain saat menebas.
  private drawSlashArc(): void {
    const s = this.place.playerScale ?? 1;
    const dir = this.facingLeft ? -1 : 1;
    const cx = this.player.x;
    const cy = this.groundY - 32 * s;
    const g = this.add.graphics().setDepth(6.55);
    g.lineStyle(5, 0xcfeeff, 0.95);
    g.beginPath();
    if (dir > 0) g.arc(cx, cy, 42, -1.5, 0.4, false);
    else g.arc(cx, cy, 42, Math.PI + 1.5, Math.PI - 0.4, true);
    g.strokePath();
    this.tweens.add({
      targets: g,
      alpha: 0,
      duration: 240,
      ease: "Sine.easeOut",
      onComplete: () => g.destroy(),
    });
  }

  // Cek ayunan pedang: kalau zombie ada dalam jangkauan, kena damage.
  private updateSwing(): void {
    if (this.swingStartAt < 0) return;
    const p = (this.time.now - this.swingStartAt) / SWING_MS;
    if (p >= 1) {
      this.swingStartAt = -1;
      return;
    }
    if (this.swingHitDone) return;
    if (p < 0.45) return;
    this.swingHitDone = true;
    const dir = this.facingLeft ? -1 : 1;
    const inRange = (e: Enemy | undefined, reach: number) => {
      if (!e || e.state !== "approach") return false;
      const dx = (e.sprite.x - this.player.x) * dir;
      return dx >= -24 && dx <= reach;
    };
    if (inRange(this.zombie, 86)) {
      this.hitZombie();
      return;
    }
    const minion = this.bossMinions.find((m) => inRange(m, 86));
    if (minion) {
      this.hitMinion(minion);
      return;
    }
    const squadBoss = this.bossSquad.find((m) => inRange(m, 108));
    if (squadBoss) {
      this.hitSquadBoss(squadBoss);
      return;
    }
    if (inRange(this.boss, 108)) {
      this.hitBoss();
    }
  }

  // Pedang kena zombie: kurangi HP, zombie kena animasi TAKING DAMAGE dan
  // terdorong sedikit. Tiga tebasan mengalahkannya.
  private hitZombie(): void {
    const z = this.zombie;
    if (!z || z.state !== "approach") return;
    // Zombie pertama tetap pasif (tidak pernah menyerang pemain), walau
    // sudah kena tebasan.
    z.hp -= SWORD_DAMAGE;
    this.drawZombieHpBar(z);
    // Kilau putih kecil di badan zombie.
    const spark = this.add
      .image(z.sprite.x, z.sprite.y - 26 * ZOMBIE_SCALE, "outdoor-dust")
      .setTint(0xffffff)
      .setScale(6)
      .setDepth(6.8);
    this.tweens.add({
      targets: spark,
      alpha: 0,
      scale: 9,
      duration: 220,
      onComplete: () => spark.destroy(),
    });
    if (z.hp <= 0) {
      this.drawZombieHpBar(z);
      this.defeatZombie();
      return;
    }
    z.state = "hurt";
    z.hurtUntil = this.time.now + 400;
    this.playZombieAnim("zombie-damage", true);
    const side = z.sprite.x >= this.player.x ? 1 : -1;
    const pushed = z.sprite.x + side * 18;
    const nx =
      side > 0
        ? Phaser.Math.Clamp(pushed, this.player.x + ZOMBIE_STOP_GAP, this.worldW + 20)
        : Phaser.Math.Clamp(pushed, 0, this.player.x - ZOMBIE_STOP_GAP);
    this.tweens.add({
      targets: z.sprite,
      x: nx,
      duration: 160,
      ease: "Sine.easeOut",
      onUpdate: () => {
        z.shadow.x = z.sprite.x;
      },
    });
    z.shadow.x = nx;
  }

  // Zombie kalah: animasi DYING lalu DEATH, memudar, lalu dialog masuk.
  private defeatZombie(): void {
    const z = this.zombie;
    if (!z) return;
    z.state = "dying";
    z.hpBar.clear();
    this.playZombieAnim("zombie-dying", true);
    this.time.delayedCall(920, () => {
      if (!z.sprite.active || z.state !== "dying") return;
      this.playZombieAnim("zombie-death", true);
    });
    this.time.delayedCall(500, () => {
      if (this.zombie !== z || z.state !== "dying") return;
      z.state = "dead";
      this.tweens.add({
        targets: [z.sprite, z.shadow],
        alpha: 0,
        duration: 420,
        ease: "Sine.easeOut",
        onComplete: () => {
          z.sprite.destroy();
          z.shadow.destroy();
          if (this.zombie === z) this.zombie = undefined;
        },
      });
      // Dialog zombie pertama muncul 0,5 detik setelah zombi kalah
      // (fade bangkainya jalan bersamaan dengan dialog).
      this.time.delayedCall(0, () => {
        if (!this.scene.isActive()) return;
        if (!z.passive) {
          // Zombie kedua dan seterusnya kalah: tanpa dialog, bar HP tetap
          // tampil, lalu zombie berikutnya muncul kalau masih ada.
          if (!hasZombie2Defeated()) markZombie2Defeated();
          else markExtraZombieDefeated();
          this.showHpHud();
          this.time.delayedCall(600, () => this.spawnNextZombie());
          return;
        }
        markZombieDefeated();
        // Dialog masuk sendiri setelah zombie kalah.
        this.openChat("zombie1");
        const afterZombieChat = () => {
          this.showHpHud();
          this.showObjectiveHud(true, t("kalahkan zombi", "defeat the zombie"));
          // Setelah dialog selesai, zombie berikutnya muncul di depan pemain.
          this.spawnNextZombie();
        };
        if (this.dialogOpen) {
          this.chatEndAction = afterZombieChat;
        } else {
          afterZombieChat();
        }
      });
    });
  }

  // Zombie menyerang pemain: HP berkurang, pemain berkedip merah sebentar.
  private damagePlayer(amount: number): void {
    if (
      this.dying ||
      this.isPlayerHidden() ||
      this.dialogOpen ||
      this.f4CutsceneActive
    ) {
      return;
    }
    this.playerHp = Math.max(0, this.playerHp - amount);
    this.player.setTint(0xff8080);
    this.time.delayedCall(150, () => {
      if (this.player.active && !this.dying) this.player.clearTint();
    });
    // Darah 10% saat melawan 3 bos zombie: F4 baru langsung datang menolong.
    const squadAlive = this.bossSquad.some(
      (m) => m.state === "approach" || m.state === "hurt"
    );
    if (!this.f4RescueTriggered && squadAlive && this.playerHp <= 10) {
      this.playerHp = 10;
      this.startF4Rescue();
      return;
    }
    if (this.playerHp <= 0) this.startPlayerDeath();
  }

  // HP habis: putar animasi mati (baris Death di lembar berpedang), lalu
  // pemain mengulang ke titik mulai bertarung dengan HP penuh.
  private startPlayerDeath(): void {
    if (this.dying) return;
    this.dying = true;
    this.swingStartAt = -1;
    this.nextSwingAt = this.time.now + 2500;
    this.player.stop();
    this.player.clearTint();
    if (this.anims.exists("sword-death")) {
      this.player.setFlipX(this.facingLeft);
      this.player.play("sword-death", true);
    }
    // Zombie, bos, dan zombi kecil berhenti dulu selama pemain jatuh.
    if (this.zombie) this.zombie.attackUntil = this.time.now + 5000;
    if (this.boss) this.boss.attackUntil = this.time.now + 5000;
    for (const m of this.bossMinions) m.attackUntil = this.time.now + 5000;
    for (const m of this.bossSquad) m.attackUntil = this.time.now + 5000;
    this.time.delayedCall(1500, () => {
      if (!this.scene.isActive()) return;
      this.cameras.main.fadeOut(260, 0, 0, 0);
      this.cameras.main.once(
        Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
        () => {
          this.resetFight();
          this.cameras.main.fadeIn(260, 0, 0, 0);
        }
      );
    });
  }

  // Ulang pertarungan: pemain balik ke titik mulai bertarung, HP penuh,
  // zombie muncul lagi dari kanan dan diam dulu (aman, tidak langsung
  // menyerang).
  private resetFight(): void {
    const startX =
      this.bossFightStartX ?? this.fightStartX ?? this.place.startX;
    this.player.x = Phaser.Math.Clamp(
      startX,
      PLAYER_FRAME_W / 2 + 6,
      this.worldW - PLAYER_FRAME_W / 2 - 6
    );
    this.shadow.x = this.player.x;
    this.shadow.y = this.groundY;
    this.playerHp = 100;
    this.hpBarShown = 100;
    this.drawHpBar();
    this.dying = false;
    this.facingLeft = false;
    this.swingStartAt = -1;
    if (this.isPlayerHidden()) this.exitLocker();
    this.removeZombie();
    this.removeBossMinions();
    this.clearBossSquad();
    this.bossWaveTriggered = false;
    this.bossIntroPanning = false;
    this.resetBoss();
    // Kalau pemain mati saat melawan 3 bos (bos pertama sudah habis),
    // bos pertama muncul lagi dari awal.
    if (!this.boss && !hasBossDefeated()) this.spawnBoss();
    if (this.swordSheetActive()) {
      this.enableSwordMode();
    } else {
      this.playerSheet = PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
      this.player.setScale(this.place.playerScale ?? 1);
      this.player.setFlipX(false);
    }
    if (hasSwordHeld()) {
      if (hasZombieDefeated()) {
        // Zombie pertama sudah kalah: zombie lanjutan muncul lagi, aman 2 detik dulu.
        this.scheduleNextZombie(800, 2000);
      } else {
        this.time.delayedCall(800, () => {
          if (this.scene.isActive() && !this.zombie && !hasZombieDefeated()) {
            // 2 detik aman dulu sebelum zombie mulai bergerak.
            this.spawnZombie(2000);
          }
        });
      }
    }
  }

  // --- Bar HP (kiri bawah) ---------------------------------------------
  // Lingkaran potret karakter di paling kiri, nama di atas, dan bar merah
  // miring di kanannya. Tampil setelah dialog zombie selesai, lalu tetap
  // ada.
  private showHpHud(): void {
    if (this.hpDisplay || !this.place.emptyBg) return;
    drawHudPortrait(this, "hud-portrait");
    const items: Phaser.GameObjects.GameObject[] = [];
    items.push(this.add.image(0, 0, "hud-portrait").setOrigin(0, 1));
    items.push(
      crisp(
        this.add
          .text(64, -46, "FTRMAN", {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontStyle: "bold",
            fontSize: "12px",
            color: "#ffffff",
            stroke: "#0b1220",
            strokeThickness: 3,
          })
          .setOrigin(0, 1)
      )
    );
    this.hpBar = this.add.graphics();
    items.push(this.hpBar);
    this.hpDisplay = this.add.container(0, 0, items).setDepth(31);
    this.hpBarShown = this.playerHp;
    this.drawHpBar();
    this.updateHudLayout();
  }

  private drawHpBar(): void {
    const g = this.hpBar;
    if (!g) return;
    g.clear();
    const x = 66;
    const w = 172;
    const top = -44;
    const bot = -26;
    const slant = 9;
    // Garis putih tipis di luar supaya bar tetap jelas di latar gelap.
    g.fillStyle(0xffffff, 0.92);
    const v = (px: number, py: number) => new Phaser.Math.Vector2(px, py);
    g.fillPoints(
      [v(x - 2, top - 2), v(x + w + slant + 2, top - 2), v(x + w + 2, bot + 2), v(x - 2, bot + 2)],
      true
    );
    // Bingkai hitam.
    g.fillStyle(0x0b0b0b, 1);
    g.fillPoints(
      [v(x, top), v(x + w + slant, top), v(x + w, bot), v(x, bot)],
      true
    );
    // Isi merah sesuai HP (0-100).
    const p = Phaser.Math.Clamp(this.hpBarShown / 100, 0, 1);
    const inner = w * p;
    if (inner > 4) {
      g.fillStyle(0xe02020, 1);
      g.fillPoints(
        [
          v(x + 2, top + 2),
          v(x + 2 + inner + slant * p, top + 2),
          v(x + 2 + inner, bot - 2),
          v(x + 2, bot - 2),
        ],
        true
      );
    }
  }

  // Bar HP menempel di kiri bawah layar (ikut kamera tiap frame).
  private updateHudLayout(): void {
    const hud = this.hpDisplay;
    if (!hud) return;
    if (Math.abs(this.hpBarShown - this.playerHp) > 0.2) {
      this.hpBarShown += (this.playerHp - this.hpBarShown) * 0.18;
      if (Math.abs(this.hpBarShown - this.playerHp) < 0.6) {
        this.hpBarShown = this.playerHp;
      }
      this.drawHpBar();
    }
    const cam = this.cameras.main;
    cam.preRender();
    const view = cam.worldView;
    hud.setPosition(view.x + 8, view.bottom - 6);
    // Bar HP diperkecil supaya tidak terlalu besar di layar.
    hud.setScale((1 / ZOOM) * 0.68);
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
    this.hpDisplay?.setVisible(false);
    this.pendingNewsTalk = start === "news0";
    this.lockerPrompt?.setVisible(false);
    this.player.stop();
    if (this.textures.exists(this.playerSheet)) {
      this.player.setTexture(this.playerSheet, 0);
    }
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
    // Pilihan "mau jalan jalan" / "mau melihat website kamu" sudah diambil
    // -> berita TV kamar menyala.
    if (id === "walk0" || id === "walk0b" || id === "web2") markWalkTalked();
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
    // memakai foto FTRMAN-action.png (sama seperti dialog Jepri). Foto F4
    // baru muncul setelah F4 memperkenalkan dirinya; sebelum itu (suara
    // "misterius") tidak ada potret sama sekali.
    const isFathir = node.speaker === "fathir";
    const hasPortrait = node.speaker !== "misterius";
    const portraitKey = isFathir
      ? "fathir-portrait"
      : node.speaker === "f4"
        ? "f4-portrait"
        : "ftrman-action";
    const speakerName = isFathir
      ? this.place.npc?.name ?? "Fathir"
      : node.speaker === "f4"
        ? "F4"
        : node.speaker === "misterius"
          ? t("???", "???")
          : "FTRMAN";
    let portraitW = 0;
    if (hasPortrait) {
      const portraitSrc = this.textures
        .get(portraitKey)
        .getSourceImage() as HTMLImageElement;
      portraitW = Math.round(portraitH * (portraitSrc.width / portraitSrc.height));
      const portrait = this.add
        .image(boxX + 8, boxY + 2, portraitKey)
        .setOrigin(0, 1);
      portrait.setDisplaySize(portraitW, portraitH);
      portrait.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      items.push(portrait);
    }
    const nameX = hasPortrait ? boxX + 8 + portraitW + 6 : boxX + 12;

    // Nama kecil persis di samping gambar, di tepi atas kotak.
    items.push(
      smooth(
        this.add
          .text(
            nameX,
            boxY - 2,
            speakerName,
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
    const dialogLine = t(node.text, node.textEn);
    // Teks pendek diketik lebih cepat supaya dialog singkat tidak terasa lama.
    const typeSpeed =
      dialogLine.length <= 32 ? 7 : dialogLine.length <= 64 ? 12 : 18;
    this.dialogTyper = typeText(this, body, dialogLine, {
      speed: typeSpeed,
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

    // Tombol kecil "skip" di bawah kiri kotak dialog. Ditekan = muncul
    // peringatan dulu, bukan langsung meloncati adegan.
    const skipLabel = crisp(
      this.add
        .text(boxX + 6, boxY + boxH + 16, t("skip", "skip"), {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontStyle: "bold",
          fontSize: "13px",
          color: "#9fb3c8",
          stroke: "#0b1220",
          strokeThickness: 3,
        })
        .setOrigin(0, 1)
    );
    const skipHit = this.add
      .rectangle(boxX + 2, boxY + boxH + 12, 44, 18, 0xffffff, 0)
      .setOrigin(0, 0.5)
      .setInteractive({ useHandCursor: true });
    skipHit.on("pointerdown", () => this.openSkipConfirm());
    items.push(skipHit);
    items.push(skipLabel);

    this.dialog = this.add.container(0, 0, items).setDepth(20);
    this.dialogOpenedAt = this.time.now;
    this.refreshChatChoices();
  }

  // Peringatan "skip?": panel kecil di tengah layar dengan teks kecil di
  // bawahnya. Pemain memilih "ya, skip" (dialog diloncati ke akhirnya)
  // atau "batal" (kembali ke dialog).
  private openSkipConfirm(): void {
    if (this.skipConfirm || !this.dialogOpen) return;
    const view = this.cameras.main.worldView;
    const w = Math.min(view.width - 60, 360);
    const h = 170;
    const items: Phaser.GameObjects.GameObject[] = [];

    // Gelapkan layar; klik di sini tidak melakukan apa-apa.
    const dim = this.add
      .rectangle(0, 0, view.width + 40, view.height + 40, 0x000000, 0.55)
      .setOrigin(0.5, 0.5)
      .setInteractive();
    items.push(dim);

    const panel = this.add.graphics();
    panel.fillStyle(0x0b1220, 0.96);
    panel.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
    panel.lineStyle(2, 0xffd08a, 0.95);
    panel.strokeRoundedRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, 10);
    items.push(panel);

    items.push(
      smooth(
        this.add
          .text(0, -h / 2 + 26, "skip?", {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontStyle: "bold",
            fontSize: "24px",
            color: "#ffd08a",
          })
          .setOrigin(0.5, 0.5)
      )
    );

    // Teks kecil: kenapa adegan ini sebaiknya tidak diloncati.
    items.push(
      crisp(
        this.add
          .text(
            -w / 2 + 14,
            -h / 2 + 44,
            t(
              "apakah anda yakin ingin skip? karena adegan ini tidak bisa diulang secara langsung",
              "are you sure you want to skip? this scene cannot be replayed directly"
            ),
            {
              fontFamily: "Arial, Helvetica, sans-serif",
              fontSize: "12px",
              color: "#c9d4e2",
              wordWrap: { width: w - 28 },
              lineSpacing: 3,
            }
          )
          .setOrigin(0, 0)
      )
    );

    const options = [
      t("ya, skip", "yes, skip"),
      t("batal", "cancel"),
    ];
    const rowH = 26;
    // Dua baris pilihan di bawah teks kecil, di atas petunjuk tombol.
    const firstY = h / 2 - 55;
    this.skipConfirmRows = options.map((label, i) => {
      const row = crisp(
        this.add
          .text(-w / 2 + 40, firstY + i * rowH, label, {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontStyle: "bold",
            fontSize: "16px",
            color: "#ffffff",
          })
          .setOrigin(0, 0.5)
      );
      const hit = this.add
        .rectangle(-w / 2 + 20, firstY + i * rowH, w - 40, rowH, 0xffffff, 0)
        .setOrigin(0, 0.5)
        .setInteractive({ useHandCursor: true });
      hit.on("pointerdown", () => {
        this.skipConfirmIndex = i;
        this.confirmSkipChoice();
      });
      items.push(hit);
      items.push(row);
      return row;
    });

    this.skipConfirmCursor = crisp(
      this.add
        .text(-w / 2 + 22, firstY, "\u25b6", {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: "11px",
          color: "#ffd08a",
        })
        .setOrigin(0, 0.5)
    );
    items.push(this.skipConfirmCursor);
    items.push(
      crisp(
        this.add
          .text(w / 2 - 12, h / 2 - 6, t("[W/S] pilih", "[W/S] choose"), {
            fontFamily: "Arial, Helvetica, sans-serif",
            fontSize: "10px",
            color: "#9fb3c8",
          })
          .setOrigin(1, 1)
      )
    );

    this.skipConfirmIndex = 1;
    this.skipConfirm = this.add
      .container(view.centerX, view.centerY, items)
      .setDepth(40);
    this.refreshSkipConfirm();
  }

  private refreshSkipConfirm(): void {
    this.skipConfirmRows.forEach((row, i) => {
      row.setColor(i === this.skipConfirmIndex ? "#ffffff" : "#b8c2cf");
    });
    // Panah kecil mengikuti baris yang dipilih.
    const row = this.skipConfirmRows[this.skipConfirmIndex];
    if (this.skipConfirmCursor && row) this.skipConfirmCursor.y = row.y;
  }

  private closeSkipConfirm(): void {
    this.skipConfirm?.destroy();
    this.skipConfirm = undefined;
    this.skipConfirmRows = [];
    this.skipConfirmCursor = undefined;
    this.skipConfirmIndex = 0;
  }

  private confirmSkipChoice(): void {
    const wantSkip = this.skipConfirmIndex === 0;
    this.closeSkipConfirm();
    if (!wantSkip) return;
    // Loncat ke akhir dialog: aksi lanjutan cerita (kalau ada) tetap jalan.
    this.closeChat();
  }

  private updateSkipConfirm(): void {
    const up =
      Phaser.Input.Keyboard.JustDown(this.keyUp) ||
      Phaser.Input.Keyboard.JustDown(this.keyW);
    const down =
      Phaser.Input.Keyboard.JustDown(this.keyDown) ||
      Phaser.Input.Keyboard.JustDown(this.keyS);
    if (up || down) {
      this.skipConfirmIndex = this.skipConfirmIndex === 0 ? 1 : 0;
      this.refreshSkipConfirm();
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      touchInput.interactPressed
    ) {
      touchInput.interactPressed = false;
      this.confirmSkipChoice();
    }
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
        Phaser.Input.Keyboard.JustDown(this.cursors.space) ||
        touchInput.interactPressed
      ) {
        touchInput.interactPressed = false;
        this.confirmChatChoice();
      }
      return;
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      Phaser.Input.Keyboard.JustDown(this.cursors.space) ||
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
    this.hpDisplay?.setVisible(true);
    // Peringatan skip ikut ditutup bersama dialognya.
    this.closeSkipConfirm();
    // Lanjutan cerita F4 (mis. memunculkan pedang). Diambil dulu supaya
    // tidak ikut terpanggil dua kali.
    const endAction = this.chatEndAction;
    this.chatEndAction = undefined;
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
    endAction?.();
  }

  // Munculkan kertas save melayang di depan muka bis. Syarat: tempat ini
  // punya bis (scene House), mode player, ajakan Fathir sudah diterima,
  // dan kertas belum dipakai buat menyimpan di sesi ini.
  // Kertas ditaruh di depth 7, di depan pemain (depth 6): pemain selalu
  // lewat di depan kertas, tidak pernah di belakangnya.
  private maybeSpawnPaper(): void {
    // Simpanan pertama ("malam meteor") sekarang otomatis dibuat di intro,
    // jadi kertas simpan pertama di depan bis tidak muncul lagi.
    if (hasStoryStarted()) return;
    if (this.paper || !this.place.bus || this.place.bus.locked) return;
    if (!isPlayerMode()) return;
    if (!hasFathirTripAccepted() || hasPaperUsed()) return;
    this.paperX = PAPER_X;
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
      .setDepth(7)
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

  // Munculkan kertas save kedua di TempatKosong, tepat di kanan spawn
  // FTRMAN. Dipanggil sekali setelah animasi bangun selesai (titik frame
  // 8 / "di mana ini?"). Syarat: tempat kosong ini, mode player, dan
  // kertas kedua belum dipakai buat menyimpan di sesi ini. Depth 7 sama
  // seperti kertas pertama: pemain selalu lewat di depan kertas.
  private maybeSpawnPaper2(): void {
    if (this.paper2 || !this.place.emptyBg || !hasMeteorFallen()) return;
    if (!isPlayerMode()) return;
    if (hasPaper2Used()) return;
    drawSavePaper(this, "save-paper2");
    const targetY = this.groundY - PAPER_ABOVE_GROUND;
    const paperImg = this.add.image(0, 0, "save-paper2").setOrigin(0.5, 0.5);
    paperImg.setInteractive({ useHandCursor: true });
    paperImg.on("pointerdown", () => this.openSavePaper2());
    const label = smooth(
      this.add.text(0, 0, t("ambil kertas", "take paper"), textStyle(15, 3)).setOrigin(0.5, 0.5)
    );
    const keyHint = smooth(
      this.add.text(0, 16, "[F]", textStyle(12, 3)).setOrigin(0.5, 0.5).setColor("#ffd08a")
    );
    this.paper2Prompt = this.add
      .container(PAPER2_X, targetY - 52, [label, keyHint])
      .setDepth(11)
      .setVisible(false);
    // Muncul dari tanah di kanan spawn, lalu melayang pelan.
    this.paper2 = this.add
      .container(PAPER2_X, targetY + 40, [paperImg])
      .setDepth(7)
      .setAlpha(0);
    this.tweens.add({
      targets: this.paper2,
      y: targetY,
      alpha: 1,
      angle: 6,
      duration: 700,
      ease: "Sine.easeOut",
      onComplete: () => {
        if (!this.paper2) return;
        this.tweens.add({
          targets: this.paper2,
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

  // Interact kertas pertama: React membuka popup kertas (mode save game).
  private openSavePaper(): void {
    this.paperPrompt?.setVisible(false);
    this.game.events.emit("ftrman:open-save-paper", {
      scene: this.place.key,
      spawnX: Math.round(this.paperX),
      paper: 1,
    });
  }

  // Interact kertas kedua (TempatKosong, "di mana ini?"): React membuka
  // popup kertas yang sama, tapi sinkron ke simpanan kedua.
  private openSavePaper2(): void {
    this.paper2Prompt?.setVisible(false);
    this.game.events.emit("ftrman:open-save-paper", {
      scene: this.place.key,
      spawnX: PAPER2_X,
      paper: 2,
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

    // Panel tujuan dan bar HP selalu menempel di layar, dan pedang yang
    // sudah dipegang selalu ikut tangan FTRMAN.
    this.updateObjectiveLayout();
    this.updateHudLayout();
    this.updateF4ButtonLayout();
    this.updateEndNoticeLayout();
    this.updateSwordPose();

    // --- Pemain sedang jatuh (HP habis): tunggu animasi mati selesai ---
    if (this.dying) {
      this.attackQueued = false;
      return;
    }

    // --- Animasi bangun masih diputar: pemain belum bisa jalan ---
    if (this.wakeUpPlaying) {
      this.attackQueued = false;
      return;
    }

    // --- Menunggu dialog F4 muncul (setelah simpanan kedua): diam dulu ---
    if (this.f4IntroPending) {
      this.attackQueued = false;
      return;
    }

    // --- Layar judul chapter masih tampil: pemain belum bisa jalan ---
    if (this.chapterOpen) {
      this.attackQueued = false;
      this.updateChapter();
      return;
    }

    // --- Peringatan "skip?" terbuka: pilih dulu, dialog belum lanjut ---
    if (this.skipConfirm) {
      this.attackQueued = false;
      this.updateSkipConfirm();
      return;
    }

    // --- Kamera sedang geser ke bos sebelum dialog bos ---
    if (this.bossIntroPanning) {
      this.attackQueued = false;
      return;
    }

    // --- Dialog terbuka: pemain berhenti, input untuk dialog saja ---
    if (this.dialogOpen) {
      this.attackQueued = false;
      this.updateChat();
      return;
    }

    // --- Adegan F4 (dialog, terbang, mendarat, atau panggilan E): semua diam ---
    if (this.f4CutsceneActive) {
      this.attackQueued = false;
      return;
    }

    // --- Tombol [E] memanggil F4 setelah tombolnya terbuka ---
    if (
      this.f4SummonUnlocked &&
      (this.f4SummonQueued ||
        (this.keyE && Phaser.Input.Keyboard.JustDown(this.keyE)))
    ) {
      this.f4SummonQueued = false;
      this.triggerF4Summon();
      return;
    }
    this.f4SummonQueued = false;

    // --- Menu bis sedang terbuka: pemain berhenti, input untuk menu saja ---
    if (this.menuOpen) {
      this.attackQueued = false;
      this.updateMenu();
      return;
    }

    // --- Sedang bersembunyi di loker: zombie tidak sadar, F untuk keluar ---
    if (this.isPlayerHidden()) {
      this.attackQueued = false;
      this.updateZombie(delta);
      this.updateBoss(delta);
      this.updateBossSquad(delta);
      this.updateBossMinions(delta);
      this.updateLockerPrompt();
      if (
        Phaser.Input.Keyboard.JustDown(this.keyF) ||
        touchInput.interactPressed
      ) {
        touchInput.interactPressed = false;
        this.exitLocker();
      }
      return;
    }

    // --- Zombie + ayunan pedang ---
    this.updateSwing();
    this.updateZombie(delta);
    this.updateBoss(delta);
    this.updateBossSquad(delta);
    this.updateBossMinions(delta);
    this.updateLockerPrompt();

    // Klik kiri = serang. Hanya jalan kalau pedang dipegang.
    if (this.attackQueued) {
      this.attackQueued = false;
      if (this.trySwing()) return;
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
    updateFootsteps(moving, running);

    if (moving) this.facingLeft = left;
    if (moving) {
      // Posisi tujuan + clamp: kalau sudah mentok di tepi, posisi tidak berubah.
      const nextX = Phaser.Math.Clamp(
        this.player.x + (right ? speed : -speed) * delta,
        this.arenaMinX ?? PLAYER_FRAME_W / 2 + 6,
        this.arenaMaxX ?? this.worldW - PLAYER_FRAME_W / 2 - 6
      );
      const stepped = nextX !== this.player.x;
      this.player.x = nextX;

      // Mentok di tepi = tidak benar-benar jalan, jadi jangan pakai animasi lari.
      if (stepped) {
        if (this.swordSheetActive()) {
          if (this.swingStartAt >= 0 && this.anims.exists("sword-attack")) {
            // Sedang menebas sambil jalan: animasi mengayun pedang tetap
            // diputar, jangan diganti animasi jalan/lari.
            this.playerSheet = SWORD_KEY;
            this.player.setFlipX(this.facingLeft);
            if (!this.player.anims.isPlaying) {
              this.player.play("sword-attack", true);
            }
          } else {
            // Jalan/lari sambil memegang pedang (lembar gambar berpedang).
            const animKey = running ? "sword-run" : "sword-walk";
            // Simpan nama tekstur (bukan nama animasi): openChat memakai
            // playerSheet untuk setTexture, jadi harus tekstur yang ada.
            this.playerSheet = running ? SWORD_RUN_KEY : SWORD_WALK_KEY;
            this.player.setFlipX(this.facingLeft);
            if (
              this.player.anims.currentAnim?.key !== animKey ||
              !this.player.anims.isPlaying
            ) {
              this.player.play(animKey, true);
            }
          }
          this.player.anims.timeScale = 1;
        } else {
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
        }
      } else if (this.swordSheetActive()) {
        // Diam di tepi sambil memegang pedang.
        this.player.anims.timeScale = 1;
        this.lastPuffAt = 0;
        this.player.setFlipX(this.facingLeft);
        if (this.swingStartAt < 0) {
          this.player.stop();
          this.player.setTexture(SWORD_KEY, 0);
        }
        this.playerSheet = SWORD_KEY;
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
      this.player.anims.timeScale = 1;
      this.lastPuffAt = 0;
      if (this.swordSheetActive()) {
        // Berhenti sambil memegang pedang: pose berdiri berpedang. Kalau
        // sedang menebas, biarkan animasi serang selesai dulu.
        this.player.setFlipX(this.facingLeft);
        if (this.swingStartAt < 0) {
          this.player.stop();
          this.player.setTexture(SWORD_KEY, 0);
        }
        this.playerSheet = SWORD_KEY;
      } else {
        this.player.stop();
        // Berhenti selalu kembali ke pose berdiri (walk frame 0), walau barusan lari.
        this.playerSheet = this.facingLeft
          ? PLAYER_KEY_WALK_LEFT
          : PLAYER_KEY_WALK_RIGHT;
        this.player.setTexture(this.playerSheet, 0);
      }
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
      !!this.paper && Math.abs(this.player.x - this.paperX) <= PAPER_NEAR;
    const nearPaper2 =
      !!this.paper2 && Math.abs(this.player.x - PAPER2_X) <= PAPER2_NEAR;
    const nearSword =
      !!this.sword &&
      this.swordReady &&
      Math.abs(this.player.x - this.sword.x) <= 46;
    // Kalau ada bis yang bisa dinaiki, petunjuk kiri diganti petunjuk bis.
    // Bis terkunci (Malang) tidak punya petunjuk, jadi tulisan tepi kiri tetap ada.
    const busOwnsLeftEdge = !!bus && !bus.locked;
    const nearEnd = this.nearCaveEnd();
    this.leftPrompt.setVisible(nearLeft && !busOwnsLeftEdge);
    this.rightPrompt.setVisible(nearRight && !nearEnd);
    if (this.endPrompt) {
      const canContinue = nearEnd && hasBossDefeated();
      this.endPrompt.setVisible(canContinue);
      if (canContinue) this.endPrompt.y = this.groundY - 140 + this.bob();
    }
    if (nearLeft && !busOwnsLeftEdge)
      this.leftPrompt.y = this.groundY - 130 + this.bob();
    if (nearRight) this.rightPrompt.y = this.groundY - 130 + this.bob();
    if (bus) this.busPrompt.setVisible(nearBus && !nearDoor && !nearPaper);
    this.paperPrompt?.setVisible(nearPaper && !nearDoor);
    this.paper2Prompt?.setVisible(nearPaper2 && !nearDoor);
    this.swordPrompt?.setVisible(nearSword);
    if (nearSword && this.swordPrompt && this.sword) {
      this.swordPrompt.y = this.sword.y - 74 + this.bob();
    }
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
      if (nearPaper2) {
        this.openSavePaper2();
        return;
      }
      // Dekat loker: F = masuk loker (lebih dulu dari tebas pedang).
      const hiddenIndex = this.place.emptyBg ? this.nearestLockerIndex() : -1;
      if (hiddenIndex >= 0) {
        this.enterLocker(hiddenIndex);
        return;
      }
      // Ujung gua: "lanjutkan?" hanya bisa dipakai setelah bos kalah.
      if (nearEnd && hasBossDefeated()) {
        this.goToLab();
        return;
      }
      // Pedang dipegang: F = tebas pedang (kapan saja).
      if (this.trySwing()) return;
      if (nearSword) {
        this.pickUpSword();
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
      ...(hasFathirTripAccepted() && !hasLabCutsceneDone()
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
