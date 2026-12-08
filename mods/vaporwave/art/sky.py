"""Cobalt sky, towering cumulus, horizon band, tiny island, ultramarine sea.

Usage: python sky.py [--preview]
"""
import numpy as np

from common import (blur, fbm, mix, rgb, save, size_from_argv, smoothstep,
                    vhs_finish)

SEED = 1991
(W, H), PREVIEW = size_from_argv()
S = W / 1280.0
rng = np.random.default_rng(SEED)

py, px = np.mgrid[0:H, 0:W].astype(np.float32)
x = px / H          # 0 .. 1.6
y = py / H          # 0 .. 1
HY = 0.635          # horizon line
ASPECT = W / H

# ---------------------------------------------------------------- sky
t = np.clip(y / HY, 0, 1)
sky = mix(rgb(16, 34, 128), rgb(28, 74, 182), smoothstep(0.0, 0.55, t))
sky = mix(sky, rgb(70, 135, 214), smoothstep(0.45, 0.92, t))
sky = mix(sky, rgb(140, 182, 228), smoothstep(0.86, 1.0, t) * 0.8)
img = sky.copy()


# ---------------------------------------------------------------- cloud renderer
def height_field(blobs, warp_amp, k=0.012, wseed=0):
    """Smooth union of hemispheres -> (coverage, height). blobs: (cx, cy, r, cz, sx, sy)."""
    wr = np.random.default_rng(SEED + wseed)
    w1 = fbm(wr, x, y, octaves=4, base=2.5)
    w2 = fbm(wr, x, y, octaves=4, base=2.5)
    w3 = fbm(wr, x, y, octaves=3, base=14.0)
    w4 = fbm(wr, x, y, octaves=3, base=14.0)
    wx = x + warp_amp * (w1 + 0.35 * w3)
    wy = y + warp_amp * (w2 + 0.35 * w4)
    E = np.zeros((H, W), np.float64)
    cov = np.zeros((H, W), np.float32)
    zmax = max(b[2] + b[3] for b in blobs)
    for (cx, cy, r, cz, sx, sy) in blobs:
        m = 1.3
        x0 = int(max(0, (cx - r * sx * m) * H)); x1 = int(min(W, (cx + r * sx * m) * H) + 1)
        y0 = int(max(0, (cy - r * sy * m) * H)); y1 = int(min(H, (cy + r * sy * m) * H) + 1)
        if x1 <= x0 or y1 <= y0:
            continue
        sl = (slice(y0, y1), slice(x0, x1))
        dx = (wx[sl] - cx) / (r * sx)
        dy = (wy[sl] - cy) / (r * sy)
        d2 = dx * dx + dy * dy
        zs = cz + r * np.sqrt(np.clip(1.0 - d2, 0, 1))
        E[sl] += np.where(d2 < 1.0, np.exp((zs - zmax) / k), 0.0)
        cov[sl] = np.maximum(cov[sl], np.clip(1.0 - np.sqrt(d2), 0, 1))
    h = np.where(E > 0, k * np.log(np.maximum(E, 1e-300)) + zmax, 0.0).astype(np.float32)
    h = np.maximum(h, 0)
    return cov, h


def shade(h, cov, light, detail, rseed):
    dr = np.random.default_rng(SEED + rseed)
    h = h + detail * fbm(dr, x, y, octaves=4, base=22.0) * smoothstep(0, 0.2, cov)
    h = blur(h, 2.6 * S)
    gy, gx = np.gradient(h)
    gx *= H; gy *= H
    nrm = np.sqrt(gx * gx + gy * gy + 1.0)
    L = np.array(light, np.float32); L /= np.linalg.norm(L)
    diff = (-gx * L[0] - gy * L[1] + L[2]) / nrm
    diff = np.clip(diff * 0.7 + 0.3, 0, 1)                       # wrap lighting
    cav = np.clip((blur(h, 9 * S) - h) * 14, 0, 1)                # soft creases
    return np.clip(diff - cav * 0.32, 0, 1)


