// Suara langkah kaki pemain (jalan & lari), disintesis dengan Web Audio
// jadi tidak butuh file audio. Dipanggil tiap frame dari scene:
// updateFootsteps(moving, running). Waktu langkah dihitung dari jam
// (performance.now), bukan dari frame animasi, jadi suara tetap keluar
// walau pemain jalan/lari tidak beraturan.

let ctx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let nextStepAt = 0;
let lastMoving = false;

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    const len = Math.floor(ctx.sampleRate * 0.25);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function playStep(ac: AudioContext, running: boolean) {
  if (!noiseBuffer) return;
  const now = ac.currentTime;

  // Lapisan utama: desis sepatu (noise yang difilter bandpass).
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = running
    ? 720 + Math.random() * 360
    : 380 + Math.random() * 180;
  filter.Q.value = running ? 0.9 : 0.7;
  const gain = ac.createGain();
  const peak = running ? 0.32 : 0.2;
  const dur = running ? 0.065 : 0.085;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(now);
  src.stop(now + dur + 0.02);

  // Lapisan bawah: hentakan kaki (nada rendah pendek).
  const thump = ac.createOscillator();
  thump.type = "sine";
  thump.frequency.setValueAtTime(running ? 150 : 110, now);
  thump.frequency.exponentialRampToValueAtTime(55, now + 0.06);
  const thumpGain = ac.createGain();
  thumpGain.gain.setValueAtTime(0.0001, now);
  thumpGain.gain.linearRampToValueAtTime(running ? 0.16 : 0.09, now + 0.006);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
  thump.connect(thumpGain).connect(ac.destination);
  thump.start(now);
  thump.stop(now + 0.1);
}

export function updateFootsteps(moving: boolean, running: boolean): void {
  if (!moving) {
    lastMoving = false;
    nextStepAt = 0;
    return;
  }
  const ac = ensureContext();
  if (!ac) return;
  const nowMs = performance.now();
  const interval = running ? 220 : 360;
  if (!lastMoving) {
    lastMoving = true;
    nextStepAt = 0; // langkah pertama langsung berbunyi
  }
  if (nowMs >= nextStepAt) {
    playStep(ac, running);
    nextStepAt = nowMs + interval;
  }
}
