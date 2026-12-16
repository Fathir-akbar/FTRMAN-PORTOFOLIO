from PIL import Image
from collections import deque

# Sumber: public/images/ftrmansword.png (600x400).
# Isinya 4 baris x 6 pose: jalan, lari, tebas, mati. Label teks di kolom
# kiri tiap baris dibuang. Hasil: public/images/ftrman-sword-sheet.png
# (6 kolom x 4 baris, tiap sel 140x140, kaki menempel di dasar sel).
SRC = 'public/images/ftrmansword.png'
OUT = 'public/images/ftrman-sword-sheet.png'
CELL_W = 140
CELL_H = 140
SCALE = 1.3
ROWS = 4
COLS = 6


def row_components(img, y0, y1, x_min):
    a = img.convert('RGBA')
    px = a.load()
    w = a.width
    hh = y1 - y0
    nz = [[False] * w for _ in range(hh)]
    for y in range(y0, y1):
        for x in range(x_min, w):
            if px[x, y][3] > 20:
                nz[y - y0][x] = True
    seen = [[False] * w for _ in range(hh)]
    comps = []
    for y in range(hh):
        for x in range(x_min, w):
            if nz[y][x] and not seen[y][x]:
                q = deque([(y, x)])
                seen[y][x] = True
                pts = []
                while q:
                    cy, cx = q.popleft()
                    pts.append((cx, cy + y0))
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            ny, nx = cy + dy, cx + dx
                            if 0 <= ny < hh and 0 <= nx < w and nz[ny][nx] and not seen[ny][nx]:
                                seen[ny][nx] = True
                                q.append((ny, nx))
                if len(pts) > 500:
                    xs = [p[0] for p in pts]
                    ys = [p[1] for p in pts]
                    comps.append({
                        'pts': pts,
                        'x0': min(xs), 'x1': max(xs),
                        'y0': min(ys), 'y1': max(ys),
                    })
    comps.sort(key=lambda c: c['x0'])
    return comps


def place(canvas, src, comp):
    x0, x1 = comp['x0'], comp['x1']
    y0, y1 = comp['y0'], comp['y1']
    crop = Image.new('RGBA', (x1 - x0 + 1, y1 - y0 + 1), (0, 0, 0, 0))
    sp = src.load()
    op = crop.load()
    for (x, y) in comp['pts']:
        op[x - x0, y - y0] = sp[x, y]
    if SCALE != 1.0:
        crop = crop.resize(
            (max(1, round(crop.width * SCALE)), max(1, round(crop.height * SCALE))),
            Image.LANCZOS,
        )
    cx = round((CELL_W - crop.width) / 2)
    cy = CELL_H - crop.height
    canvas.alpha_composite(crop, (max(0, cx), max(0, cy)))


src = Image.open(SRC).convert('RGBA')
row_h = src.height // ROWS
sheet = Image.new('RGBA', (CELL_W * COLS, CELL_H * ROWS), (0, 0, 0, 0))
counts = []

for r in range(ROWS):
    comps = row_components(src, r * row_h, (r + 1) * row_h, 80)
    if r == 3:
        # Baris mati: pose berbaring tingginya kecil, cukup saring dari
        # serpihan kecil saja.
        full = [c for c in comps if len(c['pts']) > 1000]
    else:
        full = [c for c in comps if (c['y1'] - c['y0']) > 35]
    comps = full[:COLS]
    counts.append(len(comps))
    for i, comp in enumerate(comps):
        cell = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
        place(cell, src, comp)
        sheet.alpha_composite(cell, (i * CELL_W, r * CELL_H))

sheet.save(OUT)
print('rows (walk, run, swing, death):', counts)
print('sheet', sheet.size)
