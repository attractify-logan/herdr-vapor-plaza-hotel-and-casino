"""Pixel art for Vapor Plaza: the brand banner on each agent card, its moving
version (a reel), the menu chip and its flip, and the menu's side banner.
Drawn at 1x with no anti-aliasing, saved 2x with hard pixels into ../img: a
card's picture is 124 px wide on screen, so 2x is pixel for pixel on a Retina
screen and an exact half on a plain one.

A reel is one PNG with every frame side by side (reel-<brand>.png). The mod
shows one frame at a time (reel.js); kit.js REELS must list the same frame
counts as REEL here.

Usage: brands.py [sheet.png] (a contact sheet, to look them over)."""

import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

MOD = Path(__file__).resolve().parent.parent
IMG = MOD / "img"
PXB = ImageFont.truetype(str(MOD / "fonts/PixelatedMSSansSerif-Bold.ttf"), 11)
PXR = ImageFont.truetype(str(MOD / "fonts/PixelatedMSSansSerif-Regular.ttf"), 11)
SCALE = 2
W, H = 124, 48  # a banner; the bottom 22 px is all a resting card shows

# Frames in each brand's reel. A frame lasts about a ninth of a second (reel.js FRAME_MS).
REEL = {"claude": 24, "codex": 17, "pi": 16, "gravy": 24, "hermy": 20, "generic": 16}

INK = (27, 22, 56)
WHITE = (255, 255, 255)
CREAM = (246, 238, 217)
YELLOW = (255, 210, 31)
TOMATO = (226, 56, 44)
COBALT = (31, 68, 214)
TEAL = (44, 138, 134)

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
TAU = 2 * math.pi


def vgrad(img, box, top, bottom, steps=5):
    """A banded, dithered top-to-bottom gradient: the look of a 16-colour screen."""
    x0, y0, x1, y1 = box
    px = img.load()
    h = max(1, y1 - y0 - 1)
    for y in range(y0, y1):
        t = (y - y0) / h * (steps - 1)
        lo, frac = int(t), t - int(t)
        for x in range(x0, x1):
            k = lo + (1 if frac * 16 > BAYER[y % 4][x % 4] else 0)
            k = min(steps - 1, k) / (steps - 1)
            px[x, y] = tuple(round(top[i] + (bottom[i] - top[i]) * k) for i in range(3))


def mask(text, font):
    box = font.getbbox(text)
    m = Image.new("1", (box[2] + 2, box[3] + 2), 0)
    ImageDraw.Draw(m).text((0, 0), text, font=font, fill=1)
    bb = m.getbbox()
    return m.crop(bb) if bb else m


def text(img, xy, s, color, font=PXB, scale=1, shadow=None, center=None, off=1):
    """Pixel text. center: a width to centre in, from xy[0]. Returns the drawn width."""
    m = mask(s, font)
    if scale != 1:
        m = m.resize((m.width * scale, m.height * scale), Image.NEAREST)
    x, y = xy
    if center is not None:
        x += (center - m.width) // 2
    if shadow:
        img.paste(shadow, (x + off * scale, y + off * scale), m)
    img.paste(color, (x, y), m)
    return m.width


def sparkle(d, x, y, c, r=2):
    if r < 0:
        return
    d.line((x - r, y, x + r, y), fill=c)
    d.line((x, y - r, x, y + r), fill=c)


def big(img):
    return img.resize((img.width * SCALE, img.height * SCALE), Image.NEAREST)


def save(img, name):
    big(img).save(IMG / name, optimize=True)


def save_reel(draw, key):
    """Every frame of a brand's reel, side by side in one picture."""
    n = REEL[key]
    strip = Image.new("RGB", (W * n, H))
    for f in range(n):
        strip.paste(draw(f), (W * f, 0))
    save(strip, f"reel-{key}.png")
    return strip


# ---- the brands. f: None draws the still picture; a frame number draws that frame of the reel.
# Frame 0 is the still, or close to it, so a card doesn't jump when its agent starts work.


