// Scene kota: jalan trotoar panjang di depan gedung-gedung sesudah naik
// bis dari halte depan rumah (scene "House").
//
// Pemain turun dari bis yang menghadap ke kiri di tepi kanan kota
// (bis sebagian keluar tepi kanan, mirip halte di depan rumah),
// lalu bebas jalan menyusuri trotoar ke kiri. Di sepanjang jalan ada NPC:
// yang diam berdiri, yang jalan santai, yang terburu-buru, yang jogging,
// dan yang jalan bareng temannya. NPC yang jalan terus sampai ujung peta
// lalu keluar peta (tidak balik arah di tempat), lalu muncul lagi dari
// sisi sebaliknya setelah jeda supaya kota tetap ramai.
//
// Balik ke rumah: dekati bis + tekan F -> pertanyaan
// "mau kembali ke rumah?" dengan pilihan "ya" / "tidak".

import Phaser from "phaser";
import { touchInput } from "./touchInput";
import { updateFootsteps } from "./footsteps";
import { playSceneMusic } from "./music";
import { t } from "../lang";

// Kamera jauh seperti scene luar lain: karakter kecil, latar luas.
const ZOOM = 0.8;

// Jalan kota panjang: 3600 px dunia (dibanding 720 di House/Sawah).
const WORLD_W = 3600;
const WORLD_H = 405;
// Garis trotoar tempat kaki berpijak.
const GROUND_Y = 318;
// Kaki karakter diturunkan sedikit di bawah garis trotoar dan bayangan
// diletakkan tepat di kaki, supaya karakter terlihat menempel ke tanah
// (tidak melayang di atas bayangannya).
const FEET_Y = GROUND_Y + 6;
const SHADOW_Y = GROUND_Y + 4;

// Dua jalur NPC. Jalur depan di trotoar, jalur belakang lebih ke atas
// mendekati gedung. Di jalur belakang hanya ada NPC diam dan NPC jalan
// (tidak ada yang lari), dan digambar di belakang NPC jalur depan.
const NPC_LANE_FRONT_Y = FEET_Y;
const NPC_LANE_BACK_Y = FEET_Y - 14;
const NPC_DEPTH_FRONT = 6;
// Di bawah lampu/pohon/bangku, supaya NPC jalur belakang terlihat lewat
// di belakang dekorasi trotoar (kesannya lebih jauh, dekat gedung).
const NPC_DEPTH_BACK = 2.2;

// Bis di tepi kanan agak keluar tepi, menghadap ke kiri (cerminan
// halte depan rumah: bus.x = -40 di dunia 720).
const BUS_X = WORLD_W + 40;
const BUS_SCALE = 1.0;
// Titik turun + interact bis: tepat di depan bis, di kiri ujung depan
// bis (bis menghadap kiri). Bukan di bawah gambar bis, supaya karakter
// terlihat berdiri di depan bis dan prompt F muncul di sana.
const BUS_INTERACT_X = WORLD_W - 270;
// Y dasar ban bis. Gambar punya ruang kosong di bawah ban, jadi bis
// digeser naik sampai ban menempel di aspal. Bis juga dibuat lebih
// tinggi dari pemain: bagian atas gambar bis melewati kepala pemain,
// jadi bis yang menutupi pemain saat pemain turun, bukan sebaliknya.
const BUS_Y = WORLD_H - 27;
// Bis paling depan dari semua karakter (pemain/NPC depth 6):
// bis selalu menimpa karakter, karakter tidak pernah menimpa bis.
const BUS_DEPTH = 9;
const BUS_INTERACT_RADIUS = 115;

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

// NPC sekolah baru dipakai apa adanya dari npcsekolahjalan.png (diam +
// jalan) dan npcsekolahlari.png (lari). File tidak dipotong: tiap
// sprite diambil dari kotaknya sendiri, lalu disusun ulang di memori
// supaya pusat kepala selalu di tengah frame dan kaki selalu di dasar
// frame (animasi tidak goyang kiri-kanan). Baris atas = laki-laki,
// baris bawah = perempuan. Gambar 0 di baris jalan adalah pose diam
// (dipakai untuk NPC yang berdiri), dan gambar 5 pose diam yang sama
// jadi tidak diputar. Di baris lari, gambar 0 dan 11 juga pose diam,
// jadi keduanya dilewati saat animasi berputar. Skala tiap baris
// disamakan supaya tinggi NPC di layar ±80 px, sama dengan karakter
// pemain (gambar pemain ±79 px dari ujung rambut sampai kaki).
const NPC_CELL_W = 200;
type NpcFrameSlice = { sx: number; sw: number; ax: number };
type NpcPoseSpec = {
  rowY: number;
  rowH: number;
  scale: number;
  frames: NpcFrameSlice[];
};
const NPC_SHEETS: Record<"walk" | "run", Record<"male" | "female", NpcPoseSpec>> = {
  walk: {
    male: {
      rowY: 43,
      rowH: 201,
      scale: 0.398,
      frames: [
        { sx: 79, sw: 98, ax: 47.6 },
        { sx: 243, sw: 97, ax: 47.6 },
        { sx: 407, sw: 94, ax: 45.2 },
        { sx: 574, sw: 95, ax: 46.0 },
        { sx: 737, sw: 97, ax: 47.4 },
        { sx: 902, sw: 96, ax: 46.9 },
      ],
    },
    female: {
      rowY: 306,
      rowH: 198,
      scale: 0.404,
      frames: [
        { sx: 60, sw: 110, ax: 67.1 },
        { sx: 226, sw: 114, ax: 71.7 },
        { sx: 391, sw: 113, ax: 71.5 },
        { sx: 559, sw: 111, ax: 68.9 },
        { sx: 725, sw: 110, ax: 68.0 },
        { sx: 890, sw: 110, ax: 66.7 },
      ],
    },
  },
  run: {
    male: {
      rowY: 176,
      rowH: 229,
      scale: 0.349,
      frames: [
        { sx: 38, sw: 115, ax: 56.8 },
        { sx: 182, sw: 115, ax: 59.7 },
        { sx: 327, sw: 118, ax: 63.3 },
        { sx: 459, sw: 136, ax: 82.0 },
        { sx: 613, sw: 132, ax: 78.0 },
        { sx: 750, sw: 141, ax: 87.3 },
        { sx: 898, sw: 143, ax: 90.1 },
        { sx: 1045, sw: 146, ax: 93.1 },
        { sx: 1194, sw: 140, ax: 87.0 },
        { sx: 1356, sw: 123, ax: 70.3 },
        { sx: 1485, sw: 135, ax: 81.1 },
        { sx: 1644, sw: 113, ax: 60.1 },
      ],
    },
    female: {
      rowY: 508,
      rowH: 226,
      scale: 0.354,
      frames: [
        { sx: 16, sw: 118, ax: 71.9 },
        { sx: 161, sw: 124, ax: 78.4 },
        { sx: 313, sw: 114, ax: 71.0 },
        { sx: 458, sw: 129, ax: 81.5 },
        { sx: 610, sw: 125, ax: 80.2 },
        { sx: 760, sw: 122, ax: 78.0 },
        { sx: 901, sw: 130, ax: 86.1 },
        { sx: 1048, sw: 132, ax: 87.8 },
        { sx: 1198, sw: 125, ax: 80.0 },
        { sx: 1338, sw: 132, ax: 86.7 },
        { sx: 1489, sw: 121, ax: 76.9 },
        { sx: 1634, sw: 113, ax: 70.8 },
      ],
    },
  },
};
const NPC_SHEET_KEYS = { walk: "npc-walk-sheet", run: "npc-run-sheet" };
const NPC_WALK_FRAMES = [0, 1, 2, 3, 4];
const NPC_RUN_FRAMES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function npcSheetKey(gender: "male" | "female", pose: "walk" | "run"): string {
  return `npc-${gender}-${pose}-sheet`;
}

