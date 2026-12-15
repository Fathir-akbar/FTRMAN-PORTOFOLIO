from PIL import Image
from collections import deque

CELL_W = 120
CELL_H = 125


def components(img, y0, y1):
    """Connected components of non-white pixels in a row band."""
    a = img.convert('RGBA')
    px = a.load()
    w, h = a.size
    nz = [[False] * w for _ in range(y1 - y0 + 1)]
    for y in range(y0, y1 + 1):
        for x in range(w):
            r, g, b, al = px[x, y]
            if al > 20:
                nz[y - y0][x] = True
    hh = y1 - y0 + 1
    seen = [[False] * w for _ in range(hh)]
    comps = []
    for y in range(hh):
        for x in range(w):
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
                if len(pts) > 8:
                    xs = [p[0] for p in pts]
                    ys = [p[1] for p in pts]
                    comps.append({'pts': pts, 'x0': min(xs), 'x1': max(xs), 'y0': min(ys), 'y1': max(ys), 'n': len(pts)})
    comps.sort(key=lambda c: c['x0'])
    return comps


def union_comp(frame):
    """Crop a frame from its own pixels only (alpha 0 outside)."""
    src = frame['src']
    pts = set()
    for c in frame['comps']:
        pts.update(c['pts'])
    x0, x1 = frame['box'][0], frame['box'][2]
    y0, y1 = frame['box'][1], frame['box'][3]
    out = Image.new('RGBA', (x1 - x0 + 1, y1 - y0 + 1), (0, 0, 0, 0))
    sp = src.load()
    op = out.load()
    for (x, y) in pts:
        if x0 <= x <= x1 and y0 <= y <= y1:
            r, g, b, al = sp[x, y]
            # latar gambar sudah transparan (dihapus manual), jadi cukup
            # salin piksel yang terlihat saja.
            if al > 0:
                op[x - x0, y - y0] = (r, g, b, al)
    return out


def place(canvas, frame, scale=1.0):
    crop = union_comp(frame)
    if scale != 1.0:
        crop = crop.resize((max(1, round(crop.width * scale)), max(1, round(crop.height * scale))), Image.LANCZOS)
    # kaki (bawah) menempel di dasar sel, tengah horizontal
    cx = round((CELL_W - crop.width) / 2)
    cy = CELL_H - crop.height
    canvas.alpha_composite(crop, (max(0, cx), max(0, cy)))


def group(comps, frames):
    """frames: list of lists of comp indices"""
    return frames


# --- ftrman-sword.png: walk (6), attack (6), death (6) ---------------------
src = Image.open('public/images/ftrman-sword.png').convert('RGBA')

walk_comps = [c for c in components(src, 8, 128) if c['n'] > 500 and c['y1'] - c['y0'] > 35]
attack_comps = components(src, 130, 260)
death_comps = components(src, 270, 392)

# attack: komponen sesuai urutan x; label ada di kiri atas (tingginya kecil).
atk_sorted = sorted(attack_comps, key=lambda c: c['x0'])
atk_sorted = [c for c in atk_sorted if c['n'] > 500 and c['y1'] - c['y0'] > 35]
# 6 frame berurutan; busur tebasan sudah menyatu dengan badan di frame 4.
atk_frames = [{'src': src, 'comps': [c]} for c in atk_sorted[:6]]

death_clean = [c for c in death_comps if c['x0'] > 60 and c['n'] > 500]
death_clean.sort(key=lambda c: c['x0'])
walk_clean = sorted(walk_comps, key=lambda c: c['x0'])

rows = [walk_clean, None, death_clean]
sheet = Image.new('RGBA', (CELL_W * 6, CELL_H * 3), (0, 0, 0, 0))


def set_box(frame):
    xs0 = min(c['x0'] for c in frame['comps'])
    xs1 = max(c['x1'] for c in frame['comps'])
    ys0 = min(c['y0'] for c in frame['comps'])
    ys1 = max(c['y1'] for c in frame['comps'])
    frame['box'] = (xs0, ys0, xs1, ys1)
    return frame


for i, c in enumerate(walk_clean):
    place(sheet, set_box({'src': src, 'comps': [c]}), 1.0)
for i, f in enumerate(atk_frames):
    place(sheet, set_box(f), 1.0)
for i, c in enumerate(death_clean):
    place(sheet, set_box({'src': src, 'comps': [c]}), 1.0)

# taruh tiap frame di selnya (place() sudah menaruh di 0,0; ulangi per sel)
sheet = Image.new('RGBA', (CELL_W * 6, CELL_H * 3), (0, 0, 0, 0))
for r, frames in enumerate([
    [set_box({'src': src, 'comps': [c]}) for c in walk_clean],
    [set_box(f) for f in atk_frames],
    [set_box({'src': src, 'comps': [c]}) for c in death_clean],
]):
    for i, f in enumerate(frames):
        cell = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
        place(cell, f, 1.0)
        sheet.alpha_composite(cell, (i * CELL_W, r * CELL_H))
sheet.save('public/images/ftrman-sword-sheet.png')

# --- ftrman-sword-run.png: 6 frame lari -----------------------------------
run_src = Image.open('public/images/ftrman-sword-run.png').convert('RGBA')
run_comps = [c for c in components(run_src, 0, 96) if c['n'] > 500 and c['y1'] - c['y0'] > 35]
run_comps.sort(key=lambda c: c['x0'])
run_sheet = Image.new('RGBA', (CELL_W * 6, CELL_H), (0, 0, 0, 0))
for i, c in enumerate(run_comps):
    cell = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
    place(cell, set_box({'src': run_src, 'comps': [c]}), 1.22)
    run_sheet.alpha_composite(cell, (i * CELL_W, 0))
run_sheet.save('public/images/ftrman-sword-run-sheet.png')

print('walk', len(walk_clean), 'attack', len(atk_frames), 'death', len(death_clean), 'run', len(run_comps))
print('sheet', sheet.size, 'run sheet', run_sheet.size)
