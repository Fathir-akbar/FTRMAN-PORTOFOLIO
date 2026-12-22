// Scene kamar FTRMAN — side-scroller bergaya pixel art "cozy bedroom":
// tembok hijau-teal berpanel, jendela senja di kiri, poster di tembok,
// rak dinding, meja dengan monitor + PC tower, kasur dengan kucing, pintu
// tertutup, dan karpet. Kamar lebih lebar dari viewport sehingga
// kamera mengikuti karakter saat jalan/lari.
//
// Interaksi (dekati + tekan F):
//  - Meja komputer -> layar komputer besar (desktop FTR-OS)
//  - Bingkai foto  -> popup profil About
//  - Pintu         -> scene luar "House" (public/images/rumah-sore.png)
//  - TV tembok     -> popup siaran berita; baru menyala setelah pemain memilih
//                     "mau jalan jalan" saat ngobrol dengan Fathir (sebelum
//                     itu layar hitam)
// Di luar: Sawah (public/images/pegunungan-sore.png). Lihat OutdoorScene.ts.
//
// Ruangan digambar prosedural (pixel art) & di-upscale NEAREST; karakter
// memakai empat spritesheet 6 frame (walk & run, kanan & kiri) di
// public/images/hero-{walk,run}-{right,left}.png.

import Phaser from "phaser";
import OutdoorScene, {
  HOUSE_PLACE,
  MALANG_PLACE,
  SAWAH_PLACE,
  TEMPAT_KOSONG_PLACE,
  drawChatBubble,
} from "./OutdoorScene";
import MalangStoryScene from "./MalangScene";
import LabScene from "./LabScene";
import MalamStoryScene from "./MalamScene";
import CityScene from "./CityScene";
import SchoolScene from "./SchoolScene";
import LorongScene from "./LorongScene";
import { hasStoryStarted, hasWalkTalked, markMeteorNewsSeen } from "./progress";
import { touchInput } from "./touchInput";
import { updateFootsteps } from "./footsteps";
import { playSceneMusic } from "./music";
import { isPlayerMode } from "./saveData";
import { subscribeLang, t } from "../lang";
import { type Typewriter, typeText } from "./typewriter";
import { createSkipUi, type SkipUi } from "./dialogSkip";

// Berapa kali pemain sudah ngobrol dengan Jepri. Pada obrolan ke-6 Jepri
// bicara seperti manusia (dialog rahasia), lalu hitungan mulai dari nol lagi.
let jepriTalkCount = 0;
const JEPRI_SECRET_TALK = 6;

// Gambar berita TV sesuai bahasa aktif: Indonesia atau Inggris.
const tvNewsImagePath = () =>
  t("/images/berita-meteor.png", "/images/berita-meteor-inggris.png");

// Interact dari tombol sentuh React (HP): flag interactPressed

// Viewport game 480x270 (16:9) di-FIT ke layar; kamera zoom 2x biar pixel
// tajam dan kamar terasa luas.
const ZOOM = 2;
const GAME_W = 480;
const GAME_H = 270;

// Ukuran dunia (kamar). Lebih lebar dari viewport -> kamera ikut jalan.
const ROOM_W = 540;
const ROOM_H = 178;

// Garis lantai: tembok dari atas sampai sini, sisanya lantai kayu.
// Tembok setinggi 132 vs karakter 76 -> proporsi kamar terasa pas.
const FLOOR_Y = 132;
// Frame karakter sekarang rata bawah (tapak kaki di baris terakhir),
// jadi origin (0.5, 1) menaruh telapak tepat di garis lantai.
const PLAYER_Y = FLOOR_Y + 2;
const SHADOW_Y = FLOOR_Y;

// Spritesheet karakter (6 frame per animasi, walk & run): helm putih, jaket
// oranye, dasi merah, celana putih. Kanvas 64x88, tapak kaki di y=87.
// Animasi kanan & kiri terpisah supaya arah hadap tidak di-flip di tengah
// siklus.
const PLAYER_FRAME_W = 64;
const PLAYER_FRAME_H = 88;
const PLAYER_FRAME_COUNT = 6;
const PLAYER_KEY_WALK_RIGHT = "hero-walk-right";
const PLAYER_KEY_WALK_LEFT = "hero-walk-left";
const PLAYER_KEY_RUN_RIGHT = "hero-run-right";
const PLAYER_KEY_RUN_LEFT = "hero-run-left";

// Posisi objek (koordinat dunia) — ngikutin komposisi referensi:
// jendela + kasur di kiri, foto di atas kasur, meja di tengah, pintu di kanan.
const WINDOW_X = 18;
const WINDOW_Y = 22;
const BED_X = 106;
const CAT_POSTER_X = 116;
const CAT_POSTER_Y = 56;
// Bingkai foto dipindah ke kiri komputer (di samping rak dinding).
const FRAME_X = 222;
const FRAME_Y = 56;
const MEME_POSTER_X = 154;
const MEME_POSTER_Y = 42;
// Poster samurai: di samping kanan poster meme, sejajar tingginya.
const SAMURAI_POSTER_X = 186;
const SAMURAI_POSTER_Y = MEME_POSTER_Y;
// Poster Omen: di bawah poster meme.
const OMEN_POSTER_X = MEME_POSTER_X;
const OMEN_POSTER_Y = 76;
// Poster boleh: di samping kanan poster omen, sejajar tingginya.
const BOLEH_POSTER_X = SAMURAI_POSTER_X;
const BOLEH_POSTER_Y = OMEN_POSTER_Y;
const SHELF_X = 246;
const SHELF_Y = 54;
const DESK_X = 300;
const RUG_X = 300;
const DOOR_X = 492;
// TV tembok di sebelah kiri pintu.
const TV_X = 412;
const TV_Y = 72;
// Layar TV: di dalam tekstur 58x42, sisinya 4..54 x 4..34.
const TV_SCREEN_W = 50;
const TV_SCREEN_H = 28;

// Palet warna ruangan (diambil dari referensi: teal + kayu hangat).
const WALL = 0x4d7c74;
const WALL_LIGHT = 0x588b82;
const WALL_DARK = 0x3d665f;
const WOOD = 0x8a5a36;
const WOOD_DARK = 0x6d4327;
const TRIM = 0x9c6b4a;

// ===== Generator tekstur pixel =====

