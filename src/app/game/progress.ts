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

// ===== Snapshot untuk Save Game =====
// Semua flag cerita di atas dibungkus jadi satu bentuk polos supaya bisa
// disimpan ke localStorage (lihat saveData.ts), lalu dipasang lagi saat
// simpanan dimuat. Guest tidak pernah membaca/menulis ini.

export type ProgressSnapshot = {
  meteorNewsSeen: boolean;
  fathirNewsTalked: boolean;
  fathirTripAccepted: boolean;
  walkTalked: boolean;
};

export const freshProgress = (): ProgressSnapshot => ({
  meteorNewsSeen: false,
  fathirNewsTalked: false,
  fathirTripAccepted: false,
  walkTalked: false,
});

export const snapshotProgress = (): ProgressSnapshot => ({
  meteorNewsSeen,
  fathirNewsTalked,
  fathirTripAccepted,
  walkTalked,
});

// Pasang simpanan ke flag yang sedang berjalan. Game baru selalu mulai
// dari snapshot kosong, jadi pasang snapshot kosong = reset total.
export const applyProgress = (snap: ProgressSnapshot) => {
  meteorNewsSeen = !!snap.meteorNewsSeen;
  fathirNewsTalked = !!snap.fathirNewsTalked;
  fathirTripAccepted = !!snap.fathirTripAccepted;
  walkTalked = !!snap.walkTalked;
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
