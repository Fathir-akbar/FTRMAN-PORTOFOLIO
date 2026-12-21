// Bentuk "genie" ala macOS: jendela penuh memanjang/menyempit dari ikon yang diklik.
// Semua koordinat dalam ruang lokal jendela (0,0 = pojok kiri atas jendela).
// t = 1 berarti jendela penuh, t = 0 berarti sudah mengecil di ikon asal.

const ICON_W = 26;
const ICON_H = 16;
const ICON_RADIUS = 7;
const WIN_RADIUS = 15;

type Point = { x: number; y: number };

export function geniePath(
  width: number,
  height: number,
  originX: number,
  originY: number,
  t: number
): string {
  const e = Math.max(0, Math.min(1, t));
  const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
  const mix = (a: Point, b: Point, f: number): Point => ({
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
  });

  const iw = ICON_W / 2;
  const ih = ICON_H / 2;

  // Sisi atas bergerak lebih dulu, sisi bawah menyusul: bentuk corong melengkung.
  const topT = 1 - Math.pow(1 - e, 1.3);
  const botT = Math.pow(e, 1.3);

  const topY = lerp(originY - ih, 0, topT);
  const botY = lerp(originY + ih, height, botT);

  const tl: Point = { x: lerp(originX - iw, 0, topT), y: topY };
  const tr: Point = { x: lerp(originX + iw, width, topT), y: topY };
  const br: Point = { x: lerp(originX + iw, width, botT), y: botY };
  const bl: Point = { x: lerp(originX - iw, 0, botT), y: botY };

  const unit = (a: Point, b: Point): Point => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  };
  const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
  const along = (p: Point, dir: Point, d: number): Point => ({
    x: p.x + dir.x * d,
    y: p.y + dir.y * d,
  });

  const topDir = unit(tl, tr);
  const rightDir = unit(tr, br);
  const bottomDir = unit(br, bl);
  const leftDir = unit(bl, tl);

  // Sudut membulat: radius kecil di ikon, membesar ke radius jendela.
  const minEdge = Math.min(
    dist(tl, tr),
    dist(tr, br),
    dist(br, bl),
    dist(bl, tl)
  );
  const radius = Math.min(
    lerp(ICON_RADIUS, WIN_RADIUS, e),
    Math.max(0, minEdge * 0.42)
  );

  const exitTL = along(tl, topDir, radius);
  const entryTR = along(tr, topDir, -radius);
  const exitTR = along(tr, rightDir, radius);
  const entryBR = along(br, rightDir, -radius);
  const exitBR = along(br, bottomDir, radius);
  const entryBL = along(bl, bottomDir, -radius);
  const exitBL = along(bl, leftDir, radius);
  const entryTL = along(tl, leftDir, -radius);

  // Sisi kiri & kanan melengkung ke arah ikon asal (efek corong genie).
  const bend = 0.5 * (1 - e);
  const pull = (p: Point): Point => ({
    x: p.x + (originX - p.x) * bend,
    y: p.y,
  });

  const r1 = pull(mix(tr, br, 0.33));
  const r2 = pull(mix(tr, br, 0.67));
  const l1 = pull(mix(bl, tl, 0.33));
  const l2 = pull(mix(bl, tl, 0.67));

  const p = (point: Point) => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;

  return [
    `M ${p(exitTL)}`,
    `L ${p(entryTR)}`,
    `Q ${p(tr)} ${p(exitTR)}`,
    `C ${p(r1)}, ${p(r2)}, ${p(entryBR)}`,
    `Q ${p(br)} ${p(exitBR)}`,
    `L ${p(entryBL)}`,
    `Q ${p(bl)} ${p(exitBL)}`,
    `C ${p(l1)}, ${p(l2)}, ${p(entryTL)}`,
    `Q ${p(tl)} ${p(exitTL)}`,
    "Z",
  ].join(" ");
}

export type GenieOrigin = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export function rectToOrigin(rect: DOMRect): GenieOrigin {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

export type GenieGeometry = {
  width: number;
  height: number;
  dockX: number;
  dockY: number;
};

export function readGenieGeometry(
  el: HTMLElement,
  appId: string,
  origin?: GenieOrigin | null
): GenieGeometry {
  const winRect = el.getBoundingClientRect();
  let originRect: GenieOrigin | null = origin ?? null;
  if (!originRect) {
    // Tanpa asal yang tercatat (mis. dibuka dari Menu Bar/Spotlight/Widget),
    // pakai ikon Dock aplikasi sebagai titik asal.
    const dockIcon = document.querySelector<HTMLElement>(
      `.os-dock-item[data-app="${appId}"]`
    );
    if (dockIcon) originRect = rectToOrigin(dockIcon.getBoundingClientRect());
  }
  return {
    width: winRect.width,
    height: winRect.height,
    dockX: originRect
      ? originRect.left + originRect.width / 2 - winRect.left
      : winRect.width / 2,
    dockY: originRect
      ? originRect.top + originRect.height / 2 - winRect.top
      : winRect.height + 30,
  };
}