// Latar ruangan: tembok panel teal + balok kayu atas + lantai papan kayu.
function drawRoomBg(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Tembok
  g.fillStyle(WALL, 1);
  g.fillRect(0, 0, ROOM_W, FLOOR_Y);
  // Panel vertikal (garis terang + nat gelap)
  for (let x = 0; x < ROOM_W; x += 18) {
    g.fillStyle(WALL_LIGHT, 1);
    g.fillRect(x, 0, 12, FLOOR_Y);
    g.fillStyle(WALL_DARK, 1);
    g.fillRect(x + 12, 0, 2, FLOOR_Y);
    g.fillStyle(0x2e4f4a, 0.55);
    g.fillRect(x + 12, 0, 1, FLOOR_Y);
  }
  // Balok kayu di langit-langit
  g.fillStyle(TRIM, 1);
  g.fillRect(0, 0, ROOM_W, 9);
  g.fillStyle(0x7d5334, 1);
  g.fillRect(0, 9, ROOM_W, 5);
  g.fillStyle(0x4a3122, 1);
  g.fillRect(0, 14, ROOM_W, 1);
  // Lis bawah tembok
  g.fillStyle(0x3a5b54, 1);
  g.fillRect(0, FLOOR_Y - 8, ROOM_W, 8);
  g.fillStyle(0x2a443f, 1);
  g.fillRect(0, FLOOR_Y - 8, ROOM_W, 1);
  g.fillStyle(0x5d8b81, 1);
  g.fillRect(0, FLOOR_Y - 7, ROOM_W, 1);
  // Lantai papan kayu
  g.fillStyle(WOOD, 1);
  g.fillRect(0, FLOOR_Y, ROOM_W, ROOM_H - FLOOR_Y);
  g.fillStyle(0x74492a, 1); // bayangan di bawah lis
  g.fillRect(0, FLOOR_Y, ROOM_W, 3);
  // Nat horizontal antar papan
  for (let y = FLOOR_Y + 14; y < ROOM_H; y += 14) {
    g.fillStyle(WOOD_DARK, 1);
    g.fillRect(0, y, ROOM_W, 1);
  }
  // Sambungan vertikal papan (selang-seling)
  for (let row = 0; row < 4; row++) {
    const y = FLOOR_Y + row * 14;
    const off = row % 2 === 0 ? 40 : 116;
    for (let x = off; x < ROOM_W; x += 150) {
      g.fillStyle(0x63391f, 1);
      g.fillRect(x, y, 1, 14);
    }
  }
  // Kilau serat kayu
  g.fillStyle(0x9c6a40, 0.45);
  for (let x = 26; x < ROOM_W; x += 140) {
    g.fillRect(x, FLOOR_Y + 5, 26, 1);
    g.fillRect(x + 62, FLOOR_Y + 20, 34, 1);
  }
  g.generateTexture(key, ROOM_W, ROOM_H);
  g.destroy();
}

// Jendela 64x76: kusen kayu, langit senja, sinar matahari, gorden krem.
function drawWindow(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Kusen luar
  g.fillStyle(TRIM, 1);
  g.fillRect(4, 0, 56, 70);
  g.fillStyle(0x7d5334, 1);
  g.fillRect(6, 2, 52, 66);
  // Langit senja (pita gradien hangat)
  const bands = [0xffe8bb, 0xffdda1, 0xffd08a, 0xfabd74, 0xefa561, 0xe28d52];
  bands.forEach((color, i) => {
    g.fillStyle(color, 1);
    g.fillRect(9, 5 + i * 10, 46, 10);
  });
  // Sinar matahari
  g.fillStyle(0xfff7dc, 0.9);
  g.fillCircle(38, 40, 7);
  g.fillStyle(0xfff0c4, 0.35);
  g.fillCircle(38, 40, 13);
  g.fillStyle(0xfff0c4, 0.18);
  g.fillCircle(38, 40, 20);
  // Palang kusen
  g.fillStyle(0x8a5c3a, 1);
  g.fillRect(31, 5, 2, 60);
  g.fillRect(9, 32, 46, 2);
  // Siluet pohon jauh
  g.fillStyle(0xb9713f, 0.55);
  g.fillRect(12, 52, 8, 12);
  g.fillRect(23, 56, 6, 8);
  g.fillRect(53, 50, 2, 14);
  // Ambang jendela
  g.fillStyle(TRIM, 1);
  g.fillRect(0, 70, 64, 5);
  g.fillStyle(0x6f4a2e, 1);
  g.fillRect(0, 75, 64, 2);
  // Gorden kiri & kanan
  g.fillStyle(0xe6e0cd, 1);
  g.fillRect(0, 1, 8, 70);
  g.fillRect(56, 1, 8, 70);
  g.fillStyle(0xc9c2ad, 1);
  g.fillRect(3, 1, 2, 70);
  g.fillRect(59, 1, 2, 70);
  g.fillStyle(0xb0a993, 1);
  g.fillRect(0, 1, 8, 2);
  g.fillRect(56, 1, 8, 2);
  g.generateTexture(key, 64, 78);
  g.destroy();
}

function drawPosterFrame(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number
): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x5a3a1e, 1);
  g.fillRect(0, 0, width, height);
  g.fillStyle(0xe6d9bf, 1);
  g.fillRect(2, 2, width - 4, height - 4);
  g.generateTexture(key, width, height);
  g.destroy();
}

// Bingkai foto 42x38: rangka kayu + matte terang (foto ditempel terpisah).
function drawPhotoFrame(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x5a3a1e, 1);
  g.fillRect(0, 0, 42, 38);
  g.fillStyle(0x8a5a35, 1);
  g.fillRect(1, 1, 40, 36);
  g.fillStyle(0xe9e4d6, 1);
  g.fillRect(4, 4, 34, 30);
  g.fillStyle(0x141318, 1);
  g.fillRect(5, 5, 32, 28);
  g.generateTexture(key, 42, 38);
  g.destroy();
}

// Rak dinding kosong 84x14: papan kayu + bracket.
function drawShelf(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Papan
  g.fillStyle(0xb07a4c, 1);
  g.fillRect(0, 0, 84, 4);
  g.fillStyle(0x8a5a35, 1);
  g.fillRect(0, 4, 84, 3);
  g.fillStyle(0x6b4526, 1);
  g.fillRect(0, 7, 84, 1);
  // Bracket kiri & kanan
  g.fillStyle(0x6b4526, 1);
  g.fillPoints(
    [
      new Phaser.Math.Vector2(9, 8),
      new Phaser.Math.Vector2(9, 14),
      new Phaser.Math.Vector2(17, 8),
    ],
    true
  );
  g.fillPoints(
    [
      new Phaser.Math.Vector2(75, 8),
      new Phaser.Math.Vector2(75, 14),
      new Phaser.Math.Vector2(67, 8),
    ],
    true
  );
  g.generateTexture(key, 84, 14);
  g.destroy();
}

// Meja komputer 108x56: monitor nyala 2 jendela kecil, PC tower, keyboard,
// mouse, laci, dan kaki meja.
function drawDesk(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Monitor (bezel + layar)
  g.fillStyle(0x1b1d24, 1);
  g.fillRect(12, 4, 36, 24);
  g.fillStyle(0x2b2f38, 1);
  g.fillRect(12, 4, 36, 2);
  g.fillStyle(0x102030, 1);
  g.fillRect(14, 6, 32, 19);
  // Isi layar (wallpaper Windows) ditempel sebagai gambar di create()
  // Stand monitor
  g.fillStyle(0x2b2f38, 1);
  g.fillRect(27, 28, 6, 3);
  g.fillRect(22, 31, 16, 2);
  // PC tower
  g.fillStyle(0x1f2129, 1);
  g.fillRect(73, 3, 15, 29);
  g.fillStyle(0x2c2f38, 1);
  g.fillRect(75, 6, 11, 1);
  g.fillRect(75, 9, 11, 1);
  g.fillRect(75, 12, 7, 1);
  g.fillStyle(0x62e08b, 1); // LED power
  g.fillRect(84, 27, 2, 2);
  // Keyboard + mouse di atas meja
  g.fillStyle(0x2a2d36, 1);
  g.fillRect(20, 25, 26, 3);
  g.fillStyle(0x3f4450, 1);
  g.fillRect(21, 25, 24, 1);
  g.fillStyle(0x2a2d36, 1);
  g.fillRect(50, 26, 4, 2);
  // Permukaan meja
  g.fillStyle(0x9c6a40, 1);
  g.fillRect(0, 28, 108, 4);
  g.fillStyle(0x7a4f2c, 1);
  g.fillRect(0, 32, 108, 3);
  // Laci kanan
  g.fillStyle(0x7a4f2c, 1);
  g.fillRect(74, 35, 32, 21);
  g.fillStyle(0x8a5a35, 1);
  g.fillRect(77, 37, 26, 7);
  g.fillRect(77, 46, 26, 7);
  g.fillStyle(0xd9a15a, 1);
  g.fillRect(86, 40, 8, 1);
  g.fillRect(86, 49, 8, 1);
  // Kaki meja
  g.fillStyle(0x6b4526, 1);
  g.fillRect(3, 35, 5, 19);
  g.fillRect(24, 35, 4, 19);
  g.generateTexture(key, 108, 56);
  g.destroy();
}