def ramp(s, stops):
    out = np.zeros(s.shape + (3,), np.float32)
    out[:] = stops[0][1]
    for (a, ca), (b, cb) in zip(stops[:-1], stops[1:]):
        out = np.where((s >= a)[..., None], mix(ca, cb, np.clip((s - a) / (b - a), 0, 1)), out)
    return out


# ---- main tower: big core billows (the top runs out of frame), then a wide lower shelf
core = [
    (0.02, -0.08, 0.32, 1.0), (0.30, -0.12, 0.27, 1.0), (0.42, 0.06, 0.21, 1.0),
    (0.16, 0.14, 0.27, 1.0), (0.48, 0.21, 0.17, 1.0), (0.02, 0.30, 0.25, 1.0),
    (0.30, 0.30, 0.20, 1.0), (0.58, 0.31, 0.13, 1.0),
    # lower shelf, flatter billows stepping out to the right
    (0.12, 0.44, 0.15, 0.8), (0.32, 0.44, 0.14, 0.8), (0.50, 0.42, 0.13, 0.8),
    (0.66, 0.42, 0.11, 0.8), (0.79, 0.46, 0.085, 0.75), (0.90, 0.49, 0.06, 0.7),
]
blobs = []
for (cx, cy, r, sy) in core:
    blobs.append((cx, cy, r, 0.0, 1.0, sy))
    n = int(4 + r * 22)
    for _ in range(n):
        ang = rng.uniform(-np.pi * 0.92, np.pi * 0.25)   # buds face up and right
        rr = r * rng.uniform(0.30, 0.52)
        dist = r * rng.uniform(0.62, 0.88)
        bx, by = cx + np.cos(ang) * dist, cy + np.sin(ang) * dist * sy
        bz = np.sqrt(max(0.0, r * r - dist * dist)) * 0.8
        blobs.append((bx, by, rr, bz, 1.0, 0.9))
        if rng.random() < 0.35:
            a2 = ang + rng.uniform(-0.7, 0.7)
            r2 = rr * rng.uniform(0.38, 0.55)
            blobs.append((bx + np.cos(a2) * rr * 0.8, by + np.sin(a2) * rr * 0.8, r2,
                          bz + rr * 0.35, 1.0, 0.9))

cov, h = height_field(blobs, warp_amp=0.022, k=0.014, wseed=1)
lit = shade(h, cov, (-0.62, -0.66, 0.42), detail=0.0045, rseed=11)
# whole-mass lighting: upper-left bright, lower and right underside in shadow
mass = np.clip(1.0 - smoothstep(0.08, 0.52, y) * 0.95 - smoothstep(0.35, 1.0, x) * 0.15, 0, 1)
s = np.clip(lit * 0.55 + mass * 0.62 - 0.14, 0, 1)
cloud_col = ramp(s, [
    (0.00, rgb(62, 92, 158)),
    (0.28, rgb(92, 124, 182)),
    (0.52, rgb(150, 176, 218)),
    (0.76, rgb(212, 226, 244)),
    (1.00, rgb(244, 247, 253)),
])
# flat-ish base above the horizon band, dissolving into the sky
base = 0.54 + 0.012 * fbm(np.random.default_rng(SEED + 7), x, y * 0, octaves=3, base=6)
cloud_col = mix(cloud_col, sky * 1.12, smoothstep(base - 0.10, base + 0.01, y) * 0.45)
alpha = smoothstep(0.0, 0.09, cov) * smoothstep(base + 0.02, base - 0.04, y)
cloud_col = mix(cloud_col, sky * 1.18, (1 - smoothstep(0.0, 0.25, cov)) * 0.55)
alpha = blur(alpha, 1.4 * S)
img = mix(img, cloud_col, alpha * 0.97)

# ---- horizon cloud band: broken, flattened puffs in the haze
band = []
xb = 0.26
while xb < ASPECT + 0.1:
    r = rng.uniform(0.018, 0.05)
    if rng.random() > 0.18:
        band.append((xb, HY - 0.012 - r * 0.25 + rng.uniform(-0.004, 0.004), r, 0.0, 2.0, 0.55))
        for _ in range(rng.integers(1, 4)):
            band.append((xb + r * rng.uniform(-1.2, 1.2), HY - 0.02 - r * rng.uniform(0.2, 0.5),
                         r * rng.uniform(0.35, 0.6), 0.01, 1.3, 0.8))
    xb += r * rng.uniform(1.3, 2.6)
