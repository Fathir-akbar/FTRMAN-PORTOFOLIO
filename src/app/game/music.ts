// Backsong mini game FTRMAN. Satu lagu latar yang berganti mengikuti scene:
// - Di dalam kamar: sweet_cafe
// - Di luar kamar (termasuk kota, sekolah, dan lorong): boba_date
// - Scene cerita malam sampai sebelum FTRMAN menunjuk meteor: sunflower

export type MusicTrack = "sweet" | "boba" | "sunflower";

const TRACK_PATHS: Record<MusicTrack, string> = {
  sweet: "/audio/sweet_cafe_spotdown.org.mp3",
  boba: "/audio/boba_date_spotdown.org.mp3",
  sunflower: "/audio/sunflower_spotdown.org.mp3",
};

let audio: HTMLAudioElement | null = null;
let wanted: MusicTrack | null = null;
// Opening/disclaimer masih tampil: jangan putar lagu latar dulu.
let blocked = false;
// Game di-minimize/disembunyikan: lagu latar berhenti sementara.
let paused = false;

function resume(): void {
  if (!audio || !wanted || blocked || paused) return;
  audio.play().catch(() => {});
}

export function playMusic(track: MusicTrack): void {
  if (wanted === track && audio) {
    resume();
    return;
  }
  wanted = track;
  if (audio) {
    audio.pause();
    audio = null;
  }
  if (typeof Audio === "undefined") return;
  const el = new Audio(TRACK_PATHS[track]);
  el.loop = true;
  el.volume = 0.5;
  audio = el;
  resume();
}

// Lagu latar sesuai scene aktif.
export function playSceneMusic(sceneKey: string): void {
  if (sceneKey === "FtrmanRoom") playMusic("sweet");
  else if (sceneKey === "MalangStory" || sceneKey === "MalamStory")
    playMusic("sunflower");
  else playMusic("boba");
}

export function stopMusic(): void {
  wanted = null;
  if (audio) {
    audio.pause();
    audio.currentTime = 0;
    audio = null;
  }
}

export function setMusicBlocked(value: boolean): void {
  blocked = value;
  if (blocked) audio?.pause();
  else resume();
}

export function setMusicPaused(value: boolean): void {
  paused = value;
  if (paused) audio?.pause();
  else resume();
}