// Kasur 132x46 (menghadap kamera, kepala di kiri): rangka kayu, kasur,
// bantal, dan selimut teal bergaris.
function drawBed(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Kepala ranjang
  g.fillStyle(0x6b4526, 1);
  g.fillRect(0, 2, 8, 38);
  g.fillStyle(0x8a5a35, 1);
  g.fillRect(1, 4, 5, 34);
  g.fillStyle(0xa06d42, 1);
  g.fillCircle(4, 2, 3);
  // Rangka + kaki
  g.fillStyle(0x6b4526, 1);
  g.fillRect(0, 31, 132, 5);
  g.fillStyle(0x5a3a1e, 1);
  g.fillRect(3, 36, 5, 10);
  g.fillRect(124, 36, 5, 10);
  // Kasur
  g.fillStyle(0xe9e4d6, 1);
  g.fillRect(6, 23, 122, 10);
  g.fillStyle(0xd2ccbd, 1);
  g.fillRect(6, 31, 122, 2);
  // Bantal
  g.fillStyle(0xf6f4e9, 1);
  g.fillRect(10, 16, 24, 9);
  g.fillStyle(0xdcd8ca, 1);
  g.fillRect(10, 23, 24, 2);
  // Selimut teal bergaris
  g.fillStyle(0x3f7f78, 1);
  g.fillRect(22, 18, 106, 15);
  g.fillStyle(0x5b9a90, 1);
  g.fillRect(22, 18, 106, 2);
  g.fillRect(22, 23, 106, 2);
  g.fillRect(22, 28, 106, 2);
  g.fillStyle(0x336963, 1);
  g.fillRect(22, 31, 106, 2);
  // Lipatan selimut di ujung kaki
  g.fillStyle(0x4d8f86, 1);
  g.fillRect(112, 18, 16, 15);
  // Kucingnya pakai gambar public/images/mujaer.png (ditempel di create())
  g.generateTexture(key, 132, 46);
  g.destroy();
}

// Pintu tertutup 64x104: kusen kayu, daun pintu teal, dan panel-panel kayu.
function drawDoor(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Kusen
  g.fillStyle(0xd9d3c2, 1);
  g.fillRect(0, 0, 64, 104);
  g.fillStyle(0x5b3b27, 1);
  g.fillRect(4, 4, 56, 100);
  // Daun pintu tertutup
  g.fillStyle(0x4f8a80, 1);
  g.fillRect(7, 4, 50, 100);
  g.fillStyle(0x5fa096, 1);
  g.fillRect(9, 6, 46, 96);
  g.fillStyle(0x3f6f66, 1);
  g.fillRect(13, 12, 14, 30);
  g.fillRect(37, 12, 14, 30);
  g.fillRect(13, 50, 14, 30);
  g.fillRect(37, 50, 14, 30);
  g.fillStyle(0x538f85, 1);
  g.fillRect(14, 13, 12, 28);
  g.fillRect(38, 13, 12, 28);
  g.fillRect(14, 51, 12, 28);
  g.fillRect(38, 51, 12, 28);
  // Handle pintu
  g.fillStyle(0xd9b169, 1);
  g.fillRect(47, 45, 4, 3);
  g.fillStyle(0x8a6a3c, 1);
  g.fillRect(47, 47, 4, 1);
  // Bayangan daun pintu di kusen
  g.fillStyle(0x000000, 0.22);
  g.fillRect(5, 4, 2, 100);
  g.generateTexture(key, 64, 104);
  g.destroy();
}

// Karpet teal 150x18 dengan border krem.
function drawRug(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x4a8a80, 1);
  g.fillRect(0, 0, 150, 18);
  g.fillStyle(0xe0dcc4, 1);
  g.fillRect(0, 0, 150, 2);
  g.fillRect(0, 16, 150, 2);
  g.fillRect(0, 0, 2, 18);
  g.fillRect(148, 0, 2, 18);
  g.fillStyle(0x3f7a71, 1);
  g.fillRect(6, 4, 138, 10);
  g.fillStyle(0x5b9a90, 1);
  for (let x = 12; x < 140; x += 18) {
    g.fillRect(x, 5, 10, 1);
    g.fillRect(x, 12, 10, 1);
  }
  g.generateTexture(key, 150, 18);
  g.destroy();
}

// Cahaya radial hangat (ditumpuk dari lingkaran alpha kecil).
function drawGlow(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  for (let i = 10; i > 0; i--) {
    g.fillStyle(0xffc067, 0.045);
    g.fillCircle(48, 48, i * 4.6);
  }
  g.generateTexture(key, 96, 96);
  g.destroy();
}

// Bayangan lembut di lantai.
function drawShadow(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0x000000, 0.28);
  g.fillEllipse(16, 4, 32, 8);
  g.fillStyle(0x000000, 0.18);
  g.fillEllipse(16, 4, 26, 6);
  g.generateTexture(key, 32, 8);
  g.destroy();
}

// TV tembok 58x42: bezel gelap, layar hitam (gambar berita ditempel di
// create() saat TV sudah menyala), dan bracket ke dinding.
function drawWallTv(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  // Bracket dinding di belakang TV
  g.fillStyle(0x24262c, 1);
  g.fillRect(24, 30, 10, 12);
  // Bezel
  g.fillStyle(0x1a1c22, 1);
  g.fillRect(0, 0, 58, 38);
  g.fillStyle(0x2f333c, 1);
  g.fillRect(1, 1, 56, 1);
  // Layar hitam
  g.fillStyle(0x0a0a0e, 1);
  g.fillRect(4, 4, 50, 30);
  // LED standby
  g.fillStyle(0x3a3f4a, 1);
  g.fillRect(27, 36, 4, 2);
  g.generateTexture(key, 58, 42);
  g.destroy();
}

// Ikon kaca pembesar untuk hint interaksi.
function drawMagnifier(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.lineStyle(1, 0xf4f5ef, 1);
  g.strokeCircle(5, 5, 4);
  g.fillStyle(0xffa52d, 0.35);
  g.fillCircle(5, 5, 3);
  g.lineStyle(2, 0xf4f5ef, 1);
  g.lineBetween(8, 8, 11, 11);
  g.generateTexture(key, 12, 12);
  g.destroy();
}

// Partikel debu hangat (tekstur titik kecil).
function drawDust(scene: Phaser.Scene, key: string): void {
  const g = scene.add.graphics();
  g.setVisible(false);
  g.fillStyle(0xffe0a3, 1);
  g.fillRect(0, 0, 2, 2);
  g.generateTexture(key, 2, 2);
  g.destroy();
}

// TV baru menyala setelah pemain memilih jawaban "mau jalan jalan" saat
// ngobrol dengan Fathir di depan rumah (flag disimpan di progress.ts supaya
// tidak hilang saat scene dibuat ulang).

// Satu baris dialog: siapa bicara, teksnya, dan gambar yang tampil.
type DialogLine = {
  speaker: string;
  text: string;
  portraitKey?: string;
};

