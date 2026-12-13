const sharp = require('sharp');
const path = require('path');

const SRC = 'C:/Users/FATHIR/Downloads/npc-sekolah.png';
const DST = 'C:/Users/FATHIR/Documents/project/FTRMAN PORTOFOLIO/public/images/npc-sekolah.png';

const FRAME_W = 384, FRAME_H = 512, COLS = 4, ROWS = 2;

async function main() {
  const img = sharp(SRC).ensureAlpha();
  const meta = await img.metadata();
  console.log('src', meta.width, meta.height);

  // Build list of reprocessed frame buffers (each FRAME_W x FRAME_H).
  const frames = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const left = c * FRAME_W;
      const top = r * FRAME_H;
      // Extract frame
      const frameBuf = await sharp(SRC).ensureAlpha()
        .extract({ left, top, width: FRAME_W, height: FRAME_H })
        .png().toBuffer();
      // Trim transparent borders
      const trimmed = sharp(frameBuf).trim({ threshold: 10 });
      const tMeta = await trimmed.metadata();
      const tBuf = await trimmed.png().toBuffer();
      const contentW = tMeta.width;
      const contentH = tMeta.height;
      // trimOffset from sharp metadata? sharp trim stores offset in the image info during toBuffer? 
      // We'll compute bbox ourselves to be safe.
      // Recompute bbox from frameBuf to know original content position.
      const raw = await sharp(frameBuf).ensureAlpha().raw().toBuffer();
      let minX = FRAME_W, maxX = 0, minY = FRAME_H, maxY = 0;
      for (let y = 0; y < FRAME_H; y++) {
        for (let x = 0; x < FRAME_W; x++) {
          const i = (y * FRAME_W + x) * 4;
          if (raw[i + 3] >= 10) {
            minX = Math.min(minX, x); maxX = Math.max(maxX, x);
            minY = Math.min(minY, y); maxY = Math.max(maxY, y);
          }
        }
      }
      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;
      // New position: center horizontally, bottom-align vertically.
      const newLeft = Math.round((FRAME_W - cw) / 2);
      const newTop = FRAME_H - ch;
      // Crop content from frameBuf
      const contentBuf = await sharp(frameBuf).ensureAlpha()
        .extract({ left: minX, top: minY, width: cw, height: ch })
        .png().toBuffer();
      // Create blank canvas and composite
      const canvas = await sharp({
        create: { width: FRAME_W, height: FRAME_H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
      }).png().toBuffer();
      const outFrame = await sharp(canvas)
        .composite([{ input: contentBuf, left: newLeft, top: newTop }])
        .png().toBuffer();
      frames.push(outFrame);
      console.log(`frame ${r},${c}: content ${cw}x${ch} at (${minX},${minY}) -> new (${newLeft},${newTop})`);
    }
  }

  // Assemble into full sheet
  const composites = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      composites.push({
        input: frames[r * COLS + c],
        left: c * FRAME_W,
        top: r * FRAME_H,
      });
    }
  }
  const full = await sharp({
    create: { width: FRAME_W * COLS, height: FRAME_H * ROWS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
  }).composite(composites).png().toBuffer();

  await sharp(full).png().toFile(DST);
  console.log('written', DST);
}

main().catch(e => { console.error(e); process.exit(1); });
