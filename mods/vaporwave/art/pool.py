"""Liminal flooded tiled pool room, one-point perspective, per-pixel ray casting.

Usage: python pool.py [--preview]
"""
import numpy as np

from common import blur, fbm, mix, rgb, save, size_from_argv, smoothstep, vhs_finish

SEED = 1997
(W, H), PREVIEW = size_from_argv()
S = W / 1280.0

# ---------------------------------------------------------------- scene
# rect = (axis, pos, (lo_a, hi_a, lo_b, hi_b), mat, holes)
#   axis 0: plane x=pos, coords (y, z); axis 1: plane y=pos, coords (x, z); axis 2: plane z=pos, coords (x, y)
# mats: 1 main room, 2 reveal, 3 room A, 4 room A2 (deepest), 5 room B, 0 water
MAIN_CEIL_HI, MAIN_CEIL_LO, SOFFIT_Z, BACK_Z = 5.6, 4.5, 10.6, 14.0
DOOR_A = (-4.3, -1.8, 0.0, 3.3)          # x0, x1, y0, y1
DOOR_B = (1.5, 4.0, 0.0, 3.1)
DOOR_A2 = (-3.75, -2.35, 0.0, 2.6)
T = 0.5                                   # wall thickness at doorways
RECTS = [
    # main room
    (0, -6.0, (0.0, MAIN_CEIL_HI, -5, BACK_Z), 1, []),                     # left wall
    (0, 6.0, (0.0, MAIN_CEIL_HI, -5, BACK_Z), 1, []),                      # right wall
    (1, MAIN_CEIL_HI, (-6, 6, -5, SOFFIT_Z), 1, []),                       # high ceiling
    (2, SOFFIT_Z, (-6, 6, MAIN_CEIL_LO, MAIN_CEIL_HI), 1, []),             # soffit step face
    (1, MAIN_CEIL_LO, (-6, 6, SOFFIT_Z, BACK_Z), 1, []),                   # low ceiling
    (2, BACK_Z, (-6, 6, 0.0, MAIN_CEIL_LO), 1, [DOOR_A, DOOR_B]),          # back wall
    # pier on the right wall
    (0, 4.9, (0.0, MAIN_CEIL_HI, 8.4, 10.6), 1, []),
    (2, 8.4, (4.9, 6.0, 0.0, MAIN_CEIL_HI), 1, []),
    # door A reveals + lintel
    (0, DOOR_A[0], (0, DOOR_A[3], BACK_Z, BACK_Z + T), 2, []),
    (0, DOOR_A[1], (0, DOOR_A[3], BACK_Z, BACK_Z + T), 2, []),
    (1, DOOR_A[3], (DOOR_A[0], DOOR_A[1], BACK_Z, BACK_Z + T), 2, []),
    # door B reveals + lintel
    (0, DOOR_B[0], (0, DOOR_B[3], BACK_Z, BACK_Z + T), 2, []),
    (0, DOOR_B[1], (0, DOOR_B[3], BACK_Z, BACK_Z + T), 2, []),
    (1, DOOR_B[3], (DOOR_B[0], DOOR_B[1], BACK_Z, BACK_Z + T), 2, []),
    # room A behind door A, with its own doorway to room A2
    (0, -5.6, (0, 3.9, BACK_Z + T, 22.0), 3, []),
    (0, -0.4, (0, 3.9, BACK_Z + T, 22.0), 3, []),
    (1, 3.9, (-5.6, -0.4, BACK_Z + T, 22.0), 3, []),
    (2, BACK_Z + T, (-5.6, -0.4, DOOR_A[3], 3.9), 3, []),                 # inner face above door
    (2, 22.0, (-5.6, -0.4, 0, 3.9), 3, [DOOR_A2]),
    (0, DOOR_A2[0], (0, DOOR_A2[3], 22.0, 22.4), 3, []),
    (0, DOOR_A2[1], (0, DOOR_A2[3], 22.0, 22.4), 3, []),
    (1, DOOR_A2[3], (DOOR_A2[0], DOOR_A2[1], 22.0, 22.4), 3, []),
    # room A2
    (0, -4.8, (0, 3.0, 22.4, 29.0), 4, []),
    (0, -1.3, (0, 3.0, 22.4, 29.0), 4, []),
    (1, 3.0, (-4.8, -1.3, 22.4, 29.0), 4, []),
    (2, 29.0, (-4.8, -1.3, 0, 3.0), 4, []),
    # room B behind door B
    (0, 0.7, (0, 3.6, BACK_Z + T, 19.5), 5, []),
    (0, 5.5, (0, 3.6, BACK_Z + T, 19.5), 5, []),
    (1, 3.6, (0.7, 5.5, BACK_Z + T, 19.5), 5, []),
    (2, 19.5, (0.7, 5.5, 0, 3.6), 5, []),
]
WATER = (1, 0.0, (-7, 7, -5, 40), 0, [])
POOL_DEPTH = 0.55