function npcAnimKey(gender: "male" | "female", pose: "walk" | "run"): string {
  return `npc-${gender}-${pose}`;
}

// Susun ulang sprite ke frame kotak yang rata: pusat kepala di tengah
// frame, kaki di dasar frame. Hanya di memori; file PNG tidak diubah.
function buildNpcSheet(
  scene: Phaser.Scene,
  gender: "male" | "female",
  pose: "walk" | "run"
): string {
  const key = npcSheetKey(gender, pose);
  if (scene.textures.exists(key)) return key;
  const spec = NPC_SHEETS[pose][gender];
  const src = scene.textures
    .get(NPC_SHEET_KEYS[pose])
    .getSourceImage() as CanvasImageSource;
  const cellW = NPC_CELL_W;
  const cellH = spec.rowH;
  const canvas = document.createElement("canvas");
  canvas.width = cellW * spec.frames.length;
  canvas.height = cellH;
  const ctx = canvas.getContext("2d")!;
  spec.frames.forEach((frame, i) => {
    const dx = Math.round(cellW / 2 - frame.ax);
    ctx.drawImage(
      src,
      frame.sx,
      spec.rowY,
      frame.sw,
      cellH,
      i * cellW + dx,
      0,
      frame.sw,
      cellH
    );
  });
  const tex = scene.textures.addCanvas(key, canvas);
  if (tex) {
    spec.frames.forEach((_, i) => {
      tex.add(`${i}`, 0, i * cellW, 0, cellW, cellH);
    });
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  return key;
}

// --- NPC tambahan (bikinan sendiri) ---
// Tiap file 1 baris x 8 frame jalan, lebar sel 75 px. Barisnya tidak rapi
// (posisi kepala tiap frame beda), jadi batas isi tiap frame dicari dari
// piksel alpha lalu digambar ulang ke sel 200 px seperti sheet sekolah.
type NpcLook = { textureKey: string; animKey: string; scale: number };
const NPC_EXTRA_SHEETS: Array<{ srcKey: string; path: string }> = [
  { srcKey: "npc-extra-sheet-1", path: "/images/npc.png" },
  { srcKey: "npc-extra-sheet-2", path: "/images/npc2.png" },
  { srcKey: "npc-extra-sheet-3", path: "/images/npc3.png" },
  { srcKey: "npc-extra-sheet-4", path: "/images/npcrandom.png" },
];
const NPC_EXTRA_COLS = 8;
// Tinggi NPC di layar disamakan dengan NPC sekolah (±80 px).
const NPC_DISPLAY_H = 80;
// Scale disimpan global supaya scene yang dibuat ulang tidak menghitung lagi.
const extraLookCache = new Map<string, NpcLook>();

function buildExtraNpcSheet(
  scene: Phaser.Scene,
  srcKey: string,
  index: number
): NpcLook | undefined {
  const cached = extraLookCache.get(srcKey);
  if (cached && scene.textures.exists(cached.textureKey)) return cached;
  if (!scene.textures.exists(srcKey)) return undefined;
  const src = scene.textures.get(srcKey).getSourceImage() as HTMLImageElement;
  const cols = NPC_EXTRA_COLS;
  const srcCellW = src.width / cols;

  // Baca alpha seluruh gambar sekali.
  const read = document.createElement("canvas");
  read.width = src.width;
  read.height = src.height;
  const rctx = read.getContext("2d")!;
  rctx.drawImage(src, 0, 0);
  const pixels = rctx.getImageData(0, 0, read.width, read.height).data;
  const solid = (x: number, y: number) =>
    pixels[(y * read.width + x) * 4 + 3] > 128;

  const cells: Array<{ sx: number; top: number; bot: number; ax: number }> = [];
  let maxH = 0;
  for (let i = 0; i < cols; i++) {
    const x0 = Math.round(i * srcCellW);
    const x1 = Math.round((i + 1) * srcCellW);
    let top = src.height;
    let bot = -1;
    let minX = x1;
    let maxX = x0;
    for (let y = 0; y < src.height; y++) {
      for (let x = x0; x < x1; x++) {
        if (!solid(x, y)) continue;
        if (y < top) top = y;
        if (y > bot) bot = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    if (bot < 0) {
      cells.push({ sx: x0, top: 0, bot: 0, ax: srcCellW / 2 });
      continue;
    }
    // Pusat kepala: rata-rata x pada 30% atas badan.
    const headBot = top + Math.max(1, Math.round((bot - top) * 0.3));
    let sum = 0;
    let count = 0;
    for (let y = top; y <= headBot; y++) {
      for (let x = x0; x < x1; x++) {
        if (!solid(x, y)) continue;
        sum += x;
        count++;
      }
    }
    const ax = count ? sum / count - x0 : (minX + maxX) / 2 - x0;
    cells.push({ sx: x0, top, bot, ax });
    maxH = Math.max(maxH, bot - top + 1);
  }
  if (maxH <= 0) return undefined;

  const cellW = NPC_CELL_W;
  const canvas = document.createElement("canvas");
  canvas.width = cellW * cols;
  canvas.height = maxH;
  const ctx = canvas.getContext("2d")!;
  cells.forEach((cell, i) => {
    const h = cell.bot - cell.top + 1;
    if (h <= 0) return;
    ctx.drawImage(
      src,
      cell.sx,
      cell.top,
      srcCellW,
      h,
      i * cellW + Math.round(cellW / 2 - cell.ax),
      maxH - h,
      srcCellW,
      h
    );
  });

  const textureKey = `npc-extra-${index}`;
  const tex = scene.textures.addCanvas(textureKey, canvas);
  if (tex) {
    cells.forEach((_, i) => {
      tex.add(`${i}`, 0, i * cellW, 0, cellW, maxH);
    });
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  const animKey = `npc-extra-${index}-walk`;
  if (scene.anims.exists(animKey)) scene.anims.remove(animKey);
  scene.anims.create({
    key: animKey,
    frames: cells.map((_, i) => ({ key: textureKey, frame: `${i}` })),
    frameRate: 10,
    repeat: -1,
  });
  const look: NpcLook = {
    textureKey,
    animKey,
    scale: NPC_DISPLAY_H / maxH,
  };
  extraLookCache.set(srcKey, look);
  return look;
}

// Pohon baru: pohon (1).png dan pohon (2).png dipakai utuh (1536x1024,
// pohon di tengah kanvas, dasar pohon di y=767). Origin Y = 767/1024
// menaruh dasar pohon di bibir pot tanpa memotong file. Pangkal pohon
// masuk ke dalam pot kotak yang digambar di kode.
const TREE_KEYS = ["city-tree-a", "city-tree-b"];
const TREE_ORIGIN_Y = 767 / 1024;
const TREE_SCALE = 0.42;
const TREE_POT_KEY = "city-tree-pot";
// Dasar (pangkal) pohon, masuk lebih dalam ke pot.
const TREE_BASE_Y = FEET_Y - 24;
// Dasar pot di trotoar; pot dinaikkan supaya bibirnya menutup pangkal pohon.
const TREE_POT_BOTTOM_Y = FEET_Y - 10;

type NpcKind = "still" | "relaxed" | "hurry" | "jogging" | "friend";

type Npc = {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  kind: NpcKind;
  /** px per ms; 0 untuk yang diam. */
  speed: number;
  /** 1 = ke kanan, -1 = ke kiri. */
  dir: number;
  /** Phase bob untuk yang diam (angka acak saja). */
  phase: number;
  /** Kalau diisi, NPC ini mengikuti pemimpin pasangannya. */
  leader?: Npc;
  /** Jarak di belakang pemimpin (px, selalu positif). */
  offset: number;
  /** Undi waktu muncul lagi setelah keluar peta (ms). */
  respawnAt: number;
  /** Posisi kaki NPC: jalur depan (trotoar) atau jalur belakang (dekat gedung). */
  feetY: number;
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

// Samakan dengan OutdoorScene: resolusi tinggi + filter halus supaya teks
// tetap terbaca walau kamera zoom-out dan game mode pixelArt.
function smooth<T extends Phaser.GameObjects.Text>(text: T): T {
  text.setResolution(6);
  text.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return text;
}

function menuTextStyle(
  size: number,
  strokeThickness = 2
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

// Undi deterministik supaya gedung kota selalu sama tiap scene dibuat.
function makeRandom(seed: number): () => number {
  let s = seed % 2147483648;
  if (s <= 0) s += 2147483647;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

// Latar kota prosedural: langit sore, siluet gedung jauh, gedung-gedung
// dengan jendela dan toko di lantai dasar, trotoar, dan jalan aspal.
function drawCityBg(scene: Phaser.Scene, key: string): number {
  const g = scene.add.graphics();
  g.setVisible(false);
  const rnd = makeRandom(20261212);

  // Langit sore (pita gradien) — suasana sore/menjelang malam:
  // bagian atas biru tua keunguan, makin ke bawah makin oranye.
  const skyBands = [0x2e375f, 0x55497e, 0x9a5f7d, 0xd97e52, 0xf2994a, 0xe87a3d];
  skyBands.forEach((color, i) => {
    g.fillStyle(color, 1);
    g.fillRect(0, i * 34, WORLD_W, 34);
  });

  // Matahari sore rendah di dekat cakrawala + awan kemerahan.
  g.fillStyle(0xff8a4a, 0.35);
  g.fillCircle(430, 178, 58);
  g.fillStyle(0xffa85a, 0.95);
  g.fillCircle(430, 178, 30);
  g.fillStyle(0xffd9a0, 0.9);
  g.fillCircle(430, 178, 20);
  g.fillStyle(0xe8a0a8, 0.45);
  for (let x = 120; x < WORLD_W; x += 340) {
    const y = 30 + rnd() * 60;
    g.fillEllipse(x, y, 130 + rnd() * 90, 20);
    g.fillEllipse(x + 46, y + 8, 100, 16);
  }
  // Burung sore terbang jauh (dua goresan kecil).
  g.lineStyle(2, 0x2e2a3a, 0.8);
  for (let x = 260; x < WORLD_W; x += 520) {
    const y = 52 + rnd() * 40;
    g.beginPath();
    g.moveTo(x - 9, y);
    g.lineTo(x, y - 4);
    g.lineTo(x + 9, y);
    g.strokePath();
  }

  const baseY = 288; // kaki gedung menempel di trotoar

  // Siluet gedung jauh (lebih pucat, lebih pendek).
  for (let x = -20; x < WORLD_W; x += 90 + rnd() * 70) {
    const w = 80 + rnd() * 90;
    const h = 130 + rnd() * 110;
    g.fillStyle(0x565a7d, 0.85);
    g.fillRect(x, baseY - h, w, h);
  }

  // Gedung-gedung dekat dengan jendela dan toko lantai dasar.
  const buildingColors = [0x8a6a58, 0x687d94, 0x9a7560, 0x5f7088, 0x8f7f70, 0x6f7f6f];
  const awningColors = [0xc0392b, 0x2e7d6b, 0x31517d, 0xd9a441, 0x7d4a7d];
  let x = -140;
  let buildingIndex = 0;
  // Indomaret diletakkan 2 gedung sebelum ujung kiri (papan ujung jalan).
  // Jadi 2 gedung prosedural pertama (paling kiri) digambar normal,
  // slot gedung ke-3 diganti Indomaret, lalu gedung berikutnya normal.
  const INDOMARET_GAP = 400;
  let indomaretX = 0;
  while (x < WORLD_W + 40) {
    const w = 150 + rnd() * 170;
    const h = 190 + rnd() * 110;
    if (buildingIndex === 2) {
      // Slot gedung ke-3: simpan posisi tengah slot untuk Indomaret,
      // lalu lewati (ruang kosong) supaya tidak tumpang tindih.
      indomaretX = x + 130;
      x += INDOMARET_GAP;
      buildingIndex++;
      continue;
    }
    // Gedung tepat di kanan Indomaret diperlebar ke kiri
    // supaya menempel langsung pada gambar Indomaret (tanpa gap).
    // Gambar Indomaret asli 415x412, pada skala 0.72 lebarnya \u00b1299 px,
    // tepi kanan isi gambarnya ada di indomaretX + \u00b1139 (fasad) sampai
    // indomaretX + \u00b1144 (bawah), sedangkan gedung ini mulai di
    // x = slotX + 400 dengan indomaretX = slotX + 130, jadi ada sisa
    // gap \u00b161 px. Perlebar 135 px ke kiri: gap tertutup dan gedung
    // sedikit masuk ke belakang Indomaret (Indomaret depth 1 di atas
    // latar depth 0, jadi tidak menimpa isi gambar Indomaret).
    let bx = x;
    let bw = w;
    if (buildingIndex === 3) {
      bx = x - 135;
      bw = w + 135;
    }
    const top = baseY - h;
    const color = buildingColors[buildingIndex % buildingColors.length];
    g.fillStyle(color, 1);
    g.fillRect(bx, top, bw, h);
    // Atap + lis atas.
    g.fillStyle(0x4a3f35, 1);
    g.fillRect(bx - 4, top - 6, bw + 8, 8);
    g.fillStyle(0xffffff, 0.18);
    g.fillRect(bx, top + 2, bw, 4);

    // Jendela lantai atas: sebagian menyala hangat.
    const cols = Math.max(2, Math.floor(bw / 34));
    const rows = Math.max(2, Math.floor((h - 70) / 32));
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const wx = bx + 14 + c * 34;
        const wy = top + 16 + r * 32;
        g.fillStyle(rnd() < 0.6 ? 0xffd98a : 0x1c2738, 1);
        g.fillRect(wx, wy, 20, 22);
        g.fillStyle(0xffffff, 0.25);
        g.fillRect(wx, wy, 20, 3);
      }
    }

    // Lantai dasar: toko dengan etalase + awning, atau pintu saja.
    const gy = baseY - 58;
    if (rnd() < 0.7) {
      const awning = awningColors[buildingIndex % awningColors.length];
      g.fillStyle(awning, 1);
      g.fillRect(bx + 8, gy - 6, bw - 16, 10);
      g.fillStyle(0x1d2c3f, 1);
      g.fillRect(bx + 16, gy + 6, bw - 60, 50);
      g.fillStyle(0x9fc6da, 0.75); // kaca etalase memantulkan langit
      g.fillRect(bx + 20, gy + 10, bw - 76, 18);
      g.fillStyle(0x5a4632, 1);
      g.fillRect(bx + bw - 38, gy + 6, 22, 52); // pintu toko
      g.fillStyle(0xd9b169, 1);
      g.fillRect(bx + bw - 32, gy + 30, 4, 3);
    } else {
      g.fillStyle(0x3c4654, 1);
      g.fillRect(bx + bw / 2 - 14, gy, 28, 58); // pintu gedung
      g.fillStyle(0xd9b169, 1);
      g.fillRect(bx + bw / 2 + 6, gy + 28, 4, 3);
    }

    x += w + 6 + rnd() * 14;
    buildingIndex++;
  }

  // Trotoar: permukaan beton terang dengan garis ubin, lalu trotoar
  // menaik sedikit di atas jalan (curb), lalu aspal dengan marka putus.
  g.fillStyle(0x8f8a96, 1);
  g.fillRect(0, baseY, WORLD_W, 36);
  g.fillStyle(0xa8a4b0, 1);
  g.fillRect(0, baseY, WORLD_W, 5);
  g.fillStyle(0x83898d, 0.8);
  for (let tx = 0; tx < WORLD_W; tx += 36) {
    g.fillRect(tx, baseY + 4, 2, 32);
  }
  g.fillStyle(0x6e7479, 1);
  g.fillRect(0, baseY + 36, WORLD_W, 9); // curb
  g.fillStyle(0x26202e, 1);
  g.fillRect(0, baseY + 45, WORLD_W, WORLD_H - baseY - 45); // aspal
  g.fillStyle(0xf5d76e, 1);
  for (let tx = 20; tx < WORLD_W; tx += 90) {
    g.fillRect(tx, baseY + 82, 44, 5); // marka tengah jalan
  }

  g.generateTexture(key, WORLD_W, WORLD_H);
  g.destroy();
  return indomaretX;
}

// Lampu jalan 28x110: tiang, lengan, kepala lampu menyala.
function drawStreetLamp(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0xfff0b3, 0.25);
  g.fillCircle(20, 10, 12);
  g.fillStyle(0x2f3640, 1);
  g.fillRect(12, 8, 5, 92);
  g.fillRect(12, 6, 16, 4);
  g.fillStyle(0xffd98a, 1);
  g.fillRect(22, 8, 7, 5);
  g.fillStyle(0x1d232c, 1);
  g.fillRect(8, 98, 14, 8);
  g.generateTexture(key, 32, 110);
  g.destroy();
}

// Pot kotak sederhana 76x34 untuk menutup bagian bawah pohon.
function drawTreePot(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Badan kotak.
  g.fillStyle(0x4a2b1d, 1);
  g.fillRect(3, 4, 70, 30);
  g.fillStyle(0x9a5638, 1);
  g.fillRect(5, 6, 66, 26);
  // Sisi kanan lebih gelap.
  g.fillStyle(0x7d4227, 1);
  g.fillRect(57, 6, 14, 26);
  // Bibir kotak di bagian atas.
  g.fillStyle(0x4a2b1d, 1);
  g.fillRect(0, 0, 76, 11);
  g.fillStyle(0xb56b4a, 1);
  g.fillRect(2, 2, 72, 8);
  g.fillStyle(0xcf8763, 1);
  g.fillRect(2, 2, 72, 2);
  g.generateTexture(key, 76, 34);
  g.destroy();
}

// Bangku trotoar 76x26.
function drawBench(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x8a5a35, 1);
  g.fillRect(2, 8, 72, 6);
  g.fillRect(2, 0, 72, 5);
  g.fillStyle(0x5d4037, 1);
  g.fillRect(8, 14, 5, 11);
  g.fillRect(63, 14, 5, 11);
  g.generateTexture(key, 76, 26);
  g.destroy();
}

// Papan halte bis 44x86: tiang + rambu biru.
function drawBusStopSign(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x37404d, 1);
  g.fillRect(20, 30, 4, 54);
  g.fillStyle(0x1f6fb2, 1);
  g.fillRect(2, 2, 40, 32);
  g.lineStyle(2, 0xffffff, 1);
  g.strokeRect(4, 4, 36, 28);
  g.generateTexture(key, 44, 86);
  g.destroy();
}

// Rambu akhir jalan di ujung kiri.
function drawEndSign(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x6d4c41, 1);
  g.fillRect(20, 26, 5, 58);
  g.fillStyle(0xc9c2ad, 1);
  g.fillRect(2, 4, 42, 24);
  g.lineStyle(2, 0x8a3324, 1);
  g.strokeRect(4, 6, 38, 20);
  g.generateTexture(key, 46, 84);
  g.destroy();
}

const MENU_W = 260;
const MENU_ROW_H = 30;
const menuHeight = (count: number) => 70 + count * MENU_ROW_H;

export default class CityScene extends Phaser.Scene {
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
  private playerSheet = PLAYER_KEY_WALK_LEFT;
  private facingLeft = true;
  private lastPuffAt = 0;
  private leaving = false;
  private spawnX?: number;
  private npcs: Npc[] = [];
  // Sheet NPC tambahan (bikinan sendiri) yang sudah disusun ulang.
  private extraLooks: NpcLook[] = [];
  private busPrompt!: Phaser.GameObjects.Container;
  private endPrompt!: Phaser.GameObjects.Container;
  private menu?: Phaser.GameObjects.Container;
  private menuOpen = false;
  private menuIndex = 0;
  private menuRows: Phaser.GameObjects.Text[] = [];
  private menuCursor!: Phaser.GameObjects.Text;
  private menuBackdrop?: Phaser.GameObjects.Rectangle;
  private closeBusMenuHandler?: () => void;

  constructor() {
    super("Kota");
  }

  init(data?: { spawnX?: number }): void {
    this.spawnX = data?.spawnX;
  }

  preload(): void {
    if (!this.textures.exists("bus-sprite")) {
      this.load.image("bus-sprite", "/images/bus1.png?v=2");
    }
    // Indomaret di ujung kiri kota (latar sudah transparan dari file-nya).
    if (!this.textures.exists("indomaret")) {
      this.load.image("indomaret", "/images/indomaret.png");
    }
    // Pohon baru (1) dan (2), dipakai utuh tanpa crop.
    if (!this.textures.exists("city-tree-a")) {
      this.load.image("city-tree-a", "/images/pohon%20(1).png");
    }
    if (!this.textures.exists("city-tree-b")) {
      this.load.image("city-tree-b", "/images/pohon%20(2).png");
    }
    // NPC baru: npcsekolahjalan.png (diam + jalan) dan
    // npcsekolahlari.png (lari), dipakai apa adanya.
    if (!this.textures.exists("npc-walk-sheet")) {
      this.load.image("npc-walk-sheet", "/images/npcsekolahjalan.png");
    }
    if (!this.textures.exists("npc-run-sheet")) {
      this.load.image("npc-run-sheet", "/images/npcsekolahlari.png");
    }
    for (const sheet of NPC_EXTRA_SHEETS) {
      if (!this.textures.exists(sheet.srcKey)) {
        this.load.image(sheet.srcKey, sheet.path);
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
    this.menuOpen = false;
    this.menuIndex = 0;
    this.menuRows = [];
    this.menu = undefined;
    this.npcs = [];

    playSceneMusic("Kota");
    const indomaretX = drawCityBg(this, "city-bg");
    drawStreetLamp(this, "city-lamp");
    drawBench(this, "city-bench");
    drawBusStopSign(this, "city-bus-stop");
    drawEndSign(this, "city-end-sign");

    // Teks halus seperti scene luar lain.
    this.textures.get("city-bg").setFilter(Phaser.Textures.FilterMode.LINEAR);
    if (this.textures.exists("city-tree-a")) {
      this.textures
        .get("city-tree-a")
        .setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    if (this.textures.exists("city-tree-b")) {
      this.textures
        .get("city-tree-b")
        .setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    drawTreePot(this, TREE_POT_KEY);

    // Bayangan orang (sekali saja, global).
    if (!this.textures.exists("city-shadow")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0x000000, 0.3);
      g.fillEllipse(16, 4, 32, 8);
      g.generateTexture("city-shadow", 32, 8);
      g.destroy();
    }
    // Debu lari (sekali saja, global).
    if (!this.textures.exists("city-dust")) {
      const g = this.add.graphics();
      g.setVisible(false);
      g.fillStyle(0xffe0a3, 1);
      g.fillRect(0, 0, 2, 2);
      g.generateTexture("city-dust", 2, 2);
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

    // Susun frame NPC (jalan & lari) di memori, lalu buat animasinya.
    for (const gender of ["male", "female"] as const) {
      for (const pose of ["walk", "run"] as const) {
        buildNpcSheet(this, gender, pose);
      }
      // Animasi selalu dibuat ulang. Kalau tidak, animasi lama dengan nama
      // sama (dari tekstur NPC lama) masih tersimpan di anim manager dan
      // membuat NPC jalan tidak terlihat.
      const walkKey = npcAnimKey(gender, "walk");
      if (this.anims.exists(walkKey)) this.anims.remove(walkKey);
      const walkTex = npcSheetKey(gender, "walk");
      this.anims.create({
        key: walkKey,
        frames: NPC_WALK_FRAMES.map((n) => ({ key: walkTex, frame: `${n}` })),
        frameRate: 9,
        repeat: -1,
      });
      const runKey = npcAnimKey(gender, "run");
      if (this.anims.exists(runKey)) this.anims.remove(runKey);
      const runTex = npcSheetKey(gender, "run");
      this.anims.create({
        key: runKey,
        frames: NPC_RUN_FRAMES.map((n) => ({ key: runTex, frame: `${n}` })),
        frameRate: 14,
        repeat: -1,
      });
    }

    // Susun juga sheet NPC tambahan (bikinan sendiri).
    this.extraLooks = NPC_EXTRA_SHEETS.map((sheet, i) =>
      buildExtraNpcSheet(this, sheet.srcKey, i)
    ).filter((look): look is NpcLook => !!look);

    // --- Latar kota panjang ---
    this.add
      .image(0, 0, "city-bg")
      .setOrigin(0, 0)
      .setDepth(0);
    // Indomaret ditempatkan 2 gedung sebelum ujung kiri (papan ujung).
    if (this.textures.exists("indomaret") && indomaretX > 0) {
      this.textures
        .get("indomaret")
        .setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.add
        .image(indomaretX, 288, "indomaret")
        .setOrigin(0.5, 1)
        .setScale(0.72)
        .setDepth(1);
    }

    // --- Dekorasi trotoar: lampu, pohon, bangku (mundur dari jalur jalan) ---
    for (let x = 480; x < WORLD_W; x += 380) {
      this.add.image(x, GROUND_Y - 6, "city-lamp").setOrigin(0.5, 1).setDepth(2);
    }
    // Pohon (1) dan (2) berselang-seling di sepanjang jalan.
    let treeIndex = 0;
    for (let x = 620; x < WORLD_W - 120; x += 540) {
      const treeKey = TREE_KEYS[treeIndex % TREE_KEYS.length];
      treeIndex++;
      this.add
        .image(x, TREE_POT_BOTTOM_Y - 2, "city-shadow")
        .setOrigin(0.5, 0.5)
        .setScale(2.6, 1.1)
        .setDepth(2.3);
      // Pohon lebih kecil, pangkalnya masuk ke dalam pot kotak.
      this.add
        .image(x, TREE_BASE_Y, treeKey)
        .setOrigin(0.5, TREE_ORIGIN_Y)
        .setScale(TREE_SCALE)
        .setDepth(2.5);
      // Pot digambar di depan pohon supaya ujung batang tertutup tanah.
      this.add
        .image(x, TREE_POT_BOTTOM_Y, TREE_POT_KEY)
        .setOrigin(0.5, 1)
        .setDepth(2.6);
    }
    for (let x = 900; x < WORLD_W - 160; x += 720) {
      this.add.image(x, GROUND_Y + 2, "city-bench").setOrigin(0.5, 1).setDepth(3);
    }
    // Papan halte tepat di belakang tempat turun bis (sisi kanan).
    this.add.image(BUS_INTERACT_X - 170, GROUND_Y - 4, "city-bus-stop").setOrigin(0.5, 1).setDepth(3);
    const busStopText = smooth(
      this.add.text(BUS_INTERACT_X - 170, GROUND_Y - 82, "BUS", textStyle(13, 2)).setOrigin(0.5, 0.5)
    );
    busStopText.setDepth(3.1);
    // Papan ujung jalan di kiri.
    this.add.image(70, GROUND_Y - 4, "city-end-sign").setOrigin(0.5, 1).setDepth(3);

    // --- Bis menghadap ke kiri di tepi kanan, agak keluar tepi, di jalan aspal ---
    // flipX: gambar bis asli menghadap kanan, dibalik supaya menghadap
    // kiri, seolah pemain baru turun dan bis akan jalan ke kiri keluar kota.
    this.add
      .image(BUS_X, BUS_Y, "bus-sprite")
      .setOrigin(0.5, 1)
      .setScale(BUS_SCALE)
      .setFlipX(true)
      .setDepth(BUS_DEPTH);

    // --- NPC ---
    this.buildNpcs();

    // --- Karakter pemain: baru turun dari bis di kanan, menghadap kiri ---
    const startX = this.spawnX ?? BUS_INTERACT_X - 35;
    this.facingLeft = true;
    this.playerSheet = PLAYER_KEY_WALK_LEFT;
    this.shadow = this.add
      .image(startX, SHADOW_Y, "city-shadow")
      .setOrigin(0.5, 0.5)
      .setScale(1.4, 1.1)
      .setDepth(5);
    this.player = this.add
      .sprite(startX, FEET_Y, PLAYER_KEY_WALK_LEFT, 0)
      .setOrigin(0.5, 1)
      .setDepth(6);

    // React (tombol Esc di overlay) menyuruh menu bis ditutup, lalu React
    // membuka pause. Samakan dengan OutdoorScene.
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

    // --- Petunjuk bis pulang + ujung jalan ---
    this.busPrompt = this.buildBusPrompt();
    this.endPrompt = this.add
      .container(110, GROUND_Y - 130, [
        smooth(
          this.add
            .text(0, 0, t("ujung jalan", "end of the road"), textStyle(18, 3))
            .setOrigin(0.5, 0.5)
        ),
      ])
      .setDepth(10)
      .setVisible(false);

    this.buildMenu();

    // --- Kamera jauh, mengikuti karakter menyusuri jalan ---
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.setZoom(ZOOM);
    cam.setRoundPixels(true);
    cam.startFollow(this.player, true, 0.12, 0);
    cam.centerOn(this.player.x, WORLD_H / 2);
    cam.fadeIn(320, 0, 0, 0);
  }

    // Semua NPC kota memakai npcsekolahjalan.png / npcsekolahlari.png:
    // diam memakai gambar diam, jalan memakai baris jalan, terburu-buru/
    // jogging memakai baris lari (semua menghadap kanan, dibalik bila
    // ke kiri).
  private buildNpcs(): void {
    // --- Jalur depan (trotoar) ---
    // Diam berdiri.
    this.makeNpc(470, -1, "still", "male", 0);
    this.makeNpc(2430, -1, "still", "male", 0);
    // Jalan santai (pelan).
    this.makeNpc(820, 1, "relaxed", "male", 0.03);
    this.makeNpc(2050, -1, "relaxed", "female", 0.028);
    this.makeNpc(3300, 1, "relaxed", "male", 0.032);
    // Sedikit yang lari: satu terburu-buru, dua jogging.
    this.makeNpc(1250, 1, "hurry", "female", 0.085);
    this.makeNpc(1750, -1, "jogging", "female", 0.12);
    this.makeNpc(2650, 1, "jogging", "male", 0.13);
    // Jalan dengan temannya (sepasang).
    this.makeNpcPair(1050, 1, "relaxed", 0.035, "male", "female");
    this.makeNpcPair(2250, -1, "relaxed", 0.033, "female", "male");

    // --- Jalur belakang (dekat gedung): hanya diam dan jalan ---
    this.makeNpc(1480, 1, "still", "female", 0, undefined, 0, NPC_LANE_BACK_Y);
    this.makeNpc(3120, 1, "still", "female", 0, undefined, 0, NPC_LANE_BACK_Y);
    this.makeNpc(620, 1, "relaxed", "female", 0.026, undefined, 0, NPC_LANE_BACK_Y);
    this.makeNpc(1900, -1, "relaxed", "male", 0.028, undefined, 0, NPC_LANE_BACK_Y);
    this.makeNpc(2900, 1, "relaxed", "female", 0.027, undefined, 0, NPC_LANE_BACK_Y);
    this.makeNpc(3450, -1, "relaxed", "male", 0.029, undefined, 0, NPC_LANE_BACK_Y);
    this.makeNpcPair(2650, 1, "relaxed", 0.03, "female", "male", NPC_LANE_BACK_Y);

    // --- NPC tambahan (npc.png, npc2.png, npc3.png, npcrandom.png) ---
    // Orang biasa. Jumlahnya sengaja lebih banyak daripada anak sekolah,
    // jadi di jalan terlihat lebih banyak orang dewasa. Semua ikut jalan,
    // tersebar di dua jalur.
    const extra = this.extraLooks;
    const extraSpots: Array<[number, number, number, number]> = [
      // [x, arah, kecepatan, jalur]
      // Jalur depan (trotoar).
      [320, 1, 0.03, NPC_LANE_FRONT_Y],
      [620, -1, 0.032, NPC_LANE_FRONT_Y],
      [900, 1, 0.028, NPC_LANE_FRONT_Y],
      [1150, -1, 0.031, NPC_LANE_FRONT_Y],
      [1400, 1, 0.026, NPC_LANE_FRONT_Y],
      [1850, -1, 0.03, NPC_LANE_FRONT_Y],
      [2150, 1, 0.027, NPC_LANE_FRONT_Y],
      [2550, -1, 0.029, NPC_LANE_FRONT_Y],
      [2800, 1, 0.033, NPC_LANE_FRONT_Y],
      [3150, -1, 0.028, NPC_LANE_FRONT_Y],
      [3400, 1, 0.03, NPC_LANE_FRONT_Y],
      [3540, -1, 0.026, NPC_LANE_FRONT_Y],
      // Jalur belakang (dekat gedung).
      [360, -1, 0.029, NPC_LANE_BACK_Y],
      [700, 1, 0.027, NPC_LANE_BACK_Y],
      [1050, -1, 0.031, NPC_LANE_BACK_Y],
      [1300, 1, 0.025, NPC_LANE_BACK_Y],
      [1700, -1, 0.03, NPC_LANE_BACK_Y],
      [2000, 1, 0.028, NPC_LANE_BACK_Y],
      [2250, -1, 0.026, NPC_LANE_BACK_Y],
      [2500, 1, 0.032, NPC_LANE_BACK_Y],
      [2750, -1, 0.027, NPC_LANE_BACK_Y],
      [3050, 1, 0.029, NPC_LANE_BACK_Y],
      [3300, -1, 0.025, NPC_LANE_BACK_Y],
      [3520, 1, 0.03, NPC_LANE_BACK_Y],
    ];
    extraSpots.forEach(([x, dir, speed, laneY], i) => {
      const look = extra[i % Math.max(1, extra.length)];
      this.makeNpc(x, dir, "relaxed", i % 2 ? "female" : "male", speed, undefined, 0, laneY, look);
    });
  }

  private makeNpc(
    x: number,
    dir: number,
    kind: NpcKind,
    gender: "male" | "female",
    speed: number,
    leader?: Npc,
    offset = 0,
    feetY = NPC_LANE_FRONT_Y,
    look?: NpcLook
  ): Npc {
    const isRun = kind === "hurry" || kind === "jogging";
    const nearBuilding = feetY < NPC_LANE_FRONT_Y - 6;
    const depth = nearBuilding ? NPC_DEPTH_BACK : NPC_DEPTH_FRONT;
    // Diam memakai gambar diam dari baris jalan (gambar 0).
    const pose: "walk" | "run" = isRun ? "run" : "walk";
    const textureKey = look?.textureKey ?? npcSheetKey(gender, pose);
    const sprite = this.add
      .sprite(x, feetY, textureKey, "0")
      .setOrigin(0.5, 1)
      .setDepth(depth)
      .setScale(look?.scale ?? NPC_SHEETS[pose][gender].scale);
    if (dir < 0) sprite.setFlipX(true);
    const shadow = this.add
      .image(x, feetY - 2, "city-shadow")
      .setOrigin(0.5, 0.5)
      .setDepth(depth - 1)
      .setScale(2.6, 1.2);

    // Diam: gambar diam tanpa animasi. Jalan/lari: animasi berputar.
    if (kind !== "still") {
      const animKey = look?.animKey ?? npcAnimKey(gender, pose);
      if (this.anims.exists(animKey)) sprite.play(animKey);
      // Tempo disesuaikan agar kaki tidak terlihat lari di tempat.
      const rate =
        kind === "relaxed" || kind === "friend"
          ? 0.85
          : kind === "hurry"
            ? 0.9
            : 1.05;
      sprite.anims.timeScale = rate;
    }

    const npc: Npc = {
      sprite,
      shadow,
      kind,
      speed,
      dir,
      phase: Math.random() * Math.PI * 2,
      leader,
      offset,
      respawnAt: 0,
      feetY,
    };
    this.npcs.push(npc);
    return npc;
  }

  // Sepasang teman: pemimpin di depan, temannya di belakang sejajar,
  // selalu mengikuti pemimpin sampai keluar peta bersama.
  private makeNpcPair(
    x: number,
    dir: number,
    kind: NpcKind,
    speed: number,
    genderLeader: "male" | "female",
    genderFriend: "male" | "female",
    feetY = NPC_LANE_FRONT_Y
  ): void {
    const leader = this.makeNpc(x, dir, kind, genderLeader, speed, undefined, 0, feetY);
    // Pengikut memakai jenis yang sama dengan pemimpin (jalan/lari sama).
    this.makeNpc(x - dir * 42, dir, kind, genderFriend, speed, leader, 42, feetY);
  }

  // Gerakkan semua NPC. Yang jalan terus lurus sampai keluar peta, lalu
  // muncul lagi dari sisi seberangnya setelah jeda; tidak balik arah.
  private updateNpcs(delta: number): void {
    for (const npc of this.npcs) {
      if (npc.kind === "still") {
        // Diam: goyang sangat pelan di tempat (napas/idle).
        npc.sprite.y = npc.feetY + Math.sin(this.time.now / 700 + npc.phase) * 0.8;
        npc.shadow.x = npc.sprite.x;
        npc.shadow.y = npc.feetY - 2;
        continue;
      }

      if (npc.leader) {
        // Pengikut: posisi selalu di belakang pemimpinnya.
        const leaderHidden = this.time.now < npc.leader.respawnAt;
        npc.sprite.setVisible(!leaderHidden);
        npc.shadow.setVisible(!leaderHidden);
        npc.sprite.x = npc.leader.sprite.x - npc.leader.dir * npc.offset;
        npc.sprite.y = npc.feetY;
        npc.shadow.x = npc.sprite.x;
        npc.shadow.y = npc.feetY - 2;
        continue;
      }

      if (this.time.now < npc.respawnAt) {
        npc.sprite.setVisible(false);
        npc.shadow.setVisible(false);
        continue;
      }
      npc.sprite.setVisible(true);
      npc.shadow.setVisible(true);

      npc.sprite.x += npc.dir * npc.speed * delta;
      // Hanya lari yang mendapat pantulan kecil ikut langkah.
      // Jalan tetap di FEET_Y seperti versi terakhir yang di-push.
      if (npc.kind === "jogging" || npc.kind === "hurry") {
        const bobAmp = npc.kind === "jogging" ? 2.2 : 1.8;
        const bobRate = npc.kind === "jogging" ? 260 : 300;
        npc.sprite.y =
          npc.feetY - Math.abs(Math.sin(this.time.now / bobRate + npc.phase)) * bobAmp;
      } else {
        npc.sprite.y = npc.feetY;
      }
      npc.shadow.x = npc.sprite.x;
      npc.shadow.y = npc.feetY - 2;

      // Keluar peta: sembunyikan, lalu muncul lagi dari sisi seberang
      // setelah jeda acak supaya kota tidak pernah kosong.
      const outRight = npc.dir > 0 && npc.sprite.x > WORLD_W + 70;
      const outLeft = npc.dir < 0 && npc.sprite.x < -70;
      if (outRight || outLeft) {
        npc.sprite.setVisible(false);
        npc.shadow.setVisible(false);
        npc.respawnAt = this.time.now + 1500 + Math.random() * 4000;
        npc.sprite.x = npc.dir > 0 ? -50 - Math.random() * 250 : WORLD_W + 50 + Math.random() * 250;
        // Pengikut sepasang ikut diposisikan ulang lewat pemimpinnya.
        if (npc.kind === "friend") return;
      }
    }
  }

  update(_time: number, delta: number): void {
    if (this.leaving) return;

    this.updateNpcs(delta);

    // --- Menu "mau kembali ke rumah?" sedang terbuka ---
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
          .image(this.player.x + back, FEET_Y - 1, "city-dust")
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

    // --- Petunjuk bis dan ujung jalan ---
    const nearBus =
      Math.abs(this.player.x - BUS_INTERACT_X) <= BUS_INTERACT_RADIUS;
    const nearEnd = this.player.x <= 150;
    this.busPrompt.setVisible(nearBus);
    if (nearBus) this.busPrompt.y = GROUND_Y - 165 + this.bob();
    this.endPrompt.setVisible(nearEnd);
    if (nearEnd) this.endPrompt.y = GROUND_Y - 130 + this.bob();

    if (
      Phaser.Input.Keyboard.JustDown(this.keyF) ||
      touchInput.interactPressed
    ) {
      touchInput.interactPressed = false;
      if (nearBus) this.openMenu();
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
      .container(BUS_INTERACT_X, GROUND_Y - 165, [label, key])
      .setDepth(10)
      .setVisible(false);
  }

  // Panel pertanyaan "mau kembali ke rumah?" dengan pilihan ya / tidak.
  // Bisa dipilih pakai W/S + F di keyboard, atau sentuh langsung di HP.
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
      // Esc di menu bis: tutup menu, lalu minta React membuka pause.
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
      // "tidak": tetap di kota, jalan lagi.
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
