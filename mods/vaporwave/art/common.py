"""Shared helpers for the procedural vaporwave wallpapers (numpy + Pillow only)."""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
# The pictures go straight into the mod (../img); ART_OUT picks another folder.
OUT = os.environ.get("ART_OUT") or os.path.join(HERE, "..", "img")
os.makedirs(OUT, exist_ok=True)

# What is kept. It covers a 4K screen, and a 1x screen shows it scaled down, so sharp.
FINAL = (3840, 2400)
# What is drawn: larger than what is kept and scaled down, so edges come out
# smooth without a blur over the whole picture.
RENDER = (5120, 3200)
PREVIEW = (1280, 800)
THUMB = (480, 300)
# Full colour resolution (4:4:4): the pink, teal and yellow edges stay clean.
JPEG_QUALITY = 92


def size_from_argv():
    """--preview renders at 1280x800 to a PNG; default renders at RENDER for the final JPEG."""
    preview = "--preview" in sys.argv
    return (PREVIEW if preview else RENDER), preview


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mix(a, b, t):
    """Blend colours/arrays; t may be (H,W) and a/b (3,) or (H,W,3)."""
    a = np.asarray(a, dtype=np.float32)
    b = np.asarray(b, dtype=np.float32)
    t = np.asarray(t, dtype=np.float32)
    if t.ndim == 2 and t.shape[-1] != 1:
        t = t[..., None]
    return a + (b - a) * t


def rgb(*c):
    return np.array(c, dtype=np.float32) / 255.0


def bilinear(grid, u, v, wrap=True):
    """Sample a 2D grid at float coords u (cols), v (rows) with smooth interpolation."""
    gh, gw = grid.shape
    x0 = np.floor(u).astype(np.int64)
    y0 = np.floor(v).astype(np.int64)
    fx = u - x0
    fy = v - y0
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    if wrap:
        x0m, x1m = x0 % gw, (x0 + 1) % gw
        y0m, y1m = y0 % gh, (y0 + 1) % gh
    else:
        x0m, x1m = np.clip(x0, 0, gw - 1), np.clip(x0 + 1, 0, gw - 1)
        y0m, y1m = np.clip(y0, 0, gh - 1), np.clip(y0 + 1, 0, gh - 1)
    a = grid[y0m, x0m]
    b = grid[y0m, x1m]
    c = grid[y1m, x0m]
    d = grid[y1m, x1m]
    return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy


def fbm(rng, u, v, octaves=5, base=4.0, gain=0.5, lac=2.0, grid=256):
    """Fractal value noise in [-1,1]-ish, sampled at float coords u, v (unit = 1 cell at base)."""
    total = np.zeros_like(u, dtype=np.float32)
    amp, freq, norm = 1.0, base, 0.0
    for _ in range(octaves):
        g = rng.random((grid, grid)).astype(np.float32) * 2 - 1
        total += amp * bilinear(g, u * freq, v * freq)
        norm += amp
        amp *= gain
        freq *= lac
    return total / norm


def to_img(arr):
    return Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")


def to_arr(img):
    return np.asarray(img, dtype=np.float32) / 255.0


def blur(arr, radius):
    """Approximate gaussian blur (sigma ~ radius px) of a float (H,W) or (H,W,3) array."""
    if radius <= 0:
        return arr
    # three box passes per axis ~ gaussian; box width w gives sigma^2 = 3*(w^2-1)/12
    w = np.sqrt(4.0 * radius * radius + 1.0)
    k = max(1, int(round((w - 1) / 2)))
    out = np.asarray(arr, dtype=np.float32)
    for axis in (0, 1):
        for _ in range(3):
            out = _box(out, k, axis)
    return out


def _box(a, k, axis):
    pad = [(0, 0)] * a.ndim
    pad[axis] = (k + 1, k)
    p = np.pad(a, pad, mode="edge")
    c = np.cumsum(p, axis=axis, dtype=np.float64)
    n = a.shape[axis]
    hi = np.take(c, np.arange(2 * k + 1, 2 * k + 1 + n), axis=axis)
    lo = np.take(c, np.arange(0, n), axis=axis)
    return ((hi - lo) / (2 * k + 1)).astype(np.float32)


def vhs_finish(arr, rng, scale, soft=0.25, bleed=0.5, grain=0.0, shift=0.3):
    """A trace of softness and horizontal colour bleed: a hint of tape, not a blur.
    scale = W/1280. (The first wallpapers used soft 1.0, bleed 3.0, grain 0.012,
    which read as a low-quality picture on a 1x screen.)"""
    arr = blur(arr, soft * scale)
    img = to_img(arr).convert("YCbCr")
    y, cb, cr = [np.asarray(c, dtype=np.float32) for c in img.split()]
    k = max(1, int(round(bleed * scale)))
    # horizontal box blur + small rightward shift on chroma = colour bleed
    def hsmear(c):
        cs = np.cumsum(np.pad(c, ((0, 0), (k, k)), mode="edge"), axis=1)
        sm = (cs[:, 2 * k:] - cs[:, :-2 * k]) / (2 * k)
        sm = np.pad(sm, ((0, 0), (0, c.shape[1] - sm.shape[1])), mode="edge")
        s = int(round(shift * scale))
        return np.roll(sm, s, axis=1) if s else sm
    cb, cr = hsmear(cb), hsmear(cr)
    y = y + rng.normal(0, grain * 255, y.shape).astype(np.float32)
    ycc = np.stack([y, cb, cr], axis=-1)
    img = Image.fromarray(np.clip(ycc + 0.5, 0, 255).astype(np.uint8), "YCbCr").convert("RGB")
    return to_arr(img)


def save(arr, name, preview):
    img = to_img(arr)
    if preview:
        p = os.path.join(OUT, f"{name}-preview.png")
        img.save(p)
        print("wrote", p, img.size)
        return
    # Scale the drawing down to what is kept, in floats, a channel at a time.
    arr = np.clip(np.asarray(arr, np.float32), 0, 1)
    if (arr.shape[1], arr.shape[0]) != FINAL:
        arr = np.stack([np.asarray(Image.fromarray(np.ascontiguousarray(arr[..., c]), "F").resize(FINAL, Image.LANCZOS), np.float32)
                        for c in range(3)], -1)
    # A grain of one grey level keeps the smooth gradients from banding.
    arr = arr + np.random.default_rng(7).normal(0, 1.0 / 255, arr.shape[:2]).astype(np.float32)[..., None]
    img = to_img(np.clip(arr, 0, 1))
    # Herdr keeps a picture in memory under its path until it restarts: a wallpaper
    # drawn again shows after a restart of the app, or at once under a new path.
    os.makedirs(os.path.join(OUT, "wall"), exist_ok=True)
    p = os.path.join(OUT, "wall", f"{name}.jpg")
    img.save(p, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True, subsampling="4:4:4")
    t = os.path.join(OUT, "wall", f"{name}-thumb.jpg")
    img.resize(THUMB, Image.LANCZOS).save(t, "JPEG", quality=88, optimize=True)
    print("wrote", p, img.size, os.path.getsize(p) // 1024, "KB;", t)