PLANE_AXES = {0: (1, 2), 1: (0, 2), 2: (0, 1)}


def trace(O, D, rects):
    n = O.shape[0]
    best = np.full(n, np.inf, np.float32)
    axis = np.full(n, -1, np.int8)
    mat = np.full(n, -1, np.int8)
    sign = np.zeros(n, np.float32)
    for (ax, pos, (la, ha, lb, hb), m, holes) in rects:
        a, b = PLANE_AXES[ax]
        dn = D[:, ax]
        with np.errstate(divide="ignore", invalid="ignore"):
            t = (pos - O[:, ax]) / dn
        ok = (t > 1e-4) & (t < best)
        pa = O[:, a] + D[:, a] * t
        pb = O[:, b] + D[:, b] * t
        ok &= (pa >= la) & (pa <= ha) & (pb >= lb) & (pb <= hb)
        for (hx0, hx1, hy0, hy1) in holes:
            ok &= ~((pa > hx0) & (pa < hx1) & (pb > hy0) & (pb < hy1))
        best = np.where(ok, t, best)
        axis = np.where(ok, ax, axis)
        mat = np.where(ok, m, mat)
        sign = np.where(ok, -np.sign(dn), sign)     # normal faces the ray
    P = O + D * np.where(np.isfinite(best), best, 0)[:, None]
    return best, P, axis, mat, sign


def tile_uv(P, axis, size=0.3):
    a = np.where(axis == 0, P[:, 2], P[:, 0])
    b = np.where(axis == 1, P[:, 2], P[:, 1])
    # floor/ceiling tiles keep x as one coordinate; walls run vertically in y
    return a / size, b / size


def grout(u, v, fw, width=0.045):
    """1 on grout lines, antialiased with footprint fw (tile units), fading when tiny."""
    du = np.minimum(u - np.floor(u), np.ceil(u) - u)
    dv = np.minimum(v - np.floor(v), np.ceil(v) - v)
    d = np.minimum(du, dv)
    g = 1.0 - smoothstep(width * 0.5 - fw, width * 0.5 + fw, d)
    coverage = np.clip(width / np.maximum(fw * 2, 1e-4), 0, 1)
    vis = 1.0 - smoothstep(0.18, 0.6, fw)          # far away: grout melts into average
    return g * vis + (1 - vis) * width * 0.0 + coverage * 0.0


def footprint(u, v, shape, cap=0.6):
    uu = u.reshape(shape); vv = v.reshape(shape)
    gu = np.abs(np.gradient(uu, axis=0)) + np.abs(np.gradient(uu, axis=1))
    gv = np.abs(np.gradient(vv, axis=0)) + np.abs(np.gradient(vv, axis=1))
    return np.minimum(np.maximum(gu, gv), cap).reshape(-1)


def tile_hash(u, v):
    iu = np.floor(u).astype(np.int64); iv = np.floor(v).astype(np.int64)
    h = (iu * 73856093) ^ (iv * 19349663)
    return ((h % 1000) / 1000.0).astype(np.float32)


