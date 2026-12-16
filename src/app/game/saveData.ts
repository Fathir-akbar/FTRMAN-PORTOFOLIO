// Simpanan game (Save Game) + mode main sesi ini.
//
// Mode "player" = bisa pakai Save Game (kertas melayang setelah mengobrol
// dengan Fathir). Mode "guest" = cuma lihat portofolio, tanpa simpanan.
// Mode disimpan di memori saja: tiap halaman dimuat ulang mulai dari
// pilihan di popup halaman utama lagi.
//
// Isi simpanan disimpan di localStorage browser ini saja (bukan server),
// satu simpanan = satu slot bernama, bisa banyak slot.

import type { ProgressSnapshot } from "./progress";

export type GameMode = "guest" | "player";

let currentMode: GameMode = "guest";

export const setGameMode = (mode: GameMode) => {
  currentMode = mode;
};

export const getGameMode = (): GameMode => currentMode;

export const isPlayerMode = () => currentMode === "player";

// Scene tujuan saat game pertama dibuka (hasil "Mainkan" simpanan).
// Factory Phaser membacanya untuk menaruh scene tujuan di urutan pertama;
// OutdoorScene membacanya di init() untuk posisi spawn pemain.
let pendingStart: { scene: string; spawnX?: number } | null = null;

export const setPendingStart = (start: { scene: string; spawnX?: number } | null) => {
  pendingStart = start;
};

// Ambil spawn tersimpan untuk scene ini (dan kosongkan, supaya tidak
// terpakai dua kali). Scene lain tidak terpengaruh.
export const consumePendingSpawn = (sceneKey: string): number | undefined => {
  if (!pendingStart || pendingStart.scene !== sceneKey) return undefined;
  const spawnX = pendingStart.spawnX;
  pendingStart = null;
  return spawnX;
};

export type SaveSlot = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  scene: string;
  spawnX?: number;
  progress: ProgressSnapshot;
};

const STORAGE_KEY = "ftrman-saves-v1";

function readAll(): SaveSlot[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SaveSlot[];
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (s) => s && typeof s.id === "string" && typeof s.name === "string" && s.progress
    );
    // Simpanan kedua lama dibuat otomatis di akhir animasi bangun,
    // sebelum pemain menekan Simpan di kertas. Hapus simpanan lama itu
    // sekali jalan. Simpanan yang benar dibuat dari kertas kedua memakai
    // spawnX 280 (PAPER2_X di OutdoorScene), jadi tidak ikut terhapus.
    const cleaned = valid.filter(
      (s) =>
        !(
          s.name === SECOND_SAVE_NAME &&
          s.scene === "TempatKosong" &&
          s.spawnX !== 280
        )
    );
    if (cleaned.length !== valid.length) writeAll(cleaned);
    return cleaned;
  } catch {
    return [];
  }
}

function writeAll(slots: SaveSlot[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
  } catch {
    // Penyimpanan penuh/tidak tersedia: simpanan sesi ini saja yang jalan.
  }
}

// Semua simpanan, paling baru disimpan di atas. Simpanan pertama
// ("malam meteor", slot pertama yang pernah dibuat) selalu tetap tampil
// di posisi paling atas, walau simpanan ke-2, ke-3, dan seterusnya ada.
// Ini janji tampilannya: simpanan pertama tidak hilang dan tidak tenggelam.
export function listSaves(): SaveSlot[] {
  const slots = readAll();
  const first = slots.find((s) => s.name === FIRST_SAVE_NAME);
  const rest = slots
    .filter((s) => s !== first)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return first ? [first, ...rest] : rest;
}

export function getSave(id: string): SaveSlot | null {
  return readAll().find((s) => s.id === id) ?? null;
}

// Nama simpanan pertama untuk cerita ini. Simpanan berikutnya memakai
// akhiran angka: "malam meteor 2", "malam meteor 3", dst.
export const FIRST_SAVE_NAME = "malam meteor";

export function nextSaveName(): string {
  const names = new Set(readAll().map((s) => s.name));
  if (!names.has(FIRST_SAVE_NAME)) return FIRST_SAVE_NAME;
  let n = 2;
  while (names.has(`${FIRST_SAVE_NAME} ${n}`)) n++;
  return `${FIRST_SAVE_NAME} ${n}`;
}

// Simpan baru. Mengembalikan simpanan yang dibuat.
export function createSave(
  name: string,
  scene: string,
  spawnX: number | undefined,
  progress: ProgressSnapshot
): SaveSlot {
  const now = Date.now();
  const slot: SaveSlot = {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim() || nextSaveName(),
    createdAt: now,
    updatedAt: now,
    scene,
    spawnX,
    progress,
  };
  writeAll([slot, ...readAll()]);
  return slot;
}

// Timpa simpanan lama dengan keadaan terbaru (nama tetap, waktu diperbarui).
export function overwriteSave(
  id: string,
  scene: string,
  spawnX: number | undefined,
  progress: ProgressSnapshot
): SaveSlot | null {
  const slots = readAll();
  const index = slots.findIndex((s) => s.id === id);
  if (index < 0) return null;
  slots[index] = {
    ...slots[index],
    updatedAt: Date.now(),
    scene,
    spawnX,
    progress,
  };
  writeAll(slots);
  return slots[index];
}

export function deleteSave(id: string): void {
  writeAll(readAll().filter((s) => s.id !== id));
}

// Judul simpanan kedua (di titik bangun frame 8). Tetap nama ini saja;
// kalau sudah ada, slot itulah yang ditimpa — tidak dibuat simpanan baru.
export const SECOND_SAVE_NAME = "di mana ini?";

// Cari simpanan dengan nama persis ini (kalau ada).
export function getSaveByName(name: string): SaveSlot | null {
  return readAll().find((s) => s.name === name) ?? null;
}

// Buat simpanan dengan nama tetap, atau timpa simpanan bernama itu bila
// sudah ada. Dipakai simpanan kedua "di mana ini?" supaya tidak menumpuk
// tiap kali titik frame 8 dilewati lagi. Simpanan lain tidak disentuh.
export function upsertNamedSave(
  name: string,
  scene: string,
  spawnX: number | undefined,
  progress: ProgressSnapshot
): SaveSlot {
  const existing = getSaveByName(name);
  if (existing) {
    const updated = overwriteSave(existing.id, scene, spawnX, progress);
    if (updated) return updated;
  }
  return createSave(name, scene, spawnX, progress);
}
