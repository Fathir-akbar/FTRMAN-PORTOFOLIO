from PIL import Image
import numpy as np

im = Image.open('public/images/hero-sheet.png').convert('RGB')
# wipe the "WALK"/"RUN" labels so they never end up in a frame
px = im.load()
for y in range(0, 650):
    for x in range(0, 145):
        px[x, y] = (255, 255, 255)
a = np.asarray(im).astype(int)
h, w, _ = a.shape
nz = (a.sum(axis=2) < 720)

sub = nz[660:905]
colsum = sub.sum(axis=0)
segs = []
s = None
for x in range(w):
    if colsum[x] > 0 and s is None:
        s = x
    elif colsum[x] == 0 and s is not None:
        segs.append((s, x - 1))
        s = None
if s is not None:
    segs.append((s, w - 1))
RUN_X = [g for g in segs if g[1] - g[0] > 20]
WALK_X = [(146, 282), (360, 501), (593, 731), (816, 957), (1047, 1181), (1277, 1410)]
WALK_Y = (119, 441)
RUN_Y = (575, 904)


def flood_bg(white):
    hh, ww = white.shape
    mask = np.zeros_like(white)
    stack = []
    for x in range(ww):
        if white[0, x]: stack.append((0, x))
        if white[hh - 1, x]: stack.append((hh - 1, x))
    for y in range(hh):
        if white[y, 0]: stack.append((y, 0))
        if white[y, ww - 1]: stack.append((y, ww - 1))
    while stack:
        y, x = stack.pop()
        if mask[y, x] or not white[y, x]:
            continue
        mask[y, x] = True
        if y > 0: stack.append((y - 1, x))
        if y < hh - 1: stack.append((y + 1, x))
        if x > 0: stack.append((y, x - 1))
        if x < ww - 1: stack.append((y, x + 1))
    return mask


def grow(mask, n=2):
    out = mask.copy()
    for _ in range(n):
        m = out.copy()
        m[1:, :] |= out[:-1, :]
        m[:-1, :] |= out[1:, :]
        m[:, 1:] |= out[:, :-1]
        m[:, :-1] |= out[:, 1:]
        out = m
    return out


def cut(x0, x1, y0, y1):
    crop = im.crop((x0, y0, x1 + 1, y1 + 1)).convert('RGBA')
    arr = np.asarray(crop).copy()
    rgb = arr[:, :, :3].astype(int)
    white = (rgb.min(axis=2) > 200) & (rgb.max(axis=2) - rgb.min(axis=2) < 26)
    bg = flood_bg(white)
    # opaque white details (pants, helmet glass) stay; only background goes
    arr[bg, 3] = 0
    # remove leftover fringe: light pixels right next to the background
    halo = grow(bg, 2) & ~bg & (rgb.min(axis=2) > 150) & (rgb.max(axis=2) - rgb.min(axis=2) < 40)
    arr[halo, 3] = 0
    return Image.fromarray(arr)


walk = [cut(x0, x1, *WALK_Y) for x0, x1 in WALK_X]
run = [cut(x0, x1, *RUN_Y) for x0, x1 in RUN_X]

down = 4
fw, fh = 64, 88
canvas_frames = {}
for name, frames in (('walk', walk), ('run', run)):
    out = []
    for f in frames:
        b = f.split()[3].getbbox()
        f = f.crop(b)
        nw, nh = max(1, round(f.width / down)), max(1, round(f.height / down))
        small = f.resize((nw, nh), Image.LANCZOS)
        # keep flat pixel-art look: clean up near-transparent pixels
        px = np.asarray(small).copy()
        px[px[:, :, 3] < 110, 3] = 0
        small = Image.fromarray(px)
        print(name, 'frame', f.size, '->', (nw, nh))
        cell = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
        cell.paste(small, ((fw - nw) // 2, fh - nh))
        out.append(cell)
    canvas_frames[name] = out

for name, frames in canvas_frames.items():
    sheet = Image.new('RGBA', (fw * 6, fh), (0, 0, 0, 0))
    sheet_l = Image.new('RGBA', sheet.size, (0, 0, 0, 0))
    for i, f in enumerate(frames):
        sheet.paste(f, (i * fw, 0))
        sheet_l.paste(f.transpose(Image.FLIP_LEFT_RIGHT), (i * fw, 0))
    # the artwork faces right, so the drawn sheet is the right one
    sheet.save(f'public/images/hero-{name}-right.png')
    sheet_l.save(f'public/images/hero-{name}-left.png')
    print(name, sheet.size)

prev = Image.new('RGBA', (fw * 6 * 4, fh * 2 * 4), (40, 40, 48, 255))
for r, name in enumerate(('walk', 'run')):
    for i, f in enumerate(canvas_frames[name]):
        big = f.resize((fw * 4, fh * 4), Image.NEAREST)
        prev.alpha_composite(big, (i * fw * 4, r * fh * 4))
        prev.alpha_composite(big, (i * fw * 4, r * fh * 4))
prev.convert('RGB').save('tools/preview.png')
