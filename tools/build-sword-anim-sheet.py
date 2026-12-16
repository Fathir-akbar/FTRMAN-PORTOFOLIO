from PIL import Image

# Sumber: public/images/ftrmanswordwalk.png (600x159) dan
# public/images/ftrmanswordrun.png (600x149). Masing-masing berisi 6 pose
# dalam 6 sel selebar 100 px, plus label teks di pojok kiri atas.
# Skrip ini membuang label, memotong tiap pose, lalu menyusun ulang ke
# lembar 6 kolom x 1 baris (sel 140x140, karakter setinggi 100 px seperti
# lembar ftrman-sword-sheet.png). File ditulis ulang di tempat yang sama.
JOBS = [
    ("public/images/ftrmanswordwalk.png", 100),
    ("public/images/ftrmanswordrun.png", 100),
]
CELL_W = 140
CELL_H = 140
TARGET_H = 100
LABEL_H = 30


def build(path: str, src_cell_w: int) -> None:
    src = Image.open(path).convert("RGBA")
    w, h = src.size
    # Buang label teks di bagian atas.
    px = src.load()
    for y in range(min(LABEL_H, h)):
        for x in range(w):
            px[x, y] = (0, 0, 0, 0)

    frames = []
    for i in range(6):
        x0 = i * src_cell_w
        x1 = min(w, (i + 1) * src_cell_w)
        crop = src.crop((x0, 0, x1, h))
        bbox = crop.getbbox()
        frames.append(crop.crop(bbox) if bbox else crop)

    max_h = max(f.height for f in frames)
    scale = TARGET_H / max_h
    out = Image.new("RGBA", (CELL_W * 6, CELL_H), (0, 0, 0, 0))
    for i, frame in enumerate(frames):
        dw = max(1, round(frame.width * scale))
        dh = max(1, round(frame.height * scale))
        resized = frame.resize((dw, dh), Image.LANCZOS)
        dx = round((CELL_W - dw) / 2)
        dy = CELL_H - dh
        out.alpha_composite(resized, (i * CELL_W + dx, dy))
    out.save(path)
    print(path, "->", out.size)


for p, cw in JOBS:
    build(p, cw)