type Interactable = {
  x: number;
  radius: number;
  hintY: number;
  hint: Phaser.GameObjects.Container;
  // Pindah scene langsung dari scene ini (misal pintu).
  action?: () => void;
  // Atau kirim event ke React lewat game.events (misal buka popup).
  event?: string;
};

export default class FtrmanRoomScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyF!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  // Gambar berita di layar TV + key teksturnya (beda per bahasa).
  private tvNews?: Phaser.GameObjects.Image;
  private tvNewsKey = "tv-berita-id";
  private tvNewsUnsub?: () => void;
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Image;
  private playerSheet = PLAYER_KEY_WALK_RIGHT;
  private facingLeft = false;
  private lastPuffAt = 0;
  private leaving = false;
  private interactables: Interactable[] = [];
  // Posisi spawn yang diminta scene sebelumnya (misal masuk lewat pintu depan).
  private spawnX = 260;
  // Kotak dialog gaya visual novel (gambar karakter + teks) di layar.
  private dialog?: Phaser.GameObjects.Container;
  private dialogTyper?: Typewriter;
  // Tombol "skip" + peringatan "skip?" di kotak dialog.
  private skipUi?: SkipUi;
  private dialogOpenedAt = 0;
  // Antrian dialog berurutan (misal percakapan dengan kucing).
  private dialogLines: DialogLine[] = [];
  private dialogIndex = 0;
  // Setelah dialog tutup, interact ditahan 500 ms supaya spam E/ketukan
  // tidak langsung masuk lagi ke dialog/objek yang sama (anti-loop).
  private interactBlockedUntil = 0;

  constructor() {
    super("FtrmanRoom");
  }

  init(data?: { spawnX?: number }): void {
    this.spawnX = data?.spawnX ?? 260;
  }

  preload(): void {
    // Foto buat bingkai interaktif (ambil dari aset about yang sudah ada)
    this.load.image("about-photo", "/images/ftrmanstyle.png");
    // Wallpaper Windows buat layar monitor di meja
    this.load.image("win-wallpaper", "/images/win11-monitor.png");
    // Kucing Jepri di kasur (sekaligus potretnya di kotak dialog)
    this.load.image("jepri-cat", "/images/mujaer.png");
    // Foto-foto yang dipajang di atas kasur
    this.load.image("cat-poster-image", "/images/catfoto.png");
    this.load.image("samurai-poster-image", "/images/samurai.png");
    this.load.image("omen-poster-image", "/images/omen.png");
    this.load.image("boleh-poster-image", "/images/boleh.png");
    // Siaran berita di TV: gambar bahasa Indonesia atau Inggris sesuai
    // bahasa aktif (setting pemain, atau bahasa device kalau belum diubah).
    this.tvNewsKey = t("tv-berita-id", "tv-berita-en");
    this.load.image(this.tvNewsKey, tvNewsImagePath());
    // Potret karakter buat kotak dialog (bagian bawahnya dipotong pas dipasang)
    this.load.image("ftrman-action", "/images/FTRMAN-action.png");
    this.load.image("meme-prabowo", "/images/meme-prabowo.png");
    // Karakter: empat spritesheet 6 frame (walk & run, kanan & kiri)
    for (const key of [
      PLAYER_KEY_WALK_RIGHT,
      PLAYER_KEY_WALK_LEFT,
      PLAYER_KEY_RUN_RIGHT,
      PLAYER_KEY_RUN_LEFT,
    ]) {
      this.load.spritesheet(key, `/images/${key}.png`, {
        frameWidth: PLAYER_FRAME_W,
        frameHeight: PLAYER_FRAME_H,
      });
    }
  }

  create(): void {
    this.interactables = [];
    this.leaving = false;
    playSceneMusic("FtrmanRoom");

    // --- Tekstur pixel ---
    drawRoomBg(this, "room-bg");
    drawWindow(this, "window");
    drawPosterFrame(this, "cat-poster-frame", 30, 42);
    drawPosterFrame(this, "samurai-poster-frame", 20, 26);
    drawPosterFrame(this, "omen-poster-frame", 26, 26);
    drawPosterFrame(this, "boleh-poster-frame", 26, 26);
    drawPosterFrame(this, "meme-poster-frame", 24, 24);
    drawPhotoFrame(this, "photo-frame");
    drawShelf(this, "wall-shelf");
    drawDesk(this, "desk-pc");
    drawBed(this, "bed");
    drawDoor(this, "door");
    drawRug(this, "rug");
    drawGlow(this, "glow");
    drawShadow(this, "shadow");
    drawMagnifier(this, "magnifier");
    drawDust(this, "dust");
    drawWallTv(this, "wall-tv");
    // Walk cycle 6 frame per arah; ~0.67 detik per siklus biar langkah
    // gak keliatan geser. Animasi terpisah -> tidak ada flip di tengah.
    // Run pakai frameRate lebih tinggi biar langkahnya terasa cepat.
    const anims: Array<[string, string, number]> = [
      ["walk-right", PLAYER_KEY_WALK_RIGHT, 9],
      ["walk-left", PLAYER_KEY_WALK_LEFT, 9],
      ["run-right", PLAYER_KEY_RUN_RIGHT, 18],
      ["run-left", PLAYER_KEY_RUN_LEFT, 18],
    ];
    for (const [key, sheet, frameRate] of anims) {
      // Animasi disimpan global: jangan buat ulang saat balik dari scene lain.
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

    // --- Latar ruangan ---
    this.add.image(0, 0, "room-bg").setOrigin(0, 0).setDepth(0);

    // --- Cahaya senja dari jendela ---
    this.add
      .image(56, 74, "glow")
      .setDepth(1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(2.4)
      .setAlpha(0.32);

    // --- Dekorasi tembok ---
    this.add.image(WINDOW_X, WINDOW_Y, "window").setOrigin(0, 0).setDepth(2);
    this.add
      .image(CAT_POSTER_X, CAT_POSTER_Y, "cat-poster-frame")
      .setDepth(2);
    const catPoster = this.add
      .image(CAT_POSTER_X, CAT_POSTER_Y, "cat-poster-image")
      .setDepth(3);
    catPoster.setScale(Math.min(24 / catPoster.width, 36 / catPoster.height));
    this.add
      .image(SAMURAI_POSTER_X, SAMURAI_POSTER_Y, "samurai-poster-frame")
      .setDepth(2);
    const samuraiPoster = this.add
      .image(SAMURAI_POSTER_X, SAMURAI_POSTER_Y, "samurai-poster-image")
      .setDepth(3);
    samuraiPoster.setScale(
      Math.min(14 / samuraiPoster.width, 20 / samuraiPoster.height)
    );
    this.add
      .image(OMEN_POSTER_X, OMEN_POSTER_Y, "omen-poster-frame")
      .setDepth(2);
    const omenPoster = this.add
      .image(OMEN_POSTER_X, OMEN_POSTER_Y, "omen-poster-image")
      .setDepth(3);
    omenPoster.setScale(
      Math.min(22 / omenPoster.width, 22 / omenPoster.height)
    );
    this.add
      .image(BOLEH_POSTER_X, BOLEH_POSTER_Y, "boleh-poster-frame")
      .setDepth(2);
    const bolehPoster = this.add
      .image(BOLEH_POSTER_X, BOLEH_POSTER_Y, "boleh-poster-image")
      .setDepth(3);
    bolehPoster.setScale(
      Math.min(22 / bolehPoster.width, 22 / bolehPoster.height)
    );
    this.add
      .image(MEME_POSTER_X, MEME_POSTER_Y, "meme-poster-frame")
      .setDepth(2);
    const memePoster = this.add
      .image(MEME_POSTER_X, MEME_POSTER_Y, "meme-prabowo")
      .setDepth(3);
    memePoster.setScale(Math.min(20 / memePoster.width, 20 / memePoster.height));

    // Bingkai foto tentang diriku: foto diisi penuh ke lubang bingkai (32x28)
    // dengan memotong sisi gambarnya supaya tidak gepeng.
    this.add.image(FRAME_X, FRAME_Y, "photo-frame").setDepth(2);
    const photo = this.add.image(FRAME_X, FRAME_Y, "about-photo").setDepth(3);
    const frameW = 32;
    const frameH = 28;
    const srcW = photo.width;
    const srcH = photo.height;
    let cropW = srcW;
    let cropH = srcH;
    if (srcW / srcH > frameW / frameH) {
      cropW = srcH * (frameW / frameH);
    } else {
      cropH = srcW / (frameW / frameH);
    }
    photo.setCrop((srcW - cropW) / 2, (srcH - cropH) / 2, cropW, cropH);
    photo.setScale(frameH / cropH);

    // Rak dinding di atas meja
    this.add.image(SHELF_X, SHELF_Y, "wall-shelf").setOrigin(0, 0).setDepth(2);

    // --- Properti lantai (kiri -> kanan) ---
    this.add.image(RUG_X, FLOOR_Y, "rug").setOrigin(0.5, 0).setDepth(3);
    this.add.image(BED_X, FLOOR_Y, "bed").setOrigin(0.5, 1).setDepth(4);
    // Kucing berbaring di atas selimut kasur. Gambar mujaer.png lebarnya 3:2,
    // jadi ukurannya ikut rasio itu (tidak dipaksa kotak).
    this.add
      .image(BED_X + 18, FLOOR_Y - 14, "jepri-cat")
      .setOrigin(0.5, 1)
      .setDisplaySize(58, 39)
      .setDepth(4.3);
    // Nama kucing kecil tepat di atas kucing.
    const catName = this.add
      .text(BED_X + 18, FLOOR_Y - 54, "jepri", {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "7px",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(5)
      .setResolution(3);
    catName.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.add.image(DESK_X, FLOOR_Y, "desk-pc").setOrigin(0.5, 1).setDepth(4);
    // Isi layar monitor: wallpaper Windows 11 (rect layar 32x19 di tekstur meja)
    this.add
      .image(DESK_X - 24, FLOOR_Y - 40.5, "win-wallpaper")
      .setDisplaySize(32, 19)
      .setDepth(4.5);
    this.add.image(DOOR_X, FLOOR_Y, "door").setOrigin(0.5, 1).setDepth(2);

    // --- TV tembok: hitam saat awal, menyala setelah pemain balik dari luar ---
    this.add.image(TV_X, TV_Y, "wall-tv").setDepth(2);
    if (hasWalkTalked()) {
      this.tvNews = this.add.image(TV_X, TV_Y - 2, this.tvNewsKey).setDepth(3);
      this.fitTvNews();
      // Bahasa diganti dari menu Setting selagi di kamar: ganti gambarnya juga.
      this.tvNewsUnsub = subscribeLang(() => this.refreshTvNews());
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.tvNewsUnsub?.();
        this.tvNewsUnsub = undefined;
        this.tvNews = undefined;
      });
      // Cahaya biru tipis dari layar TV
      this.add
        .image(TV_X, TV_Y, "glow")
        .setDepth(2.5)
        .setTint(0x9fd8ff)
        .setAlpha(0.16)
        .setScale(1.1);
    }

    // --- Partikel debu di cahaya jendela ---
    for (let i = 0; i < 14; i++) {
      const dust = this.add
        .image(14 + Math.random() * 100, 26 + Math.random() * 80, "dust")
        .setDepth(8)
        .setAlpha(0.15 + Math.random() * 0.25);
      this.tweens.add({
        targets: dust,
        y: dust.y - 8 - Math.random() * 10,
        x: dust.x + (Math.random() * 10 - 5),
        alpha: 0,
        duration: 3200 + Math.random() * 3200,
        delay: Math.random() * 2500,
        repeat: -1,
        onRepeat: () => {
          dust.y = 26 + Math.random() * 80;
          dust.alpha = 0.15 + Math.random() * 0.25;
        },
      });
    }

    // --- Hint interact: kaca pembesar + badge "F" ---
    const makeHint = (x: number, y: number) => {
      const badge = this.add
        .text(9, 3, "F", {
          fontFamily: "monospace",
          fontSize: "8px",
          color: "#ffa52d",
        })
        .setResolution(4);
      // Tulisan tetap halus walau game memakai mode pixelArt.
      badge.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      return this.add
        .container(x, y, [this.add.image(0, 0, "magnifier"), badge])
        .setDepth(9)
        .setVisible(false);
    };

    // Hint berlabel teks (bingkai foto & komputer): teks polos tanpa kotak
    // hitam + badge "F". Posisi seperti hint biasa (di atas objek).
    // Depth di belakang karakter (player depth 6), jadi saat karakter
    // lewat, karakter yang di depan dan teks tidak menutupi karakter.
    const makeLabelHint = (
      x: number,
      y: number,
      idText: string,
      enText: string,
      badgeBelow = false
    ) => {
      const label = this.add
        .text(0, 0, t(idText, enText), {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: "8px",
          fontStyle: "bold",
          color: "#ffffff",
          stroke: "#000000",
          strokeThickness: 3,
        })
        .setOrigin(0.5, 0.5)
        .setResolution(4);
      // Tulisan tetap halus walau game memakai mode pixelArt.
      label.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      const badge = this.add
        .text(
          badgeBelow ? 0 : label.width / 2 + 4,
          badgeBelow ? label.height / 2 + 4 : 0,
          "F",
          {
            fontFamily: "monospace",
            fontSize: "8px",
            fontStyle: "bold",
            color: "#ffa52d",
            stroke: "#000000",
            strokeThickness: 2,
          }
        )
        .setOrigin(badgeBelow ? 0.5 : 0, 0.5)
        .setResolution(4);
      badge.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      const hint = this.add
        .container(x, y, [label, badge])
        .setDepth(5)
        .setVisible(false);
      // Bahasa diganti selagi di kamar: label ikut berubah.
      const unsub = subscribeLang(() => {
        if (!label.active) return;
        label.setText(t(idText, enText));
        if (badgeBelow) {
          badge.y = label.height / 2 + 4;
        } else {
          badge.x = label.width / 2 + 4;
        }
      });
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => unsub());
      return hint;
    };

    // Hint khusus ngobrol dengan Jepri: ikon gelembung pesan + huruf "F"
    // (sama seperti petunjuk Fathir di luar rumah).
    const makeChatHint = (x: number, y: number) => {
      drawChatBubble(this, "chat-bubble");
      const badge = this.add
                  .text(8, 0, "F", {
            fontFamily: "monospace",
          fontSize: "8px",
          color: "#ffa52d",
        })
        .setOrigin(0, 0.5)
        .setResolution(4);
      badge.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      return this.add
        .container(x, y, [
          this.add.image(0, 0, "chat-bubble").setScale(0.5),
          badge,
        ])
        .setDepth(9)
        .setVisible(false);
    };

    this.interactables = [
      {
        x: FRAME_X,
        radius: 32,
        hintY: 25,
        hint: makeLabelHint(FRAME_X, 25, "tentang aku", "about me"),
        event: "ftrman:open-about",
      },
      {
        x: DESK_X,
        radius: 56,
        hintY: 66,
        hint: makeLabelHint(
          DESK_X,
          66,
          "project dan skill saya",
          "my projects and skills"
        ),
        event: "ftrman:open-computer",
      },
      {
        // Kucing di kasur: interact buat ngobrol sama Jepri.
        x: BED_X + 18,
        radius: 30,
        hintY: FLOOR_Y - 62,
        hint: makeChatHint(BED_X + 18, FLOOR_Y - 62),
        action: () => this.showCatDialog(),
      },
    ];

    // Pintu cuma bisa dipakai di mode player. Mode guest hanya melihat kamar
    // dan portofolio: pintu tidak punya interact, jadi tidak bisa keluar.
    if (isPlayerMode()) {
      this.interactables.push({
        x: DOOR_X,
        radius: 34,
        hintY: 62,
        // Saat dekat pintu muncul tulisan: sebelum cerita dimulai "story(demo)",
        // setelah masuk cerita "keluar" (keluar ke luar rumah).
        // Badge "F" ditaruh di bawah tulisan.
        hint: makeLabelHint(
          DOOR_X,
          62,
          hasStoryStarted() ? "keluar" : "story(demo)",
          hasStoryStarted() ? "exit" : "story(demo)",
          true
        ),
        action: () => {
          // Game baru: minta konfirmasi dulu, lalu langsung masuk cerita
          // (disclaimer + intro sudah tampil saat game dibuka).
          // Simpanan yang sudah ada langsung masuk cerita seperti biasa.
          if (!hasStoryStarted()) {
            this.game.events.emit("ftrman:confirm-story");
          } else {
            this.goToHouse();
          }
        },
      });
    }

    // TV cuma bisa dipakai kalau layarnya sudah menyala (setelah balik dari luar).
    if (hasWalkTalked()) {
      this.interactables.push({
        x: TV_X,
        radius: 34,
        hintY: TV_Y - 34,
        hint: makeHint(TV_X, TV_Y - 34),
        event: "ftrman:open-tv",
      });
    }

    // Popup TV ditutup dari React -> munculkan sub di bawah karakter.
    this.game.events.on("ftrman:tv-closed", this.showTvSubtitle, this);
    // Setelah konfirmasi New Game di pintu, React menyuruh masuk cerita.
    this.game.events.on("ftrman:story-start", this.goToHouse, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off("ftrman:tv-closed", this.showTvSubtitle, this);
      this.game.events.off("ftrman:story-start", this.goToHouse, this);
    });

    // --- Player side-view ---
    const startX = Phaser.Math.Clamp(
      this.spawnX,
      PLAYER_FRAME_W / 2 + 3,
      ROOM_W - PLAYER_FRAME_W / 2 - 3
    );
    this.shadow = this.add
      .image(startX, SHADOW_Y, "shadow")
      .setOrigin(0.5, 0)
      .setDepth(5);
    this.player = this.add
      .sprite(startX, PLAYER_Y, PLAYER_KEY_WALK_RIGHT, 0)
      .setDepth(6)
      .setOrigin(0.5, 1);

    // --- Input: A/D + panah kiri/kanan, E interact, SHIFT lari ---
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey("A", false);
    this.keyD = this.input.keyboard!.addKey("D", false);
    this.keyF = this.input.keyboard!.addKey("F", false);
    this.keyShift = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.SHIFT, false
    );
    // Phaser tetap bisa baca tombol, tapi tidak menahan tombolnya dari
    // kolom ketik Chrome (A/D/E harus bisa masuk ke kolom alamat).

    // --- Kamera: zoom 2x, ngikutin player, kamar lebih lebar dari layar ---
    this.cameras.main.setBounds(0, 0, ROOM_W, ROOM_H);
    this.cameras.main.setZoom(ZOOM);
    this.cameras.main.setRoundPixels(true);
    // Ikut horizontal doang; vertikal tetap biar lantai & tembok stabil
    this.cameras.main.startFollow(this.player, true, 0.09, 0);
    this.cameras.main.fadeIn(400, 0, 0, 0);
    this.cameras.main.centerOn(this.player.x, ROOM_H / 2);
  }

  update(_time: number, delta: number): void {
    // Peringatan "skip?" terbuka: tombol W/S/F dipakai di sana dulu.
    if (this.skipUi?.isOpen()) {
      this.skipUi.handleKeys();
      return;
    }
    // Dialog terbuka: karakter berhenti jalan, tidak bisa interact apa pun.
    // Klik / tekan key apa saja buat nutup (lihat closeDialog).
    if (this.dialog) {
      this.player.stop();
      this.player.anims.timeScale = 1;
      this.lastPuffAt = 0;
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
      this.shadow.x = this.player.x;
      return;
    }

    const left =
      this.cursors.left.isDown || this.keyA.isDown || touchInput.left;
    const right =
      this.cursors.right.isDown || this.keyD.isDown || touchInput.right;
    const moving = left !== right;
    // Lari sambil jalan (tombol Shift atau tombol sentuh LARI di HP)
    const running =
      moving &&
      (this.keyShift.isDown || (this.facingLeft ? touchInput.runLeft : touchInput.runRight));
    const speed = running ? 0.26 : 0.062; // px per ms
    updateFootsteps(moving, running);

    if (moving) this.facingLeft = left;
    if (moving) {
      // Posisi tujuan + clamp: kalau sudah mentok di tepi, posisi tidak berubah.
      const nextX = Phaser.Math.Clamp(
        this.player.x + (right ? speed : -speed) * delta,
        PLAYER_FRAME_W / 2 + 3,
        ROOM_W - PLAYER_FRAME_W / 2 - 3
      );
      const stepped = nextX !== this.player.x;
      this.player.x = nextX;

      if (stepped) {
        // Arah hadap dipilih dari spritesheet-nya sendiri, bukan flipX,
        // jadi animasi tidak pernah berbalik/muter di tengah siklus.
        const animKey = running
          ? left ? "run-left" : "run-right"
          : left ? "walk-left" : "walk-right";
        this.playerSheet = running
          ? left ? PLAYER_KEY_RUN_LEFT : PLAYER_KEY_RUN_RIGHT
          : left ? PLAYER_KEY_WALK_LEFT : PLAYER_KEY_WALK_RIGHT;
        // Ganti animasi hanya kalau animasinya beda, biar frame tidak reset.
        // `isPlaying` dicek juga: setelah berhenti, animasi lama dihentikan tapi
        // namanya masih tersimpan, jadi play() wajib dipanggil lagi.
        if (
          this.player.anims.currentAnim?.key !== animKey ||
          !this.player.anims.isPlaying
        ) {
          this.player.play(animKey);
        }
        this.player.anims.timeScale = 1;
      } else {
        // Mentok di tepi = tidak benar-benar bergerak: pakai pose berdiri.
        this.player.stop();
        this.player.anims.timeScale = 1;
        this.lastPuffAt = 0;
        this.playerSheet = this.facingLeft
          ? PLAYER_KEY_WALK_LEFT
          : PLAYER_KEY_WALK_RIGHT;
        this.player.setTexture(this.playerSheet, 0);
      }
      // Debu kecil ngepul di belakang kaki pas lari
      if (stepped && running && this.time.now - this.lastPuffAt > 90) {
        this.lastPuffAt = this.time.now;
        const back = right ? -8 : 8;
        const puff = this.add
          .image(this.player.x + back, FLOOR_Y - 1, "dust")
          .setDepth(5.5)
          .setTint(0xd9c3a0)
          .setScale(2)
          .setAlpha(0.45);
        this.tweens.add({
          targets: puff,
          x: puff.x + back,
          y: puff.y - 4,
          scale: 3.2,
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
      // Frame 0 (berdiri) dipakai sebagai pose idle, sesuai arah terakhir.
      // Sheet lari diganti sheet jalan dulu, supaya berhenti = berdiri biasa.
      this.playerSheet = this.facingLeft
        ? PLAYER_KEY_WALK_LEFT
        : PLAYER_KEY_WALK_RIGHT;
      this.player.setTexture(this.playerSheet, 0);
    }

    // Kamera nyusul lebih cepat pas lari biar gak ketinggalan (vertikal tetap)
    this.cameras.main.setLerp(running ? 0.14 : 0.09, 0);

    // Bayangan ngikutin kaki, mengecil pas lagi naik
    this.shadow.x = this.player.x;
    this.shadow.y = SHADOW_Y;

    // --- Cari objek terdekat lalu tampilkan hint & handle F ---
    const px = this.player.x;
    let nearest: Interactable | null = null;
    let bestDist = Infinity;
    for (const item of this.interactables) {
      const dist = Math.abs(px - item.x);
      if (dist < item.radius && dist < bestDist) {
        bestDist = dist;
        nearest = item;
      }
    }

    const float = Math.sin(this.time.now / 180) * 1.2;
    for (const item of this.interactables) {
      const active = item === nearest;
      item.hint.setVisible(active);
      if (active) {
        item.hint.y = item.hintY + float;
      }
    }

    if (
      nearest &&
      this.time.now >= this.interactBlockedUntil &&
      (Phaser.Input.Keyboard.JustDown(this.keyF) || touchInput.interactPressed)
    ) {
      touchInput.interactPressed = false;
      if (nearest.action) nearest.action();
      else if (nearest.event) this.game.events.emit(nearest.event);
    } else if (touchInput.interactPressed) {
      // Tombol interact ditekan tapi tidak ada objek di dekat: buang flag-nya
      // supaya tidak nyangkut ke frame berikutnya.
      touchInput.interactPressed = false;
    }
  }

  // Skala gambar berita supaya pas dengan layar TV.
  private fitTvNews(): void {
    const news = this.tvNews;
    if (!news) return;
    news.setScale(
      Math.min(TV_SCREEN_W / news.width, TV_SCREEN_H / news.height)
    );
  }

  // Ganti gambar berita sesuai bahasa aktif (dipanggil saat bahasa diubah).
  private refreshTvNews(): void {
    if (!this.tvNews) return;
    const key = t("tv-berita-id", "tv-berita-en");
    if (key === this.tvNews.texture.key) return;
    const apply = () => {
      if (!this.tvNews || !this.tvNews.active) return;
      this.tvNews.setTexture(key);
      this.fitTvNews();
    };
    if (this.textures.exists(key)) {
      apply();
      return;
    }
    // Belum pernah dimuat: ambil gambar bahasa itu dulu, baru pasang.
    this.load.image(key, tvNewsImagePath());
    this.load.once(`filecomplete-image-${key}`, apply);
    this.load.start();
  }

  // Dialog setelah popup TV ditutup: kotak besar + gambar karakter.
  private showTvSubtitle(): void {
    // Buka rute bis "malang city(story)" setelah berita ditonton.
    markMeteorNewsSeen();
    this.showDialogSequence([
      { speaker: "FTRMAN", text: t("wah malam ini ada hujan meteor?", "wow, there's a meteor shower tonight?"), portraitKey: "ftrman-action" },
    ]);
  }

  // Percakapan dengan kucing Jepri saat diinteract: Jepri duluan, lalu dibalas FTRMAN.
  // Obrolan ke-6 memunculkan dialog rahasia (Jepri bisa ngomong), lalu normal lagi.
  private showCatDialog(): void {
    jepriTalkCount += 1;
    if (jepriTalkCount >= JEPRI_SECRET_TALK) {
      jepriTalkCount = 0;
      this.showDialogSequence([
        { speaker: "jepri", text: "KENAPA SIH", portraitKey: "jepri-cat" },
        { speaker: "FTRMAN", text: "LAH...", portraitKey: "ftrman-action" },
        {
          speaker: "FTRMAN",
          text: t("bisa ngomong dia???", "it can talk???"),
          portraitKey: "ftrman-action",
        },
        { speaker: "jepri", text: ";-;", portraitKey: "jepri-cat" },
        { speaker: "jepri", text: t("ketahuan", "busted"), portraitKey: "jepri-cat" },
      ]);
      return;
    }
    this.showDialogSequence([
      { speaker: "jepri", text: "meow", portraitKey: "jepri-cat" },
      { speaker: "FTRMAN", text: "...", portraitKey: "ftrman-action" },
      { speaker: "FTRMAN", text: "miauw?", portraitKey: "ftrman-action" },
    ]);
  }

  // Tampilkan dialog satu baris dari antrian.
  private showDialogSequence(lines: DialogLine[]): void {
    this.dialogLines = lines;
    this.dialogIndex = 0;
    const line = lines[0];
    if (!line) return;
    this.showDialog(line);
  }

  // Lanjut ke baris dialog berikutnya, atau tutup kalau sudah habis.
  private advanceDialog(): void {
    // Masih mengetik: tekan pertama langsung menampilkan semua teks.
    if (this.dialogTyper && !this.dialogTyper.done) {
      this.dialogTyper.finish();
      return;
    }
    this.dialogIndex++;
    const line = this.dialogLines[this.dialogIndex];
    if (!line) {
      this.dialogLines = [];
      this.dialogIndex = 0;
      this.closeDialog();
      return;
    }
    this.showDialog(line);
  }

  // Kotak dialog gaya visual novel: gambar pembicara di luar kotak, di atas
  // tepi kiri atas, nama kecil persis di sampingnya, teks di dalam kotak.
  // Klik / tekan key apa saja buat lanjut atau nutup. Kotak nempel di layar
  // kamera, bukan di karakter.
  private showDialog(line: DialogLine): void {
    this.dialogTyper?.stop();
    this.dialogTyper = undefined;
    this.closeDialog(false);
    // Sembunyikan hint F selama dialog terbuka.
    for (const item of this.interactables) item.hint.setVisible(false);
    const view = this.cameras.main.worldView;
    const boxW = Math.min(view.width - 16, 260);
    const boxH = 52;
    const boxX = view.centerX - boxW / 2;
    const boxY = view.bottom - boxH - 8;

    // Panel hitam + border putih (tanpa sudut membulat, ikut pixel art).
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.9);
    panel.fillRect(boxX, boxY, boxW, boxH);
    panel.lineStyle(2, 0xffffff, 1);
    panel.strokeRect(boxX + 1, boxY + 1, boxW - 2, boxH - 2);

    // Gambar pembicara menempel langsung pada tepi atas kiri kotak dialog.
    // FTRMAN sekarang ditampilkan utuh tanpa dipotong sama sekali.
    // Untuk karakter lain gambar juga dipakai apa adanya dulu.
    const portraitX = boxX + 6;
    const isFtrman =
      line.portraitKey === "ftrman-action" || !line.portraitKey;
    // Kucing diturunkan sedikit lagi supaya kepalanya tidak terlalu tinggi
    // di atas kotak dialog.
    const portraitY = isFtrman
      ? boxY
      : line.portraitKey === "jepri-cat"
      ? boxY + 14
      : boxY + 4;
    const portrait = this.add.image(
      portraitX,
      portraitY,
      line.portraitKey ?? "ftrman-action"
    );
    portrait.setOrigin(0, 1); // sisi bawah gambar nempel di tepi atas kotak
    let portraitW = 44;
    let portraitH = 44;
    // Kucing mujaer.png melebar (3:2): pakai tinggi kecil, lebar ikut rasio.
    if (line.portraitKey === "jepri-cat") {
      portraitH = 40;
      portraitW = Math.round(portraitH * (portrait.width / portrait.height));
    }
    // FTRMAN utuh: tidak di-crop, rasio asli 1:1 dipertahankan (44x44).
    portrait.setDisplaySize(portraitW, portraitH);
    portrait.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);

    // Nama kecil persis di samping kanan gambar, tanpa kotak dan tanpa latar.
    const name = this.add
      .text(
        portraitX + portraitW + 4,
        boxY,
        line.speaker,
        {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "8px",
        fontStyle: "bold",
        color: "#ffffff",
                shadow: { offsetX: 1, offsetY: 1, color: "#000000", blur: 1, fill: true },
      })
      .setOrigin(0, 1)
      .setResolution(3);
    name.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);

    // Isi dialog di dalam kotak, mulai dari tepi kiri kotak.
    const body = this.add
      .text(boxX + 8, boxY + 10, "", {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "9px",
        color: "#ffffff",
        wordWrap: { width: boxW - 16 },
      })
      .setResolution(3);
    body.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);

    // Penanda lanjut di ujung kanan bawah kotak: panah ke bawah saja.
    const hint = this.add
      .text(boxX + boxW - 8, boxY + boxH - 6, "\u25bc", {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "10px",
        color: "#ffffff",
      })
      .setOrigin(1, 1)
      .setResolution(3);
    hint.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    hint.setVisible(false);

    // Teks muncul satu per satu; panah lanjut baru tampil setelah selesai.
    this.dialogTyper = typeText(this, body, line.text, {
      onDone: () => {
        hint.setVisible(true);
        this.tweens.add({
          targets: hint,
          alpha: 0.35,
          duration: 420,
          yoyo: true,
          repeat: -1,
        });
      },
    });

    // Area klik tak terlihat menutup seluruh panel (tutup kalau diklik),
    // plus zone layar penuh biar klik di mana saja juga nutup.
    const panelHit = this.add
      .zone(boxX + boxW / 2, boxY + boxH / 2, boxW, boxH)
      .setInteractive({ useHandCursor: true });
    const screenHit = this.add
      .zone(view.centerX, view.centerY, view.width, view.height)
      .setInteractive();

    // Tombol "skip" kecil di bawah kiri kotak dialog (semua dialog).
    this.skipUi?.destroy();
    this.skipUi = createSkipUi(this, {
      x: boxX + 6,
      y: boxY + boxH - 3,
      depth: 20,
      fontSize: 8,
      onSkip: () => this.closeDialog(),
    });

    this.dialog = this.add.container(0, 0, [
      panel,
      portrait,
      name,
      body,
      hint,
      panelHit,
      screenHit,
      ...this.skipUi.button,
    ]);
    this.dialog.setDepth(20);
    this.dialogOpenedAt = this.time.now;

    // Klik di mana saja buat lanjut ke baris berikutnya / tutup.
    const onPointer = () => this.advanceDialog();
    panelHit.on("pointerdown", onPointer);
    screenHit.on("pointerdown", onPointer);

    // Tutup kalau key apa saja ditekan (setelah jeda sebentar biar klik
    // tutup popup TV atau tombol F yang sama nggak langsung nembus nutup,
    // dan F yang membuka popup tidak ikut menutup). Tombol gerak A/D dan
    // panah kiri/kanan sengaja TIDAK menutup dan TIDAK menggerakkan karakter
    // selama dialog terbuka (update juga berhenti total saat dialog ada).
    const onKey = (event?: KeyboardEvent) => {
      if (event?.repeat) return; // tombol ditahan (auto-repeat) tidak menutup
      // Peringatan "skip?" terbuka: tombol tidak boleh menutup dialog.
      if (this.skipUi?.isOpen()) return;
      const code = event?.code ?? "";
      const key = (event?.key ?? "").toLowerCase();
      if (
        code === "KeyA" ||
        code === "KeyD" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        key === "a" ||
        key === "d" ||
        key === "arrowleft" ||
        key === "arrowright"
      ) {
        return;
      }
      if (this.time.now - this.dialogOpenedAt > 250) this.advanceDialog();
    };
    this.input.keyboard!.on("keydown", onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off("keydown", onKey);
    });
    // Simpan handler-nya supaya bisa dilepas saat dialog ditutup manual.
    this.dialog.setData("onKey", onKey);
  }

  // Tutup kotak dialog (kalau lagi terbuka).
  private closeDialog(clearQueue = true): void {
    this.dialogTyper?.stop();
    this.dialogTyper = undefined;
    this.skipUi?.destroy();
    this.skipUi = undefined;
    if (!this.dialog) return;
    if (clearQueue) {
      this.dialogLines = [];
      this.dialogIndex = 0;
    }
    const onKey = this.dialog.getData("onKey") as
      | ((...args: never[]) => void)
      | undefined;
    if (onKey) this.input.keyboard?.off("keydown", onKey);
    this.dialog.destroy();
    this.dialog = undefined;
    this.interactBlockedUntil = this.time.now + 500;
  }

  // Keluar lewat pintu: fade sebentar lalu pindah ke scene luar "House".
  private goToHouse(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => this.scene.start("House", { spawnX: 464 })
    );
  }
}

