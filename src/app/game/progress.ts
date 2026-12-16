// Progres cerita mini game: nilainya di luar scene supaya tidak hilang
// saat scene dibuat ulang.

// Pemain sudah menonton berita hujan meteor di TV kamar?
let meteorNewsSeen = false;

export const hasSeenMeteorNews = () => meteorNewsSeen;

export const markMeteorNewsSeen = () => {
  meteorNewsSeen = true;
};

// Fathir sudah mengajak ngobrol soal berita begitu pemain keluar rumah?
// Setelah percakapan itu, sapaan otomatis tidak diulang lagi.
let fathirNewsTalked = false;

export const hasFathirNewsTalked = () => fathirNewsTalked;

export const markFathirNewsTalked = () => {
  fathirNewsTalked = true;
};

// Pemain menerima ajakan Fathir (jawab "ayo!") untuk melihat berita hujan
// meteor di malang. Rute bis "malang city(story)" baru muncul setelah ini.
// Kalau pemain menolak, nilainya tetap false dan Fathir bertanya lagi nanti.
let fathirTripAccepted = false;

export const hasFathirTripAccepted = () => fathirTripAccepted;

export const markFathirTripAccepted = () => {
  fathirTripAccepted = true;
};

// Pemain sudah memilih jawaban "mau jalan jalan" saat ngobrol dengan Fathir?
// Berita di TV kamar baru muncul setelah pilihan itu diambil.
let walkTalked = false;

export const hasWalkTalked = () => walkTalked;

export const markWalkTalked = () => {
  walkTalked = true;
};

// Pemain sudah menonton bagian akhir cerita malam (meteor jatuh) dan
// pindah ke tempat kosong sementara? Dipakai supaya tempat kosong tetap
// terbuka saat simpanan dimuat, dan supaya cerita malam tidak diulang
// sebagai jalan keluar lagi.
let meteorFallen = false;

export const hasMeteorFallen = () => meteorFallen;

export const markMeteorFallen = () => {
  meteorFallen = true;
};

// Animasi FTRMAN bangun di tempat kosong sudah diputar? Disimpan bersama
// simpanan supaya simpanan yang dibuat sebelum meteor jatuh tetap memutar
// animasinya sekali saat ceritanya sampai di sana, dan tidak mengulang
// lagi setelah animasi selesai. Game baru (snapshot kosong) selalu
// mengulang animasinya dari awal.
let wakeUpShown = false;

export const hasWakeUpShown = () => wakeUpShown;

export const markWakeUpShown = () => {
  wakeUpShown = true;
};

// F4 (AI di dalam tubuh FTRMAN) sudah selesai memperkenalkan diri di
// tempat kosong? Setelah ini panel tujuan (objective) tampil terus, dan
// sesi berikutnya tidak mengulang percakapan pembuka.
let f4IntroDone = false;

export const hasF4IntroDone = () => f4IntroDone;

export const markF4IntroDone = () => {
  f4IntroDone = true;
};

// FTRMAN sudah mengambil pedang di tempat kosong (pedang dipegang saat
// jalan). Disimpan bersama simpanan supaya pedang tetap ada setelah
// game dimuat ulang.
let swordHeld = false;

export const hasSwordHeld = () => swordHeld;

export const markSwordHeld = () => {
  swordHeld = true;
};

// Zombie pertama di tempat kosong sudah dikalahkan? Setelah ini bar HP
// tampil terus dan zombie tidak muncul lagi.
let zombieDefeated = false;

export const hasZombieDefeated = () => zombieDefeated;

export const markZombieDefeated = () => {
  zombieDefeated = true;
};

// Zombie kedua (muncul setelah dialog zombie pertama) sudah dikalahkan?
let zombie2Defeated = false;

export const hasZombie2Defeated = () => zombie2Defeated;

export const markZombie2Defeated = () => {
  zombie2Defeated = true;
};

// Jumlah zombie tambahan (setelah zombie kedua) yang sudah dikalahkan.
let extraZombiesDefeated = 0;

export const getExtraZombiesDefeated = () => extraZombiesDefeated;

export const markExtraZombieDefeated = () => {
  extraZombiesDefeated += 1;
};

// ===== Snapshot untuk Save Game =====
// Semua flag cerita di atas dibungkus jadi satu bentuk polos supaya bisa
// disimpan ke localStorage (lihat saveData.ts), lalu dipasang lagi saat
// simpanan dimuat. Guest tidak pernah membaca/menulis ini.

export type ProgressSnapshot = {
  meteorNewsSeen: boolean;
  fathirNewsTalked: boolean;
  fathirTripAccepted: boolean;
  walkTalked: boolean;
  meteorFallen: boolean;
  wakeUpShown: boolean;
  f4IntroDone: boolean;
  swordHeld: boolean;
  zombieDefeated: boolean;
  zombie2Defeated: boolean;
  extraZombiesDefeated: number;
};

export const freshProgress = (): ProgressSnapshot => ({
  meteorNewsSeen: false,
  fathirNewsTalked: false,
  fathirTripAccepted: false,
  walkTalked: false,
  meteorFallen: false,
  wakeUpShown: false,
  f4IntroDone: false,
  swordHeld: false,
  zombieDefeated: false,
  zombie2Defeated: false,
  extraZombiesDefeated: 0,
});

export const snapshotProgress = (): ProgressSnapshot => ({
  meteorNewsSeen,
  fathirNewsTalked,
  fathirTripAccepted,
  walkTalked,
  meteorFallen,
  wakeUpShown,
  f4IntroDone,
  swordHeld,
  zombieDefeated,
  zombie2Defeated,
  extraZombiesDefeated,
});

// Pasang simpanan ke flag yang sedang berjalan. Game baru selalu mulai
// dari snapshot kosong, jadi pasang snapshot kosong = reset total.
export const applyProgress = (snap: ProgressSnapshot) => {
  meteorNewsSeen = !!snap.meteorNewsSeen;
  fathirNewsTalked = !!snap.fathirNewsTalked;
  fathirTripAccepted = !!snap.fathirTripAccepted;
  walkTalked = !!snap.walkTalked;
  meteorFallen = !!snap.meteorFallen;
  wakeUpShown = !!snap.wakeUpShown;
  f4IntroDone = !!snap.f4IntroDone;
  swordHeld = !!snap.swordHeld;
  zombieDefeated = !!snap.zombieDefeated;
  zombie2Defeated = !!snap.zombie2Defeated;
  extraZombiesDefeated = Number(snap.extraZombiesDefeated) || 0;
};

// Kertas save sudah dipakai sekali di sesi ini? Dipakai scene luar supaya
// kertas melayang tidak muncul dua kali setelah disimpan.
let paperUsed = false;

export const hasPaperUsed = () => paperUsed;

export const markPaperUsed = () => {
  paperUsed = true;
};

export const resetPaperUsed = () => {
  paperUsed = false;
};

// Kertas save kedua (di TempatKosong, "di mana ini?") sudah dipakai buat
// menyimpan di sesi ini? Terpisah dari kertas pertama supaya keduanya
// bisa muncul. Dipakai ulang tiap sesi game baru.
let paper2Used = false;

export const hasPaper2Used = () => paper2Used;

export const markPaper2Used = () => {
  paper2Used = true;
};

export const resetPaper2Used = () => {
  paper2Used = false;
};