cov2, h2 = height_field(band, warp_amp=0.010, k=0.008, wseed=2)
lit2 = shade(h2, cov2, (-0.4, -0.85, 0.4), detail=0.002, rseed=12)
band_col = ramp(lit2, [
    (0.0, rgb(112, 152, 206)), (0.55, rgb(176, 202, 234)), (1.0, rgb(234, 240, 250)),
])
band_col = mix(band_col, rgb(96, 136, 196), smoothstep(HY - 0.03, HY, y) * 0.6)
band_col = mix(band_col, rgb(150, 188, 230), 0.25)
a2 = smoothstep(0.0, 0.14, cov2) * smoothstep(HY + 0.001, HY - 0.006, y)
a2 *= smoothstep(0.20, 0.40, x)
a2 = blur(a2, 1.1 * S)
img = mix(img, band_col, a2 * 0.8)

# ---------------------------------------------------------------- island
ir = np.random.default_rng(SEED + 3)
xs = px[0] / H
prof = (0.050 * np.exp(-((xs - 0.235) / 0.05) ** 2)
        + 0.026 * np.exp(-((xs - 0.30) / 0.055) ** 2)
        + 0.012 * np.exp(-((xs - 0.16) / 0.05) ** 2))
rough = fbm(ir, xs[None, :], np.zeros((1, W), np.float32), octaves=6, base=18)[0]
prof = prof * (1 + 0.35 * rough) + 0.004 * smoothstep(0.08, 0.12, xs) * smoothstep(0.42, 0.37, xs)
prof = np.where((xs > 0.08) & (xs < 0.42), prof, 0)
top = HY - prof[None, :]
isl = smoothstep(top - 0.6 / H * S, top + 0.6 / H * S, y) * (y < HY + 0.001)
leaf = fbm(ir, x, y, octaves=4, base=60)
ishade = np.clip(0.5 + (0.24 - x) / 0.1 * 0.22 + leaf * 0.5, 0, 1)
icol = ramp(ishade, [(0.0, rgb(18, 50, 48)), (0.5, rgb(32, 78, 66)), (1.0, rgb(70, 118, 96))])
icol = mix(icol, rgb(110, 150, 200), 0.25)       # atmospheric haze
img = mix(img, icol, isl)

# ---------------------------------------------------------------- sea
d = np.clip((y - HY) / (1 - HY), 0, 1)
sea = mix(rgb(38, 86, 206), rgb(14, 44, 168), smoothstep(0.0, 0.10, d))
sea = mix(sea, rgb(22, 70, 190), smoothstep(0.25, 0.65, d))
sea = mix(sea, rgb(48, 150, 200), smoothstep(0.62, 1.0, d))
sea = mix(sea, rgb(84, 190, 208), smoothstep(0.88, 1.0, d) * 0.7)
z = 1.0 / (d + 0.035)                      # perspective: streaks compress toward the horizon
sr = np.random.default_rng(SEED + 4)
u = x * 1.2
v = np.log(z) * 9.0
streak = fbm(sr, u * 0.35, v, octaves=4, base=1.0)
streak2 = fbm(sr, u * 1.5, v * 3.0, octaves=3, base=1.0)
sea = sea * (1 + 0.10 * streak[..., None] + 0.04 * streak2[..., None])
sea = mix(sea, rgb(120, 190, 235), np.clip(streak2 - 0.35, 0, 1) * 0.35 * smoothstep(0.05, 0.6, d))
sea = mix(sea, rgb(16, 40, 140), smoothstep(0.012, 0.0, d) * 0.5)
img = np.where((y >= HY)[..., None], sea, img)

# ---------------------------------------------------------------- finish
img = vhs_finish(np.clip(img, 0, 1), np.random.default_rng(SEED + 9), S,
                 soft=1.3, bleed=3.0, grain=0.010)
save(img, "sky", PREVIEW)