def claude(f=None):
    """Crystal Claude: clear soda. Bubbles rising through pool-blue."""
    n = REEL["claude"]
    img = Image.new("RGB", (W, H))
    vgrad(img, (0, 0, W, H), (201, 246, 241), (46, 160, 190), 6)
    d = ImageDraw.Draw(img)
    for i, (x, y, r) in enumerate([(12, 14, 5), (30, 7, 3), (98, 10, 6), (112, 22, 3), (78, 5, 2), (52, 15, 2), (20, 30, 2), (106, 38, 2)]):
        if f is not None:
            # Up and out of the top, back in at the bottom: small ones twice a loop, big ones once.
            span = H + 2 * r + 4
            y = round((y + r + 2 - span * (1 if r >= 5 else 2) * f / n) % span) - r - 2
            x += round(1.3 * math.sin(TAU * (2 * f / n + i / 3)))
        d.ellipse((x - r, y - r, x + r, y + r), outline=WHITE)
        d.point((x - r // 2, y - r // 2), fill=WHITE)
    sparkle(d, 66, 9, WHITE, 3 if f is None else (3, 3, 3, 2, 1, 0, 1, 2)[(f // 3) % 8])
    sparkle(d, 44, 6, WHITE, 1 if f is None else (1, 0, 1, 2)[(f // 3) % 4])
    text(img, (0, 13), "CRYSTAL", (14, 84, 110), PXB, 1, center=W)
    text(img, (0, 27), "CLAUDE", WHITE, PXB, 2, shadow=(14, 84, 110), center=W)
    return img


def codex(f=None):
    """KODEX: film-box yellow with a red slash. Moving: the slashes run like film, and the shutter clicks once a loop."""
    n = REEL["codex"]
    img = Image.new("RGB", (W, H), (255, 200, 0))
    d = ImageDraw.Draw(img)
    if f is None:
        d.polygon([(90, 0), (110, 0), (98, 24), (78, 24)], fill=TOMATO)
        d.polygon([(114, 0), (119, 0), (107, 24), (102, 24)], fill=TOMATO)
    else:
        # The same two slashes, repeating every 34 px and sliding right behind a slanted edge.
        stripes = Image.new("L", (W, 25), 0)
        sd = ImageDraw.Draw(stripes)
        for k in range(-3, 3):
            x0 = 90 + 34 * k + round(34 * f / n)
            sd.polygon([(x0, 0), (x0 + 20, 0), (x0 + 8, 24), (x0 - 12, 24)], fill=255)
            sd.polygon([(x0 + 24, 0), (x0 + 29, 0), (x0 + 17, 24), (x0 + 12, 24)], fill=255)
        edge = Image.new("L", (W, 25), 0)
        ImageDraw.Draw(edge).polygon([(90, 0), (W + 40, 0), (W + 40, 24), (78, 24)], fill=255)
        img.paste(TOMATO, (0, 0), Image.composite(stripes, Image.new("L", (W, 25), 0), edge))
    # A little aperture, top left. It closes, flashes and opens again near the end of the loop.
    step = 0 if f is None else {n - 6: 1, n - 5: 2, n - 4: 3, n - 3: 1}.get(f, 0)
    d.ellipse((8, 4, 26, 22), fill=INK)
    if step == 0:
        d.ellipse((11, 7, 23, 19), fill=(255, 200, 0))
        d.ellipse((14, 10, 20, 16), fill=TOMATO)
    elif step == 1:
        d.ellipse((13, 9, 21, 17), fill=(255, 200, 0))
        d.ellipse((15, 11, 19, 15), fill=TOMATO)
    elif step == 2:
        d.ellipse((16, 12, 18, 14), fill=TOMATO)
    else:
        d.ellipse((11, 7, 23, 19), fill=WHITE)
        d.ellipse((14, 10, 20, 16), fill=(255, 244, 170))
        sparkle(d, 25, 5, WHITE, 3)
    text(img, (32, 8), "MOMENTS", INK, PXB, 1)
    d.rectangle((0, 24, W, 25), fill=INK)
    text(img, (0, 28), "KODEX", TOMATO, PXB, 2, shadow=WHITE, center=W)
    return img


def pi(f=None):
    """Hot Pi: a pizzeria tablecloth and a sign. Moving: steam off the sign, and the pi flickers like neon."""
    n = REEL["pi"]
    img = Image.new("RGB", (W, H), (255, 245, 234))
    d = ImageDraw.Draw(img)
    for y in range(0, 26, 8):
        for x in range(0, W, 8):
            if (x // 8 + y // 8) % 2 == 0:
                d.rectangle((x, y, x + 7, y + 7), fill=TOMATO)
    if f is not None:
        # Three wisps: a wave that climbs, thinning out toward the top.
        for wi, x0 in enumerate((17, 61, 105)):
            for y in range(21, 0, -2):
                if y < 9 and (y // 2 + f + wi) % 2:
                    continue
                if y < 5 and (y // 2 + f + wi) % 4:
                    continue
                x = x0 + round(2.4 * math.sin(y / 3.1 + TAU * f / n + wi * 2.1))
                d.rectangle((x + 1, y + 1, x + 2, y + 2), fill=INK)
                d.rectangle((x, y, x + 1, y + 1), fill=WHITE)
    d.rectangle((0, 24, W, H), fill=INK)
    d.rectangle((0, 24, W, 24), fill=YELLOW)
    w = text(img, (30, 29), "HOT", WHITE, PXB, 2)
    # The pi, by hand: the font has none.
    neon = YELLOW if f is None else {n - 6: (150, 110, 20), n - 5: (255, 244, 170), n - 4: (150, 110, 20), n - 3: (255, 244, 170)}.get(f, YELLOW)
    x0, y0 = 30 + w + 10, 29
    for (x, y, ww, hh) in [(0, 2, 18, 4), (4, 6, 4, 10), (12, 6, 4, 10), (14, 14, 4, 2)]:
        d.rectangle((x0 + x, y0 + y, x0 + x + ww - 1, y0 + y + hh - 1), fill=neon)
    return img


def shell():
    """Sea Shell: self serve. Sky, sun, sea, sand. (A shell is never at work, so it has no reel.)"""
    img = Image.new("RGB", (W, H))
    vgrad(img, (0, 0, W, 20), (120, 200, 255), (200, 236, 255), 4)
    d = ImageDraw.Draw(img)
    d.ellipse((92, 3, 108, 19), fill=YELLOW)
    vgrad(img, (0, 20, W, 27), (31, 150, 170), (47, 190, 180), 3)
    d.rectangle((0, 27, W, H), fill=(236, 217, 166))
    for x in range(3, W, 9):
        d.line((x, 22, x + 3, 22), fill=WHITE)
    for x in range(8, W, 13):
        d.line((x, 25, x + 2, 25), fill=WHITE)
    # Two gulls.
    for gx, gy in ((22, 8), (36, 5)):
        d.line((gx, gy, gx + 2, gy + 2), fill=WHITE)
        d.line((gx + 2, gy + 2, gx + 4, gy), fill=WHITE)
    wa = mask("SEA", PXB).width * 2
    wb = mask("SHELL", PXB).width * 2
    x0 = (W - wa - wb - 4) // 2
    text(img, (x0, 30), "SEA", COBALT, PXB, 2, shadow=WHITE)
    text(img, (x0 + wa + 4, 30), "SHELL", TOMATO, PXB, 2, shadow=WHITE)
    return img


def gravy(f=None):
    """Anti-Gravy: zero-g sauce. A gravy boat adrift among the stars. Moving: the boat bobs,
    its drops float up and away, the stars twinkle."""
    n = REEL["gravy"]
    img = Image.new("RGB", (W, H))
    vgrad(img, (0, 0, W, 26), (26, 16, 72), (104, 52, 150), 5)
    d = ImageDraw.Draw(img)
    for i, (x, y) in enumerate(((46, 5), (52, 19), (104, 4), (112, 16), (119, 9), (60, 2))):
        dim = f is not None and (f + 4 * i) % 12 < 3
        img.putpixel((x, y), (150, 120, 200) if dim else WHITE)
    sparkle(d, 108, 10, WHITE, 2 if f is None else (2, 2, 1, 0, 1, 2)[(f // 4) % 6])
    sauce = (158, 88, 30)
    by = 0 if f is None else round(1.4 * math.sin(TAU * f / n))
    # The boat: porcelain, a brown pool, a spout, a handle; three drops leaving upward.
    d.ellipse((66, 9 + by, 96, 23 + by), fill=CREAM, outline=INK)
    d.ellipse((70, 11 + by, 92, 17 + by), fill=sauce)
    d.polygon([(67, 13 + by), (59, 10 + by), (64, 17 + by)], fill=CREAM, outline=INK)
    d.arc((92, 10 + by, 101, 20 + by), 270, 90, fill=CREAM)
    if f is None:
        for x, y in ((58, 6), (54, 2), (63, 3)):
            d.rectangle((x, y, x + 1, y + 1), fill=sauce)
    else:
        for i in range(3):
            u = (f / n + i / 3) % 1
            x = round(59 - 8 * u + 2.2 * math.sin(TAU * (1.5 * u + i / 3)))
            y = round(8 + by * (1 - u) - 12 * u)
            s = 1 if u < 0.72 else 0
            if y + s >= 0:
                d.rectangle((x, y, x + s, y + s), fill=sauce)
    text(img, (4, 3), "ZERO-G", YELLOW, PXB, 1)
    text(img, (4, 13), "SAUCE", WHITE, PXB, 1)
    d.rectangle((0, 26, W, H), fill=(88, 44, 16))
    d.rectangle((0, 26, W, 26), fill=YELLOW)
    wa = mask("ANTI", PXB).width * 2
    wb = mask("GRAVY", PXB).width * 2
    if wa + wb + 5 <= W - 4:
        x0 = (W - wa - wb - 5) // 2
        text(img, (x0, 30), "ANTI", WHITE, PXB, 2, shadow=INK)
        text(img, (x0 + wa + 5, 30), "GRAVY", YELLOW, PXB, 2, shadow=INK)
    else:
        w1 = mask("ANTI", PXB).width
        x0 = (W - w1 - wb - 4) // 2
        text(img, (x0, 30), "ANTI", WHITE, PXB, 1)
        text(img, (x0 + w1 + 4, 30), "GRAVY", YELLOW, PXB, 2, shadow=INK)
    return img


def hermy(f=None):
    """Hermy's: winged delivery. A parcel with wings over an airmail stripe. Moving: the wings
    beat, the parcel rides them, the stripe runs past."""
    n = REEL["hermy"]
    img = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(img)
    # A beat is ten frames: level, up, level, down.
    p = None if f is None else f % 10
    up, down = p in (3, 4), p in (7, 8, 9)
    wy = -1 if up else 1 if down else 0      # the wings
    py = 1 if up else -1 if down else 0      # the parcel goes the other way
    lengths = (14, 11, 8, 5) if up else (11, 8, 5, 2) if down else (13, 10, 7, 4)
    d.rectangle((86, 5 + py, 102, 19 + py), fill=(216, 168, 98), outline=INK)
    d.line((94, 5 + py, 94, 19 + py), fill=INK)
    d.line((86, 12 + py, 102, 12 + py), fill=INK)
    for i, ln in enumerate(lengths):
        y = 6 + i * 3 + wy
        d.rectangle((85 - ln, y, 84, y + 1), fill=COBALT)
        d.rectangle((104, y, 103 + ln, y + 1), fill=COBALT)
    text(img, (5, 3), "WINGED", INK, PXB, 1)
    text(img, (5, 12), "DELIVERY", TOMATO, PXB, 1)
    slide = 0 if f is None else round(20 * f / n)
    for k in range(-2, W // 10 + 4):
        x = -8 + 10 * k - slide
        d.polygon([(x, 26), (x + 4, 22), (x + 8, 22), (x + 4, 26)], fill=TOMATO if k % 2 == 0 else COBALT)
    d.rectangle((0, 27, W, H), fill=COBALT)
    # The font has no apostrophe: it is drawn by hand between the two words.
    wa = mask("HERMY", PXB).width * 2
    wb = mask("S", PXB).width * 2
    x0 = (W - wa - wb - 8) // 2
    text(img, (x0, 30), "HERMY", WHITE, PXB, 2, shadow=INK)
    d.rectangle((x0 + wa + 3, 31, x0 + wa + 5, 36), fill=INK)
    d.rectangle((x0 + wa + 2, 30, x0 + wa + 4, 35), fill=WHITE)
    text(img, (x0 + wa + 8, 30), "S", WHITE, PXB, 2, shadow=INK)
    return img


def generic(f=None):
    """No Name: store brand. The mod prints the program's name over the lower half.
    Moving: a scanner's red line crosses the barcode and comes back."""
    n = REEL["generic"]
    img = Image.new("RGB", (W, H), YELLOW)
    d = ImageDraw.Draw(img)
    text(img, (6, 5), "NO NAME BRAND", INK, PXB, 1)
    x = 6
    for i, bw in enumerate([2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 2, 1, 1, 2]):
        if i % 2 == 0:
            d.rectangle((x, 16, x + bw - 1, 22), fill=INK)
        x += bw + 1
    if f is not None:
        sx = 4 + round((x - 4) * (1 - abs(2 * f / n - 1)))
        d.rectangle((sx - 1, 14, sx + 2, 24), fill=(255, 170, 150))
        d.rectangle((sx, 14, sx + 1, 24), fill=TOMATO)
    d.rectangle((0, 25, W, 25), fill=INK)
    return img


BRANDS = {"claude": claude, "codex": codex, "pi": pi, "shell": shell, "gravy": gravy, "hermy": hermy, "generic": generic}


# ---- the chip

CHIP = 50          # the chip, across
HOP = 5            # how high it jumps when it flips (the frame is this much taller than the chip)
CHIP_FLIP = 11     # frames in chip-flip.png: at rest, seven of the turn, three of the glint
CHIP_SHADOW = 4  # how far under the chip its shadow lies


def suit_spade(n, color):
    """A spade, n px across, on a clear ground (the back of the chip)."""
    ss = 4
    m = Image.new("L", (n * ss, n * ss), 0)
    d = ImageDraw.Draw(m)
    u = n * ss / 16.0
    d.ellipse(((4.7 - 3.5) * u, (9.0 - 3.5) * u, (4.7 + 3.5) * u, (9.0 + 3.5) * u), fill=255)
    d.ellipse(((11.3 - 3.5) * u, (9.0 - 3.5) * u, (11.3 + 3.5) * u, (9.0 + 3.5) * u), fill=255)
    d.polygon([(1.5 * u, 7.6 * u), (14.5 * u, 7.6 * u), (8 * u, 1.2 * u)], fill=255)
    d.polygon([(8 * u, 9.5 * u), (5.6 * u, 14.8 * u), (10.4 * u, 14.8 * u)], fill=255)
    m = m.resize((n, n), Image.BOX).point(lambda v: 255 if v >= 128 else 0)
    out = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    out.paste(color + (255,), (0, 0), m)
    return out


# Tiny numerals for the chip's value, 3 x 5.
DIGITS = {"2": ("111", "001", "111", "100", "111"), "5": ("111", "100", "111", "001", "111")}


def chip_face(back=False):
    """One side of the chip: a cobalt rim with six cream inserts, lit from the upper left, around
    a yellow inlay. The front says PLAZA over its value, 25; the back carries a spade."""
    n = CHIP
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    px = img.load()
    c = (n - 1) / 2
    for y in range(n):
        for x in range(n):
            dx, dy = x - c, y - c
            r = math.hypot(dx, dy)
            if r > 24.5:
                continue
            a = math.degrees(math.atan2(dy, dx)) % 360
            lit = math.cos(math.radians(a - 225))          # 1 facing the light (upper left), -1 away
            if r > 23.3:
                col = INK
            elif r > 18.8:
                insert = int(a // 30) % 2 == 0             # cobalt faces the light, so the glint shows
                if insert:
                    col = (255, 252, 244) if lit > 0.5 else (208, 194, 160) if lit < -0.5 else CREAM
                else:
                    col = (74, 112, 240) if lit > 0.5 else (18, 40, 142) if lit < -0.5 else COBALT
            elif r > 17.7:
                col = INK
            elif r > 15.4:
                # The inlay's bevel: bright where it faces the light, amber where it turns away.
                col = (255, 240, 150) if lit > 0.3 else (222, 156, 16) if lit < -0.3 else YELLOW
            else:
                col = YELLOW
            px[x, y] = col + (255,)
    d = ImageDraw.Draw(img)
    # A pip on each cream insert, and a glint on the rim.
    for k in range(6):
        ang = math.radians(15 + 60 * k)
        x, y = round(c + 21 * math.cos(ang) - 0.5), round(c + 21 * math.sin(ang) - 0.5)
        d.rectangle((x, y, x + 1, y + 1), fill=COBALT + (255,))
    for x, y in ((9, 12), (10, 11), (11, 10)):
        px[x, y] = WHITE + (255,)
    if back:
        sp = suit_spade(21, INK)
        hi = suit_spade(21, (255, 240, 150))
        img.paste(hi, ((n - 21) // 2 + 1, (n - 21) // 2), hi)
        img.paste(sp, ((n - 21) // 2, (n - 21) // 2 - 1), sp)
        return img
    # Set tight, a pixel between letters, so the word sits inside the bevel.
    letters = [mask(ch, PXR) for ch in "PLAZA"]
    m = Image.new("1", (sum(l.width for l in letters) + len(letters) - 1, max(l.height for l in letters)), 0)
    lx = 0
    for l in letters:
        m.paste(l, (lx, m.height - l.height))
        lx += l.width + 1
    tx, ty = (n - m.width) // 2, (n - m.height) // 2 - 3
    img.paste((255, 240, 150, 255), (tx + 1, ty + 1), m)      # pressed into the inlay: a lit lower edge
    img.paste(INK + (255,), (tx, ty), m)
    # The value, between two small diamonds.
    vx, vy = n // 2 - 3, ty + m.height + 3
    for i, ch in enumerate("25"):
        for ry, row in enumerate(DIGITS[ch]):
            for rx, bit in enumerate(row):
                if bit == "1":
                    px[vx + i * 4 + rx, vy + ry] = TOMATO + (255,)
    for ox in (-5, 10):
        for qx, qy in ((1, 0), (0, 1), (1, 1), (2, 1), (1, 2)):
            px[vx + ox + qx, vy + 1 + qy] = COBALT + (255,)
    return img


def chip_frame(front, back, deg, hop, glint=-1):
    """The chip turned deg degrees about its upright axis, hop px off its spot. glint: a star on the rim."""
    n = CHIP
    out = Image.new("RGBA", (n, n + HOP + CHIP_SHADOW), (0, 0, 0, 0))
    cosv, sinv = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    top = HOP - hop
    # Its shadow stays on the table, and narrows as the chip turns.
    sw = max(5, round(n * abs(cosv)))
    sx0 = (n - sw) // 2
    ImageDraw.Draw(out).ellipse((sx0, HOP + CHIP_SHADOW, sx0 + sw - 1, HOP + CHIP_SHADOW + n - 1), fill=(0, 0, 0, 153))
    if abs(cosv) < 0.05:
        # Edge on: the rim's stripes, seen from the side.
        d = ImageDraw.Draw(out)
        x0 = n // 2 - 2
        d.rectangle((x0, top + 1, x0 + 4, top + n - 2), fill=INK + (255,))
        for y in range(top + 2, top + n - 2):
            d.rectangle((x0 + 1, y, x0 + 3, y), fill=(CREAM if ((y - top) // 6) % 2 == 0 else COBALT) + (255,))
        return out
    face = front if cosv > 0 else back
    w = max(3, round(n * abs(cosv)))
    sq = face.resize((w, n), Image.NEAREST)
    x0 = (n - w) // 2
    # Its thickness: the far side shows as a dark rim beside the near one.
    side = round(3 * abs(sinv))
    if side:
        far = Image.new("RGBA", (w, n), (18, 40, 142, 255))
        edge = Image.new("RGBA", (w, n), INK + (255,))
        alpha = sq.split()[3]
        sx = side if sinv > 0 else -side
        out.paste(edge, (x0 + sx + (1 if sx > 0 else -1), top), alpha)
        out.paste(far, (x0 + sx, top), alpha)
    out.paste(sq, (x0, top), sq)
    if glint >= 0:
        d = ImageDraw.Draw(out)
        # On the rim's upper left, half over the edge, where it shows against anything.
        gx, gy = 9, top + 9
        sparkle(d, gx, gy, WHITE + (255,), glint)
        if glint >= 4:
            for qx, qy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
                out.putpixel((gx + qx, gy + qy), WHITE + (255,))
    return out


def chip():
    """The menu chip, and its flip: one turn with a small hop, then a glint where the light catches the rim."""
    front, back = chip_face(), chip_face(back=True)
    save(front, "chip.png")
    turn = [(0, 0), (45, 2), (90, 4), (135, 5), (180, 5), (225, 4), (270, 2), (315, 1)]
    frames = [chip_frame(front, back, deg, hop) for deg, hop in turn] + [chip_frame(front, back, 0, 0, g) for g in (2, 4, 2)]
    assert len(frames) == CHIP_FLIP
    strip = Image.new("RGBA", (CHIP * len(frames), CHIP + HOP + CHIP_SHADOW), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        strip.paste(fr, (CHIP * i, 0))
    save(strip, "chip-flip.png")
    return front, strip


def banner():
    """The menu's side banner, read bottom to top."""
    bw, bh = 28, 260
    img = Image.new("RGB", (bw, bh))
    vgrad(img, (0, 0, bw, bh), (26, 167, 184), COBALT, 8)
    m = mask("VAPOR PLAZA", PXB).resize((mask("VAPOR PLAZA", PXB).width * 2, mask("VAPOR PLAZA", PXB).height * 2), Image.NEAREST)
    strip = Image.new("RGBA", (m.width + 2, m.height + 2), (0, 0, 0, 0))
    strip.paste(INK + (255,), (2, 2), m)
    strip.paste(YELLOW + (255,), (0, 0), m)
    r = strip.rotate(90, expand=True)
    img.paste(r, ((bw - r.width) // 2 + 1, bh - r.height - 12), r)
    d = ImageDraw.Draw(img)
    d.ellipse((7, 10, 21, 24), fill=YELLOW, outline=INK)
    save(img, "banner.png")
    return img


if __name__ == "__main__":
    made = []
    for key, draw in BRANDS.items():
        still = draw()
        save(still, f"brand-{key}.png")
        made.append(still)
        if key in REEL:
            save_reel(draw, key)
    (c, flip), b = chip(), banner()
    sheet = Image.new("RGB", (W * 2 + 30 + 60 + 40, H * 4 + 50), (91, 47, 37))
    for i, im in enumerate(made):
        sheet.paste(im, (10 + (i % 2) * (W + 10), 10 + (i // 2) * (H + 10)))
    sheet.paste(c, (W * 2 + 34, 10), c)
    sheet.paste(b.crop((0, 100, 28, 260)).resize((28, 160)), (W * 2 + 96, 6))
    if len(sys.argv) > 1:
        sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(sys.argv[1])
    print("ok", " ".join(f"{k}:{v}" for k, v in REEL.items()), f"chip-flip:{CHIP_FLIP}")
