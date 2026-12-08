"""Card Table: the default wallpaper. Deep teal baize with a tone-on-tone print
of the four suits and a soft vignette. It is what the cards lie on, so it stays
quiet: the print is only a shade lighter than the cloth.

Usage: python felt.py [--preview]
"""
import numpy as np
from PIL import Image, ImageDraw

from common import _box, blur, fbm, mix, rgb, save, size_from_argv

SEED = 1995
(W, H), PREVIEW = size_from_argv()
S = W / 1280.0
rng = np.random.default_rng(SEED)

py, px = np.mgrid[0:H, 0:W].astype(np.float32)

FELT = rgb(22, 98, 90)
DEEP = rgb(8, 44, 46)
PRINT = rgb(64, 150, 132)
NAP = 0.032                      # how strongly the hairs show

SUITS = ("spade", "heart", "club", "diamond")


def suit(kind, n):
    """A suit as an n x n mask (0..1), drawn 4x on the icons' 16-unit grid and scaled down."""
    ss = 4
    m = Image.new("L", (n * ss, n * ss), 0)
    d = ImageDraw.Draw(m)
    u = n * ss / 16.0

    def poly(pts):
        d.polygon([(x * u, y * u) for x, y in pts], fill=255)

    def dot(cx, cy, r):
        d.ellipse(((cx - r) * u, (cy - r) * u, (cx + r) * u, (cy + r) * u), fill=255)

    if kind == "diamond":
        poly([(8, 1.2), (13.6, 8), (8, 14.8), (2.4, 8)])
    elif kind == "heart":
        dot(4.7, 5.6, 3.5)
        dot(11.3, 5.6, 3.5)
        poly([(1.5, 7.2), (14.5, 7.2), (8, 14.6)])
    elif kind == "spade":
        dot(4.7, 9.0, 3.5)
        dot(11.3, 9.0, 3.5)
        poly([(1.5, 7.6), (14.5, 7.6), (8, 1.2)])
        poly([(8, 9.5), (5.6, 14.8), (10.4, 14.8)])
    else:
        dot(8, 4.6, 3.1)
        dot(4.5, 9.4, 3.1)
        dot(11.5, 9.4, 3.1)
        d.rectangle((6.8 * u, 5 * u, 9.2 * u, 10 * u), fill=255)
        poly([(8, 8.5), (5.8, 14.8), (10.2, 14.8)])
    return np.asarray(m.resize((n, n), Image.LANCZOS), np.float32) / 255.0


# ---------------------------------------------------------------- the print: suits on a lattice
pitch = int(round(58 * S))        # across
rise = int(round(40 * S))         # down; alternate rows sit half a pitch over
n = int(round(19 * S))
stamps = [suit(k, n) for k in SUITS]
mask = np.zeros((H, W), np.float32)
for r in range(-1, H // rise + 2):
    for c in range(-1, W // pitch + 2):
        x0 = c * pitch + (pitch // 2 if r % 2 else 0) + (pitch - n) // 2
        y0 = r * rise + (rise - n) // 2
        g = stamps[(c + r // 2) % 4 if r % 2 == 0 else (c + r // 2 + 2) % 4]
        ya, yb, xa, xb = max(0, y0), min(H, y0 + n), max(0, x0), min(W, x0 + n)
        if ya >= yb or xa >= xb:
            continue
        mask[ya:yb, xa:xb] = np.maximum(mask[ya:yb, xa:xb], g[ya - y0:yb - y0, xa - x0:xb - x0])

img = np.ones((H, W, 3), np.float32) * FELT
img = mix(img, PRINT, (mask * 0.36)[..., None])
# The print stands a hair proud of the cloth: lit on its upper-left edge, shaded on its lower-right.
o = max(1, int(round(0.5 * S)))
edge = mask - np.roll(mask, (o, o), (0, 1))
img = img * (1 + 0.10 * edge)[..., None]


# ---------------------------------------------------------------- the nap of the cloth
def fibres(rng, w, h, s):
    """Felt up close: short fine hairs lying every way, as an (h, w) field of unit spread.
    Grain made of blurred dots reads as a noisy picture; hairs read as cloth."""
    d = int(np.ceil(np.hypot(w, h))) + 4
    y0, x0 = (d - h) // 2, (d - w) // 2
    k = max(1, int(round(1.0 * s)))                      # half the length of a hair
    t = int(round(0.25 * s))                             # half its thickness
    out = np.zeros((h, w), np.float32)
    angles = (8, 52, 97, 141)
    for a in angles:
        n = rng.normal(0, 1, (d, d)).astype(np.float32)
        n = _box(_box(n, k, 1), k, 1)                    # drawn out along one direction
        if t:
            n = _box(n, t, 0)
        n = np.asarray(Image.fromarray(n, "F").rotate(a, Image.BICUBIC), np.float32)[y0:y0 + h, x0:x0 + w]
        out += n / (n.std() + 1e-6)
    return out / np.sqrt(len(angles))


nap = fibres(rng, W, H, S)
worn = fbm(np.random.default_rng(SEED + 1), px / H, py / H, octaves=4, base=2.0)
img = img * (1 + NAP * nap + 0.05 * worn)[..., None]

# ---------------------------------------------------------------- light: a lamp over the middle
vx = px / W - 0.5
vy = py / H - 0.5
fall = np.clip((vx * vx + vy * vy) * 2.2, 0, 1) ** 1.1
img = mix(img, DEEP, (fall * 0.72)[..., None])
img = np.clip(img, 0, 1)
print("mean brightness", round(float(img.mean()), 3))
save(img, "felt", PREVIEW)
