"""Processes the approved Jardin Encantado art (docs/design/jardin-encantado/source/*.png) into the package's webp assets.

usage (needs pillow and numpy):
  docker run --rm -u $(id -u):$(id -g) -v <source dir>:/src:ro -v <package assets/img dir>:/out -v <this dir>:/tools \
    -w /tmp python:3.12-slim sh -c "pip install -q --target /tmp/pl pillow numpy; PYTHONPATH=/tmp/pl python /tools/jardin-assets.py /src /out"

Prints the polygon (percent of the arch box) that clips the cover photo to the arch window.
"""
import sys, os, json
import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
THRESH = 10


def load(name):
    return Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')


def crop_alpha(im, pad=0):
    box = im.getchannel('A').point(lambda v: 255 if v > THRESH else 0).getbbox()
    if pad:
        box = (max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad))
    return im.crop(box)


def fit_width(im, w):
    if im.width <= w:
        return im
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def fit_long(im, n):
    s = n / max(im.size)
    return im if s >= 1 else im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)


def save(im, name, q=88):
    p = os.path.join(OUT, name + '.webp')
    im.save(p, 'WEBP', quality=q, alpha_quality=96, method=6)
    print(f'{name}.webp {im.size} {os.path.getsize(p) // 1024} KB')


# ---- arch: keep the full canvas (the polygon below is measured on it), trim only the empty rim
arch = load('arch')
a = np.array(arch)[:, :, 3]
H, W = a.shape
ys, xs = np.where(a > THRESH)
box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
arch = arch.crop(box)
a = np.array(arch)[:, :, 3]
H, W = a.shape
c = W // 2
rows = []
for y in range(0, H, 24):
    row = a[y] > 40
    if row[c]:
        continue
    if not row[:c].any() or not row[c:].any():
        continue  # an empty row (above the apex) or one that is not enclosed
    l = c
    while l > 0 and not row[l - 1]:
        l -= 1
    r = c
    while r < W - 1 and not row[r + 1]:
        r += 1
    rows.append((y, l, r))
# moving average, then expand a little so the photo slips under the vines
ys_ = np.array([r[0] for r in rows], float)
ls = np.array([r[1] for r in rows], float)
rs = np.array([r[2] for r in rows], float)
k = 5
sm = lambda v: np.convolve(np.pad(v, k, mode='edge'), np.ones(2 * k + 1) / (2 * k + 1), mode='valid')
ls, rs = sm(ls) - 20, sm(rs) + 20
keep = ys_ < H * 0.955
ys_, ls, rs = ys_[keep], ls[keep], rs[keep]
top = ys_[0] - 14
bottom = H * 0.955
bx0, bx1 = ls.min(), rs.max()
bw, bh = bx1 - bx0, bottom - top
pts = [(0.5, top)] + [(l, y) for y, l in zip(ys_, ls)]
left = [((l - bx0) / bw * 100, (y - top) / bh * 100) for y, l in zip(ys_, ls)]
right = [((r - bx0) / bw * 100, (y - top) / bh * 100) for y, r in zip(ys_, rs)]
poly = [(50.0, 0.0)] + left + [(left[-1][0], 100.0), (right[-1][0], 100.0)] + right[::-1]
poly_css = 'polygon(' + ', '.join(f'{x:.1f}% {y:.1f}%' for x, y in poly) + ')'
frame = dict(left=bx0 / W * 100, top=top / H * 100, width=bw / W * 100, height=bh / H * 100, aspect=bw / bh)
print('ARCH_FRAME', json.dumps({k: round(v, 2) for k, v in frame.items()}))
print('ARCH_POLY', poly_css)
save(fit_width(arch, 720), 'arch', 80)

# ---- single pieces
save(fit_width(crop_alpha(load('corner')), 380), 'corner', 84)
save(fit_width(crop_alpha(load('garland')), 900), 'garland', 84)
save(fit_width(crop_alpha(load('posy')), 380), 'posy', 84)
save(fit_width(crop_alpha(load('divider'), 4), 900), 'divider', 92)
save(fit_width(crop_alpha(load('wreath')), 600), 'wreath', 84)
ff = fit_width(crop_alpha(load('fireflies')), 600)
save(ff, 'fireflies', 85)

# ---- night sky (opaque)
sky = Image.open(os.path.join(SRC, 'night-sky.png')).convert('RGB').resize((640, 960), Image.LANCZOS)
p = os.path.join(OUT, 'night-sky.webp')
sky.save(p, 'WEBP', quality=72, method=6)
print('night-sky.webp', sky.size, os.path.getsize(p) // 1024, 'KB')

# ---- paper grain: the three papers share one grain and differ only in tint, so the grain alone is tinted by the palette
paper = np.array(Image.open(os.path.join(SRC, 'paper-ivory.png')).convert('L')).astype(float)
d = (paper - paper.mean()) * 3.0
# darkening speckles only (black, low alpha): they read as paper grain on the light palettes and stay quiet on the dark one
out = np.zeros(paper.shape + (4,), np.uint8)
out[..., 3] = np.clip(-d / 245.0, 0, 1) * 255 * 1.6
g = Image.fromarray(out, 'RGBA').resize((256, 256), Image.LANCZOS)
p = os.path.join(OUT, 'paper-grain.webp')
g.save(p, 'WEBP', quality=70, alpha_quality=70, method=6)
print('paper-grain.webp', g.size, os.path.getsize(p) // 1024, 'KB')

# ---- sprite sheet: rows of 256x320 (6 petals), 384x320 (4 leaves), 512x384 (3 butterflies)
sheet = load('petals')
rows_def = [('petal', 6, 256, 320, 0, 160), ('leaf', 4, 384, 320, 320, 180), ('butterfly', 3, 512, 384, 640, 240)]
for name, n, cw, ch, y0, longest in rows_def:
    for i in range(n):
        cell = sheet.crop((i * cw, y0, (i + 1) * cw, y0 + ch))
        al = np.array(cell)[:, :, 3]
        edge = max(al[0].max(), al[-1].max(), al[:, 0].max(), al[:, -1].max())
        if edge > THRESH:
            print(f'WARNING {name}-{i + 1} touches its cell edge ({edge})')
        save(fit_long(crop_alpha(cell, 2), longest), f'{name}-{i + 1}', 84)
