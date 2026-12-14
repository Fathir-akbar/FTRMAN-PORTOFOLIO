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
    return parsed.filter(
      (s) => s && typeof s.id === "string" && typeof s.name === "string" && s.progress
    );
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

// Semua simpanan, paling baru disimpan di atas.
export function listSaves(): SaveSlot[] {
  return readAll().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getSave(id: string): SaveSlot | null {
  return readAll().find((s) => s.id === id) ?? null;
}

// Nama simpanan pertama untuk cerita ini. Simpanan berikutnya memakai
// akhiran angka: "malam meteor 2", "malam meteor 3", dst.
const FIRST_SAVE_NAME = "malam meteor";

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