CREAM = rgb(236, 226, 198)
GROUT = rgb(150, 146, 128)
MAT_LIGHT = {1: 1.0, 2: 0.78, 3: 0.50, 4: 0.22, 5: 0.42}
AXIS_LIGHT = {  # (axis, normal sign) -> diffuse factor; key light from front-left, above
    (0, 1.0): 0.84,   # left-side walls (normal +x)
    (0, -1.0): 0.95,  # right-side walls (normal -x)
    (1, -1.0): 0.74,  # ceilings
    (1, 1.0): 0.9,    # floors
    (2, -1.0): 0.90,  # faces toward camera
    (2, 1.0): 0.7,
}
ROOM_BOXES = {  # for corner darkening: (x0, x1, y0, y1, z0, z1)
    1: (-6, 6, 0, MAIN_CEIL_HI, -5, BACK_Z), 2: (-6, 6, 0, MAIN_CEIL_HI, -5, BACK_Z + T),
    3: (-5.6, -0.4, 0, 3.9, BACK_Z + T, 22), 4: (-4.8, -1.3, 0, 3.0, 22.4, 29),
    5: (0.7, 5.5, 0, 3.6, BACK_Z + T, 19.5),
}


def surface_colour(P, axis, mat, sign, shape, fw_scale=1.0):
    n = P.shape[0]
    u, v = tile_uv(P, axis)
    fw = footprint(u, v, shape) * fw_scale
    g = grout(u, v, fw)
    th = tile_hash(u, v)
    base = CREAM[None, :] * (0.97 + 0.05 * th[:, None])
    col = mix(base, GROUT[None, :], g[:, None] * 0.75)
    light = np.ones(n, np.float32)
    for (ax, sg), f in AXIS_LIGHT.items():
        light = np.where((axis == ax) & (sign == sg), f, light)
    for m, f in MAT_LIGHT.items():
        light = np.where(mat == m, light * f, light)
    # deeper rooms fade with depth behind the doorway
    light = np.where(mat >= 3, light * np.exp(-np.clip(P[:, 2] - (BACK_Z + T), 0, None) / 9.0), light)
    # soft corner darkening: distance to the second-nearest face of the room box
    ao = np.ones(n, np.float32)
    for m, (x0, x1, y0, y1, z0, z1) in ROOM_BOXES.items():
        sel = mat == m
        if not sel.any():
            continue
        q = P[sel]
        ds = np.stack([q[:, 0] - x0, x1 - q[:, 0], q[:, 1] - y0, y1 - q[:, 1],
                       q[:, 2] - z0, z1 - q[:, 2]], 1)
        ds = np.sort(np.abs(ds), axis=1)
        a = (1 - 0.30 * np.exp(-ds[:, 1] / 0.9)) * (1 - 0.18 * np.exp(-ds[:, 2] / 0.7))
        ao[sel] = a
    light *= ao
    # gentle falloff from the camera
    light *= 0.88 + 0.12 * np.exp(-np.linalg.norm(P - CAM, axis=1) / 10.0)
    col = col * light[:, None]
    # warm patch of sunlight on the left wall (a slanted parallelogram)
    on_left = (axis == 0) & (np.abs(P[:, 0] + 6.0) < 1e-3)
    zz, yy = P[:, 2], P[:, 1]
    zl = 5.6 + 0.6 * yy
    patch = (smoothstep(zl - 0.12, zl + 0.12, zz) * smoothstep(zl + 2.3, zl + 2.0, zz)
             * smoothstep(0.0, 0.3, yy) * smoothstep(3.5, 3.0, yy))
    patch = patch * on_left
    col = col + patch[:, None] * rgb(70, 52, 18)[None, :] + patch[:, None] * col * 0.10
    return col


# ---------------------------------------------------------------- camera
CAM = np.array([-0.35, 1.55, 0.0], np.float32)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
f = W * 0.62                                     # ~78 deg horizontal fov
cy = H * 0.43                                    # lens shift: horizon above centre, more water
D = np.stack([(xx - W / 2) / f, -(yy - cy) / f, np.ones_like(xx)], -1).reshape(-1, 3)
D /= np.linalg.norm(D, axis=1, keepdims=True)
O = np.broadcast_to(CAM, D.shape).copy()

t, P, axis, mat, sign = trace(O, D, RECTS + [WATER])
img = np.zeros((H * W, 3), np.float32)
dry = mat != 0
img[dry] = surface_colour(P, axis, mat, sign, (H, W))[dry]

