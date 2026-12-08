"""Top-down 1990s convention-centre carpet: terracotta ground, cream ring motifs,
teal (lattice) and mustard (diamond) islands. Muted and dark for use under cards.

Usage: python carpet.py [--preview]
"""
import numpy as np

from common import blur, fbm, mix, rgb, save, size_from_argv, smoothstep

SEED = 1994
(W, H), PREVIEW = size_from_argv()
S = W / 1280.0
rng = np.random.default_rng(SEED)

py, px = np.mgrid[0:H, 0:W].astype(np.float32)
x = px / H
y = py / H
PX = 1.0 / H          # one pixel in scene units, for antialiasing


def line_aa(dist, half):
    """1 inside a line of half-width `half` (scene units) given distance to its centre."""
    return 1.0 - smoothstep(half - PX * 0.8, half + PX * 0.8, dist)


GROUND = rgb(146, 74, 38)
CREAM = rgb(206, 186, 150)
TEAL = rgb(44, 108, 108)
TEAL_LINE = rgb(132, 176, 162)
MUSTARD = rgb(184, 138, 52)
MUSTARD_DK = rgb(140, 96, 36)
MUSTARD_LT = rgb(206, 170, 88)
EDGE_DARK = rgb(70, 38, 30)

# ---------------------------------------------------------------- ground + ring motifs
img = np.broadcast_to(GROUND, (H, W, 3)).copy()
P = 0.19                                          # motif grid pitch
R = 0.60 * P                                      # motifs overlap their neighbours
ix0 = np.floor(x / P); iy0 = np.floor(y / P)
best = np.full((H, W), -1.0, np.float32)
rsel = np.zeros((H, W), np.float32)
for dj in (-1, 0, 1):
    for di in (-1, 0, 1):
        ci, cj = ix0 + di, iy0 + dj
        d = np.hypot(x - (ci + 0.5) * P, y - (cj + 0.5) * P)
        pri = ((ci * 7919 + cj * 104729 + 31) % 997) / 997.0      # which motif sits on top
        take = (d < R) & (pri > best)
        best = np.where(take, pri, best)
        rsel = np.where(take, d, rsel)
gap = P * 0.085
ring_d = np.abs(((rsel + gap * 0.5) % gap) - gap * 0.5)
rings = line_aa(ring_d, gap * 0.16) * (best >= 0) * (1 - smoothstep(R - gap * 0.4, R - gap * 0.4 + PX, rsel))
rings = np.maximum(rings, (1 - smoothstep(gap * 0.26, gap * 0.26 + PX, rsel)) * (best >= 0))
star = 0
img = mix(img, CREAM, rings * 0.62)

# ---------------------------------------------------------------- islands
ISLANDS = [  # (cx, cy, radius, kind), drawn in order
    (0.28, 0.22, 0.25, "teal"),
    (1.30, 0.30, 0.26, "teal"),
    (0.70, 0.93, 0.23, "mustard"),
    (0.50, 0.43, 0.15, "mustard"),
    (1.08, 0.10, 0.14, "mustard"),
    (0.93, 0.78, 0.13, "teal"),
    (0.03, 0.86, 0.17, "teal"),
    (1.55, 0.88, 0.19, "mustard"),
]


def teal_fill():
    p = 0.042
    u = (x + y) / np.sqrt(2) / p
    v = (x - y) / np.sqrt(2) / p
    du = np.abs(u - np.round(u)) * p
    dv = np.abs(v - np.round(v)) * p
    lat = np.maximum(line_aa(du, PX * 1.3), line_aa(dv, PX * 1.3))
    # tiny pale squares at lattice crossings
    node = line_aa(np.maximum(du, dv), p * 0.09)
    return mix(TEAL, TEAL_LINE, np.maximum(lat * 0.7, node * 0.8))


def mustard_fill():
    p = 0.045
    fx = (x / p) % 1 - 0.5
    fy = (y / p) % 1 - 0.5
    d = np.abs(fx) + np.abs(fy)
    inner = 1 - smoothstep(0.30 - PX / p, 0.30 + PX / p, d)
    outline = line_aa(np.abs(d - 0.40) * p, PX * 1.2)
    col = mix(MUSTARD, MUSTARD_DK, inner * 0.8)
    col = mix(col, MUSTARD_LT, outline * 0.7)
    return col


fills = {"teal": teal_fill(), "mustard": mustard_fill()}
for (ix, iy, ir, kind) in ISLANDS:
    d = np.hypot(x - ix, y - iy)
    inside = 1 - smoothstep(ir - PX, ir + PX, d)
    img = mix(img, fills[kind], inside)
    edge_col = CREAM if kind == "teal" else EDGE_DARK
    ring = line_aa(np.abs(d - ir + 0.010), 0.0032)
    img = mix(img, edge_col, ring * 0.9)
    outer = line_aa(np.abs(d - ir - 0.004), 0.0016)          # thin dark halo outside
    img = mix(img, EDGE_DARK, outer * 0.5)

# ---------------------------------------------------------------- pile + weave texture
img = blur(img, 0.35 * S)                                  # tufted pile softens the print, a little
tuft = blur(rng.normal(0, 1, (H, W)).astype(np.float32), 0.6 * S)
tuft /= tuft.std() + 1e-6
period = 3.2 * S
weave = np.sin(px * 2 * np.pi / period) * np.sin(py * 2 * np.pi / period)
rowv = np.sin(py * 2 * np.pi / (period * 2.0) + 0.6 * np.sin(px * 0.05 / S))
tex = 1 + 0.055 * tuft + 0.035 * weave + 0.02 * rowv
wear = 1 + 0.06 * fbm(np.random.default_rng(SEED + 1), x, y, octaves=4, base=2.0)
img = img * (tex * wear)[..., None]

# ---------------------------------------------------------------- grade: muted, dark, vignette
lum = img @ np.array([0.299, 0.587, 0.114], np.float32)
img = mix(lum[..., None] * np.ones(3, np.float32), img, 0.82)     # desaturate a touch
m = img.mean()
img = m + (img - m) * 0.78                                         # lower contrast
vx = px / W - 0.5; vy = py / H - 0.5
vig = 1 - 0.55 * np.clip((vx * vx + vy * vy) * 2.0, 0, 1) ** 1.2
img = img * vig[..., None]
img = img * (0.315 / img.mean())                                   # target mean brightness
img = np.clip(img, 0, 1)
print("mean brightness", round(float(img.mean()), 3))
save(img, "carpet", PREVIEW)
