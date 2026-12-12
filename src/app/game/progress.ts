// Progres cerita mini game: nilainya di luar scene supaya tidak hilang
// saat scene dibuat ulang.

// Pemain sudah menonton berita hujan meteor di TV kamar?
let meteorNewsSeen = false;

export const hasSeenMeteorNews = () => meteorNewsSeen;

export const markMeteorNewsSeen = () => {
  meteorNewsSeen = true;
};