# ---------------------------------------------------------------- water
wet = mat == 0
Pw = P[wet]
Dw = D[wet]
rr = np.random.default_rng(SEED)
wx, wz = Pw[:, 0], Pw[:, 2]
# ripple slopes: a few long sines + fbm, stretched along x (one-point perspective feels calmer)
sx = (0.020 * np.sin(wx * 2.1 + wz * 0.7) + 0.014 * np.sin(wx * 3.7 - wz * 2.3 + 1.3)
      + 0.016 * fbm(rr, wx * 0.35, wz * 0.9, octaves=4, base=1.0))
sz = (0.018 * np.sin(wz * 2.6 + wx * 0.4 + 0.5) + 0.012 * np.sin(wz * 4.9 - wx * 1.1)
      + 0.022 * fbm(rr, wx * 0.35, wz * 0.9, octaves=4, base=1.0))
N = np.stack([-sx, np.ones_like(sx), -sz], 1)
N /= np.linalg.norm(N, axis=1, keepdims=True)
cosi = -(Dw * N).sum(1)
R = Dw + 2 * cosi[:, None] * N
R[:, 1] = np.abs(R[:, 1])
_, Pr, axr, matr, sgr = trace(Pw + R * 1e-3, R, RECTS)
full = np.zeros((H * W, 3), np.float32)
full_ax = np.full(H * W, -1, np.int8); full_mat = np.full(H * W, -1, np.int8)
full_sg = np.zeros(H * W, np.float32); fullP = np.zeros((H * W, 3), np.float32)
fullP[wet] = Pr; full_ax[wet] = axr; full_mat[wet] = matr; full_sg[wet] = sgr
refl = surface_colour(fullP, full_ax, full_mat, full_sg, (H, W), fw_scale=1.5)[wet]

# refraction to the submerged tile floor
eta = 1.0 / 1.33
k = 1 - eta * eta * (1 - cosi * cosi)
N2 = np.stack([-sx * 3.0, np.ones_like(sx), -sz * 3.0], 1)
N2 /= np.linalg.norm(N2, axis=1, keepdims=True)
cos2 = -(Dw * N2).sum(1)
k = 1 - eta * eta * (1 - cos2 * cos2)
Tr = eta * Dw + (eta * cos2 - np.sqrt(np.clip(k, 0, None)))[:, None] * N2
tf = -POOL_DEPTH / Tr[:, 1]
Pf = Pw + Tr * tf[:, None]
fu, fv = Pf[:, 0] / 0.3, Pf[:, 2] / 0.3
fwu = np.zeros(H * W, np.float32); fwv = np.zeros(H * W, np.float32)
fwu[wet] = fu; fwv[wet] = fv
ffw = footprint(fwu, fwv, (H, W))[wet]
fg = grout(fu, fv, ffw * 1.3 + 0.02, width=0.06)
floor = mix(CREAM[None, :] * 0.95, GROUT[None, :], fg[:, None] * 0.38)
path = tf * np.linalg.norm(Tr, axis=1)
absorb = np.exp(-path[:, None] * np.array([1.25, 0.32, 0.45], np.float32)[None, :])
deep = rgb(46, 160, 138)[None, :]
under = floor * absorb * 0.95 + deep * (1 - absorb) * 0.9
under = mix(under, rgb(150, 214, 190)[None, :], 0.12)

F = 0.03 + 0.97 * (1 - np.clip(cosi, 0, 1)) ** 5
F = np.clip(F * 1.6 + 0.16, 0, 0.92)
water = under * (1 - F[:, None]) + refl * rgb(178, 228, 208)[None, :] * F[:, None]
img[wet] = water

img = img.reshape(H, W, 3)

# ---------------------------------------------------------------- finish
lum = img.mean(2)
bloom = blur(np.clip(img - 0.78, 0, 1), 18 * S)
img = img + bloom * 0.6
# faint haze and warm-green grade, low contrast
img = mix(img, rgb(196, 204, 176), 0.07)
img = img * np.array([1.0, 0.99, 0.93], np.float32)
vy = (yy / H - 0.5); vx = (xx / W - 0.5)
vig = 1 - 0.45 * (vx * vx + vy * vy) ** 1.1 * 2.2
img = img * vig[..., None]
img = vhs_finish(np.clip(img, 0, 1), np.random.default_rng(SEED + 9), S, soft=1.0, bleed=2.0,
                 grain=0.012)
save(img, "pool", PREVIEW)