// Factory game: dipanggil dari React (client) begitu overlay dibuka.
// Mode player yang memuat simpanan membuka scene simpanannya duluan;
// mode lain (guest / game baru) selalu mulai dari kamar.
export const createFtrmanRoomGame = (
  parent: HTMLElement,
  startSceneKey?: string
): Phaser.Game => {
  const allScenes: Phaser.Types.Scenes.SceneType[] = [
    FtrmanRoomScene,
    new OutdoorScene(HOUSE_PLACE),
    new OutdoorScene(SAWAH_PLACE),
    new OutdoorScene(MALANG_PLACE),
    new OutdoorScene(TEMPAT_KOSONG_PLACE),
    MalangStoryScene,
    MalamStoryScene,
    LabScene,
    CityScene,
    SchoolScene,
    LorongScene,
  ];
  // Cari scene tujuan di daftar, lalu taruh di urutan pertama supaya
  // Phaser langsung membukanya. Key scene = nama kelas / key konstruktor.
  const keyOfScene = (s: Phaser.Types.Scenes.SceneType) =>
    typeof s === "function"
      ? s.name
      : (s as Phaser.Scene).sys?.settings?.key ?? s.constructor.name;
  let orderedScenes = allScenes;
  if (startSceneKey) {
    const found = allScenes.find((s) => keyOfScene(s) === startSceneKey);
    if (found) {
      orderedScenes = [
        found,
        ...allScenes.filter((s) => s !== found),
      ];
    }
  }
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_W,
    height: GAME_H,
    backgroundColor: "#101018",
    pixelArt: true, // NEAREST + crisp edges -> pixel art tajam
    input: {
      keyboard: {
        // Jangan cegah tombol apa pun: saat kolom alamat Chrome fokus,
        // huruf A/D/E harus masuk ke kolom itu, bukan ke game.
        capture: [],
        target: window,
      },
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: orderedScenes,
  });
};
