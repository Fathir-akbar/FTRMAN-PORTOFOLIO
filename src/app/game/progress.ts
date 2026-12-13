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
