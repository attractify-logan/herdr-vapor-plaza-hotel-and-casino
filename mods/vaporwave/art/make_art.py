#!/usr/bin/env python3
"""Vapor 95's wallpaper: "Warm Sand, 2 A.M." A desert at dusk with a banded sun
going down behind the dunes, an oasis pool under it, palms, a teal afterglow in
the sky and glass bubbles drifting up. Drawn with numpy and Pillow.

  python3 make_art.py [out_dir]     writes dusk.jpg (2880x1800) and dusk-thumb.jpg

The middle of the picture is kept dark and soft on purpose: terminals sit over
it as smoked glass, so nothing bright or busy may sit behind text.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 2880, 1800
RNG = np.random.default_rng(1995)


def rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], dtype=np.float32) / 255.0


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def ramp(stops, t):
    """A piecewise-linear color ramp. stops: [(pos, "#hex")]; t: array in 0..1."""
    t = np.clip(t, 0.0, 1.0)
    out = np.zeros(t.shape + (3,), dtype=np.float32)
    pos = [p for p, _ in stops]
    cols = [rgb(c) for _, c in stops]
    for i in range(len(stops) - 1):
        a, b = pos[i], pos[i + 1]
        m = (t >= a) & (t <= b) if i == 0 else (t > a) & (t <= b)
        k = ((t - a) / (b - a))[..., None]
        out = np.where(m[..., None], cols[i] * (1 - k) + cols[i + 1] * k, out)
    return out


def noise1d(x, seed, octaves=4):
    """Smooth 1-D value noise in 0..1 over the array x (any scale)."""
    r = np.random.default_rng(seed)
    out = np.zeros_like(x, dtype=np.float32)
    amp, total = 1.0, 0.0
    for o in range(octaves):
        table = r.random(4096).astype(np.float32)
        xs = x * (2**o)
        i = np.floor(xs).astype(np.int64)
        f = (xs - i).astype(np.float32)
        f = f * f * (3 - 2 * f)
        out += amp * (table[i % 4096] * (1 - f) + table[(i + 1) % 4096] * f)
        total += amp
        amp *= 0.5
    return out / total


def blur(a, radius):
    """Gaussian blur of a float image (HxW or HxWx3) through Pillow."""
    if a.ndim == 2:
        im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8), "L")
        return np.asarray(im.filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32) / 255.0
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8), "RGB")
    return np.asarray(im.filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32) / 255.0


SKY = [
    (0.00, "#070514"),
    (0.25, "#0f0a2b"),
    (0.50, "#1f1150"),
    (0.68, "#3d1a7a"),
    (0.80, "#73299a"),
    (0.89, "#b83a96"),
    (0.95, "#ee6a86"),
    (1.00, "#ffab76"),
]
HORIZON = 0.70
SUN = (0.672, 0.668, 0.190)  # cx, cy (of W, H), radius (of H)


def sky(X, Y):
    img = ramp(SKY, Y / (H * HORIZON))
    # The dusk glow hugs the horizon and swells around the sun.
    cx, cy, r = SUN[0] * W, SUN[1] * H, SUN[2] * H
    d = np.hypot((X - cx) / 1.6, Y - cy)
    img += (np.exp(-((d / (r * 2.1)) ** 2)) * 0.24)[..., None] * rgb("#ff6aa6")
    img += (np.exp(-((d / (r * 1.25)) ** 2)) * 0.16)[..., None] * rgb("#ff9a5a")
    return img


def stars(img, Y):
    n = 2600
    xs = RNG.integers(0, W, n)
    ys = (RNG.random(n) ** 1.7 * H * HORIZON * 0.92).astype(int)
    b = RNG.random(n) ** 4
    layer = np.zeros((H, W), dtype=np.float32)
    layer[ys, xs] = 0.25 + 0.75 * b
    soft = blur(layer, 1.1) * 3.2 + layer
    # A handful of four-point twinkles, the Y2K kind.
    tw = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(tw)
    for _ in range(26):
        x, y = int(RNG.integers(60, W - 60)), int(RNG.random() ** 1.4 * H * 0.5 + 30)
        s = int(RNG.integers(9, 26))
        d.line([(x - s, y), (x + s, y)], fill=255, width=1)
        d.line([(x, y - s), (x, y + s)], fill=255, width=1)
        d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=255)
    twf = np.asarray(tw, dtype=np.float32) / 255.0
    twf = np.maximum(twf * 0.9, blur(twf, 3) * 2.2)
    fade = (1.0 - smooth(H * 0.30, H * HORIZON * 0.97, Y)) ** 1.2
    tint = ramp([(0, "#cfd8ff"), (1, "#ffe6f3")], RNG.random((H, W)).astype(np.float32))
    img += ((soft + twf) * fade)[..., None] * tint * 0.95
    return img


def aurora(img, X, Y):
    """The afterglow: two soft curtains of teal and orchid light, upper left."""
    x = X / W
    ribbons = [
        # y0, amp, wave, phase, fall-up, sigma-down, color low, color high, strength, x envelope (center, width)
        (0.30, 0.060, 1.15, 0.4, 0.170, 0.020, "#1ff0d0", "#6a5cff", 0.58, (0.26, 0.42)),
        (0.44, 0.045, 0.85, 2.1, 0.120, 0.016, "#3ff7c0", "#22b8e8", 0.34, (0.20, 0.34)),
        (0.20, 0.050, 1.50, 4.0, 0.150, 0.018, "#ff6fd0", "#8a5cf6", 0.26, (0.62, 0.38)),
    ]
    for y0, amp, wave, ph, up, dn, c0, c1, k, (ec, ew) in ribbons:
        yc = (y0 + amp * np.sin(2 * np.pi * x * wave + ph) + amp * 0.45 * np.sin(2 * np.pi * x * wave * 2.3 + ph * 1.7)) * H
        above = np.clip(yc - Y, 0, None)
        below = np.clip(Y - yc, 0, None)
        inten = np.where(Y <= yc, np.exp(-above / (up * H)), np.exp(-((below / (dn * H)) ** 2)))
        rays = 0.55 + 0.45 * noise1d(X * 0.012 + Y * 0.0009, seed=int(y0 * 1000), octaves=3)
        env = np.exp(-(((x - ec) / ew) ** 2))
        col = ramp([(0, c0), (1, c1)], np.clip(above / (up * H * 1.6), 0, 1))
        img += (inten * rays * env * k)[..., None] * col
    return img


SUN_RAMP = [(0.0, "#fff4b4"), (0.22, "#ffd670"), (0.40, "#ffa463"), (0.58, "#ff6a8a"), (1.0, "#e0409f")]


def sun(img, X, Y):
    cx, cy, r = SUN[0] * W, SUN[1] * H, SUN[2] * H
    d = np.hypot(X - cx, Y - cy)
    disc = 1.0 - smooth(r - 1.5, r + 1.5, d)
    v = np.clip((Y - (cy - r)) / (2 * r), 0, 1)
    col = ramp(SUN_RAMP, v)
    # The slices: none in the top 42%, then gaps that widen toward the bottom.
    s = np.clip((v - 0.30) / 0.70, 0, 1)
    bands = 10
    phase = (s * bands) % 1.0
    gap = 0.16 + 0.50 * s
    cut = smooth(gap - 0.035, gap + 0.035, phase) * (1 - smooth(0.965, 1.0, phase))
    cut = np.where(s <= 0, 1.0, cut)
    a = (disc * cut)[..., None]
    img = img * (1 - a) + col * a
    return img, disc * cut


def ridge(x, base, amp, seed, freq, skew=0.0):
    """A dune line: base and amp in H, x in 0..1. Returns y in px for each x."""
    n = noise1d(x * freq + seed * 13.7, seed, octaves=3) - 0.5
    n2 = noise1d(x * freq * 2.7 + seed * 5.1, seed + 99, octaves=2) - 0.5
    # A crest leans: add a little of its own slope back in.
    theta = 2 * np.pi * (x * freq * 0.55 + seed * 0.37)
    s = np.sin(theta + skew * np.sin(theta))
    return (base + amp * (1.5 * n + 0.5 * n2 + 0.30 * s)) * H


DUNES = [
    # base, amp (of H), seed, freq, lit, shadow, how much light the faces catch
    (0.700, 0.011, 3, 5.0, "#ff9aa6", "#9a468c", 0.46),
    (0.728, 0.026, 7, 4.2, "#fb9088", "#6f2e80", 0.52),
    (0.792, 0.044, 11, 3.3, "#f58a78", "#4a1e68", 0.56),
    (0.872, 0.058, 19, 2.6, "#e07a78", "#2b114e", 0.50),
    (0.972, 0.066, 23, 2.1, "#a8587c", "#130829", 0.38),
]

POOL = (0.648, 0.842, 0.150, 0.0165)  # cx, cy, rx (of W), ry (of H)


def dune_layer(img, X, Y, spec, lines):
    base, amp, seed, freq, lit, shadow, k = spec
    xi = np.arange(W, dtype=np.float32)
    r = ridge(xi / W, base, amp, seed, freq, skew=0.7)
    lines.append(r)
    R = r[None, :]
    depth = Y - R
    mask = smooth(-1.2, 1.2, depth)
    span = amp * H * 2.6 + 30
    d = np.clip(depth, 0, None)
    # Which way a face looks, read off the ridge above it; the slip face sweeps
    # sideways as it falls, so the light and the shade run down the dune at a slant.
    # (Under the sun itself there's no side to lean to: the slant eases to nothing there.)
    side = np.tanh((SUN[0] * W - xi) / (W * 0.16))
    shear = 0.9 * side[None, :]
    sx = np.clip(X + shear * d, 0, W - 1).astype(np.int32)
    slope = np.gradient(r)
    curve = np.gradient(slope)
    toward = (side * slope)[sx]
    # A crest is a sharp line between light and shade; a trough is a soft one.
    sharp = (4.0 + 60.0 * np.clip(-curve * 900, 0, 1))[sx]
    facing = 0.5 + 0.5 * np.tanh(toward * sharp)
    near = np.exp(-(((X - SUN[0] * W) / (W * 0.50)) ** 2))
    fade = np.exp(-d / (span * 1.15))
    light = facing * (0.30 + 0.70 * near) * fade * k
    col = rgb(shadow)[None, None, :] * (1.0 + 0.30 * fade[..., None])
    col = col + light[..., None] * (rgb(lit) - col)
    # Wind ripples, faint, following the dune's own line.
    rip = np.sin(d * 0.21 + 5.0 * np.sin(X * 0.0031 + seed)) * fade
    col = col * (1.0 + 0.030 * rip[..., None])
    # A thin bright rim right on the crest, on the sun's side.
    rim = np.exp(-((d / 2.6) ** 2)) * (0.18 + 0.82 * (0.5 + 0.5 * np.tanh(side * slope * 4.0)) * near[0])[None, :] * k
    col = col + rim[..., None] * rgb("#ffe2bd") * 0.75
    m = mask[..., None]
    return img * (1 - m) + col * m


def haze(img, Y):
    """Dusk dust hanging over the far dunes."""
    band = np.exp(-(((Y - H * 0.712) / (H * 0.028)) ** 2)) * 0.10
    return img + band[..., None] * rgb("#ff8fb0")


def pool(img, X, Y, _):
    cx, cy, rx, ry = POOL[0] * W, POOL[1] * H, POOL[2] * W, POOL[3] * H
    # A shoreline that wanders a little, so it reads as water and not as a disc.
    ang = np.arctan2((Y - cy) / ry, (X - cx) / rx)
    wob = 1.0 + 0.10 * np.sin(ang * 3 + 0.8) + 0.05 * np.sin(ang * 7 + 2.0)
    e = (((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2) / wob**2
    m = 1.0 - smooth(0.94, 1.03, e)
    v = np.clip((Y - (cy - ry * 1.1)) / (2.2 * ry), 0, 1)
    # Still water: the sky upside down, hot at the far edge, violet near you.
    water = ramp([(0, "#ffb486"), (0.22, "#f0709a"), (0.55, "#8a34a4"), (1, "#2c1568")], v)
    # The sun's road across it, widening toward you, broken softly by ripples.
    sx = SUN[0] * W
    road = np.exp(-(((X - sx) / (W * 0.022 * (1 + 2.6 * v))) ** 2))
    ripple = 0.62 + 0.38 * np.sin(Y * 1.25 + 1.6 * np.sin(X * 0.012))
    water = water + (road * ripple * 0.80)[..., None] * rgb("#fff0b4")
    shore = (smooth(0.80, 0.96, e) * (1 - v) * 0.55)[..., None] * rgb("#ffe4c0")
    water = water + shore
    return img * (1 - m[..., None]) + water * m[..., None]


def palm(draw, x, y, height, lean, seed, scale=1.0):
    """A palm silhouette on a 2x canvas: a leaning trunk and a crown of drooping fronds."""
    r = np.random.default_rng(seed)
    pts = []
    for i in range(41):
        t = i / 40
        pts.append((x + lean * height * (t**1.8), y - height * t))
    for i in range(40):
        t = i / 40
        wdt = max(3, int((26 - 14 * t) * scale))
        draw.line([pts[i], pts[i + 1]], fill=255, width=wdt)
    tx, ty = pts[-1]
    draw.ellipse([tx - 16 * scale, ty - 14 * scale, tx + 16 * scale, ty + 14 * scale], fill=255)
    n = 12
    for i in range(n):
        ang = np.pi * (-0.08 + 1.16 * i / (n - 1)) + r.normal(0, 0.05)
        length = height * (0.44 + 0.14 * r.random()) * (1.0 - 0.25 * abs(np.cos(ang)) * 0)
        droop = height * (0.20 + 0.20 * r.random()) * (0.6 + 0.9 * abs(np.cos(ang)))
        ex, ey = tx + np.cos(ang) * length, ty - np.sin(ang) * length * 0.55 + droop
        mx, my = tx + np.cos(ang) * length * 0.55, ty - np.sin(ang) * length * 0.75 - height * 0.05
        prev = None
        for j in range(31):
            t = j / 30
            bx = (1 - t) ** 2 * tx + 2 * (1 - t) * t * mx + t**2 * ex
            by = (1 - t) ** 2 * ty + 2 * (1 - t) * t * my + t**2 * ey
            if prev:
                draw.line([prev, (bx, by)], fill=255, width=max(2, int(5 * scale * (1 - t) + 1)))
                # Leaflets hang off both sides, longest in the middle of the frond.
                ll = height * 0.115 * np.sin(np.pi * min(1, t * 1.05)) ** 0.8 * scale**0.2
                dx, dy = bx - prev[0], by - prev[1]
                nrm = np.hypot(dx, dy) or 1
                px, py = -dy / nrm, dx / nrm
                for side in (-1, 1):
                    lx = bx + side * px * ll * 0.55 + dx / nrm * ll * 0.45
                    ly = by + side * py * ll * 0.55 + abs(ll) * 0.75
                    draw.line([(bx, by), (lx, ly)], fill=255, width=max(1, int(2 * scale)))
            prev = (bx, by)


# x (of W), which dune line it stands on, height (of H), lean, seed, scale
TREES = [(0.455, 2, 0.235, 0.10, 5, 1.0), (0.498, 2, 0.300, -0.06, 9, 1.15), (0.840, 2, 0.170, 0.12, 14, 0.8), (0.085, 3, 0.330, 0.09, 21, 1.35)]


def palms(img, lines, on):
    """The palms standing on dune line `on`, drawn once that dune is."""
    trees = [t for t in TREES if t[1] == on]
    if not trees:
        return img
    layer = Image.new("L", (W * 2, H * 2), 0)
    d = ImageDraw.Draw(layer)
    for x, li, h, lean, seed, sc in trees:
        gx = int(x * W)
        gy = lines[li][gx] + 10
        palm(d, gx * 2, gy * 2, h * H * 2, lean, seed, sc * 2)
    a = np.asarray(layer.resize((W, H), Image.LANCZOS), dtype=np.float32) / 255.0
    col = rgb("#140927")
    return img * (1 - a[..., None]) + col * a[..., None]


ORBS = [
    # cx, cy (of W, H), radius px
    (0.205, 0.305, 150),
    (0.335, 0.500, 66),
    (0.865, 0.235, 98),
    (0.930, 0.470, 40),
    (0.092, 0.565, 46),
    (0.565, 0.150, 30),
    (0.745, 0.085, 18),
    (0.395, 0.215, 22),
]


def orb(img, cx, cy, r):
    """A glass bubble: the world upside down inside it, a bright rim, a window of light."""
    x0, x1 = int(cx - r - 3), int(cx + r + 4)
    y0, y1 = int(cy - r - 3), int(cy + r + 4)
    ys, xs = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    dx, dy = (xs - cx) / r, (ys - cy) / r
    rho = np.hypot(dx, dy)
    inside = 1.0 - smooth(1.0 - 1.5 / r, 1.0 + 1.5 / r, rho)
    # Refraction: a ball lens flips what's behind it and squeezes it toward the edge.
    k = 1.55 * (1.0 - 0.42 * np.clip(rho, 0, 1) ** 2)
    sx = np.clip(cx - dx * r * k * 1.9, 0, W - 1).astype(int)
    sy = np.clip(cy - dy * r * k * 1.9 + r * 0.6, 0, H - 1).astype(int)
    lens = img[sy, sx] * 0.92 + 0.03
    # Fresnel: the edge mirrors the sky, cyan toward the right, pink toward the left.
    edge = np.clip(rho, 0, 1) ** 5
    tint = rgb("#ff9ad6") * (0.5 - 0.5 * dx)[..., None] + rgb("#8ff6ff") * (0.5 + 0.5 * dx)[..., None]
    lens = lens * (1 - 0.55 * edge[..., None]) + tint * (0.62 * edge[..., None])
    ring = np.exp(-(((rho - 0.955) / 0.028) ** 2))
    lens = lens + ring[..., None] * 0.55
    # The highlight: a soft window up and to the left, and its echo down to the right.
    ca, sa = np.cos(-0.6), np.sin(-0.6)
    hx, hy = dx + 0.40, dy + 0.44
    ux, uy = hx * ca - hy * sa, hx * sa + hy * ca
    hi = np.exp(-((ux / 0.30) ** 2 + (uy / 0.15) ** 2) ** 1.4)
    lens = lens + hi[..., None] * 0.92
    ex, ey = dx - 0.36, dy - 0.50
    echo = np.exp(-((ex / 0.34) ** 2 + (ey / 0.10) ** 2)) * np.clip(rho, 0, 1) ** 2
    lens = lens + echo[..., None] * rgb("#ffd0ec") * 0.34
    a = inside[..., None]
    img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + lens * a
    return img


def finish(img, X, Y):
    # Bloom: bright things breathe a little.
    bright = np.clip(img - 0.72, 0, None)
    img = img + blur(np.clip(bright * 2.2, 0, 1), 26) * 0.42
    # Vignette, and film grain so the gradients don't band.
    d = np.hypot((X - W / 2) / (W / 2), (Y - H / 2) / (H / 2))
    img = img * (1.0 - 0.22 * smooth(0.55, 1.45, d))[..., None]
    g = RNG.normal(0, 0.011, (H, W)).astype(np.float32)
    img = img + g[..., None]
    return np.clip(img, 0, 1)


def main():
    out = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "img")
    out.mkdir(parents=True, exist_ok=True)
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    img = sky(X, Y)
    img = aurora(img, X, Y)
    img = stars(img, Y)
    img, _ = sun(img, X, Y)
    lines = []
    for i, spec in enumerate(DUNES):
        img = dune_layer(img, X, Y, spec, lines)
        if i == 1:
            img = haze(img, Y)
        if i == 2:
            img = pool(img, X, Y, None)
        img = palms(img, lines, i)
    img = np.clip(img, 0, 1.6)
    for cx, cy, r in ORBS:
        img = orb(img, cx * W, cy * H, r)
    img = finish(img, X, Y)
    im = Image.fromarray((img * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(out / "dusk.jpg", quality=91, subsampling=0, optimize=True)
    im.resize((960, 600), Image.LANCZOS).save(out / "dusk-thumb.jpg", quality=88)
    print(out / "dusk.jpg")


if __name__ == "__main__":
    main()
