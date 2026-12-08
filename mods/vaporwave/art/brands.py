"""Pixel art for Vapor Plaza: the brand banner on each agent card, the menu
chip, and the menu's side banner. Drawn at 1x with no anti-aliasing, saved 3x
with hard pixels into ../img. Usage: brands.py [sheet.png] (a contact sheet, to look them over)."""

import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

MOD = Path(__file__).resolve().parent.parent
IMG = MOD / "img"
PXB = ImageFont.truetype(str(MOD / "fonts/PixelatedMSSansSerif-Bold.ttf"), 11)
PXR = ImageFont.truetype(str(MOD / "fonts/PixelatedMSSansSerif-Regular.ttf"), 11)
SCALE = 3
W, H = 124, 48  # a banner; the bottom 22 px is all a resting card shows

INK = (27, 22, 56)
WHITE = (255, 255, 255)
CREAM = (246, 238, 217)
YELLOW = (255, 210, 31)
TOMATO = (226, 56, 44)
COBALT = (31, 68, 214)
TEAL = (44, 138, 134)

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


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
    d.line((x - r, y, x + r, y), fill=c)
    d.line((x, y - r, x, y + r), fill=c)


def save(img, name):
    img.resize((img.width * SCALE, img.height * SCALE), Image.NEAREST).save(IMG / name, optimize=True)


def claude():
    """Crystal Claude: clear soda. Bubbles rising through pool-blue."""
    img = Image.new("RGB", (W, H))
    vgrad(img, (0, 0, W, H), (201, 246, 241), (46, 160, 190), 6)
    d = ImageDraw.Draw(img)
    for x, y, r in [(12, 14, 5), (30, 7, 3), (98, 10, 6), (112, 22, 3), (78, 5, 2), (52, 15, 2), (20, 30, 2), (106, 38, 2)]:
        d.ellipse((x - r, y - r, x + r, y + r), outline=WHITE)
        d.point((x - r // 2, y - r // 2), fill=WHITE)
    sparkle(d, 66, 9, WHITE, 3)
    sparkle(d, 44, 6, WHITE, 1)
    text(img, (0, 13), "CRYSTAL", (14, 84, 110), PXB, 1, center=W)
    text(img, (0, 27), "CLAUDE", WHITE, PXB, 2, shadow=(14, 84, 110), center=W)
    save(img, "brand-claude.png")
    return img


def codex():
    """KODEX: film-box yellow with a red slash."""
    img = Image.new("RGB", (W, H), (255, 200, 0))
    d = ImageDraw.Draw(img)
    d.polygon([(90, 0), (110, 0), (98, 24), (78, 24)], fill=TOMATO)
    d.polygon([(114, 0), (119, 0), (107, 24), (102, 24)], fill=TOMATO)
    # A little aperture, top left.
    d.ellipse((8, 4, 26, 22), fill=INK)
    d.ellipse((11, 7, 23, 19), fill=(255, 200, 0))
    d.ellipse((14, 10, 20, 16), fill=TOMATO)
    text(img, (32, 8), "MOMENTS", INK, PXB, 1)
    d.rectangle((0, 24, W, 25), fill=INK)
    text(img, (0, 28), "KODEX", TOMATO, PXB, 2, shadow=WHITE, center=W)
    save(img, "brand-codex.png")
    return img


def pi():
    """Hot Pi: a pizzeria tablecloth and a sign."""
    img = Image.new("RGB", (W, H), (255, 245, 234))
    d = ImageDraw.Draw(img)
    for y in range(0, 26, 8):
        for x in range(0, W, 8):
            if (x // 8 + y // 8) % 2 == 0:
                d.rectangle((x, y, x + 7, y + 7), fill=TOMATO)
    d.rectangle((0, 24, W, H), fill=INK)
    d.rectangle((0, 24, W, 24), fill=YELLOW)
    w = text(img, (30, 29), "HOT", WHITE, PXB, 2)
    # The pi, by hand: the font has none.
    x0, y0 = 30 + w + 10, 29
    for (x, y, ww, hh) in [(0, 2, 18, 4), (4, 6, 4, 10), (12, 6, 4, 10), (14, 14, 4, 2)]:
        d.rectangle((x0 + x, y0 + y, x0 + x + ww - 1, y0 + y + hh - 1), fill=YELLOW)
    save(img, "brand-pi.png")
    return img


def shell():
    """Sea Shell: self serve. Sky, sun, sea, sand."""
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
    save(img, "brand-shell.png")
    return img


def gravy():
    """Anti-Gravy: zero-g sauce. A gravy boat adrift among the stars."""
    img = Image.new("RGB", (W, H))
    vgrad(img, (0, 0, W, 26), (26, 16, 72), (104, 52, 150), 5)
    d = ImageDraw.Draw(img)
    for x, y in ((46, 5), (52, 19), (104, 4), (112, 16), (119, 9), (60, 2)):
        img.putpixel((x, y), WHITE)
    sparkle(d, 108, 10, WHITE, 2)
    sauce = (158, 88, 30)
    # The boat: porcelain, a brown pool, a spout, a handle; three drops leaving upward.
    d.ellipse((66, 9, 96, 23), fill=CREAM, outline=INK)
    d.ellipse((70, 11, 92, 17), fill=sauce)
    d.polygon([(67, 13), (59, 10), (64, 17)], fill=CREAM, outline=INK)
    d.arc((92, 10, 101, 20), 270, 90, fill=CREAM)
    for x, y in ((58, 6), (54, 2), (63, 3)):
        d.rectangle((x, y, x + 1, y + 1), fill=sauce)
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
    save(img, "brand-gravy.png")
    return img


def hermy():
    """Hermy's: winged delivery. A parcel with wings over an airmail stripe."""
    img = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(img)
    d.rectangle((86, 5, 102, 19), fill=(216, 168, 98), outline=INK)
    d.line((94, 5, 94, 19), fill=INK)
    d.line((86, 12, 102, 12), fill=INK)
    for i, ln in enumerate((13, 10, 7, 4)):
        y = 6 + i * 3
        d.rectangle((85 - ln, y, 84, y + 1), fill=COBALT)
        d.rectangle((104, y, 103 + ln, y + 1), fill=COBALT)
    text(img, (5, 3), "WINGED", INK, PXB, 1)
    text(img, (5, 12), "DELIVERY", TOMATO, PXB, 1)
    for i, x in enumerate(range(-8, W + 8, 10)):
        d.polygon([(x, 26), (x + 4, 22), (x + 8, 22), (x + 4, 26)], fill=TOMATO if i % 2 == 0 else COBALT)
    d.rectangle((0, 27, W, H), fill=COBALT)
    # The font has no apostrophe: it is drawn by hand between the two words.
    wa = mask("HERMY", PXB).width * 2
    wb = mask("S", PXB).width * 2
    x0 = (W - wa - wb - 8) // 2
    text(img, (x0, 30), "HERMY", WHITE, PXB, 2, shadow=INK)
    d.rectangle((x0 + wa + 3, 31, x0 + wa + 5, 36), fill=INK)
    d.rectangle((x0 + wa + 2, 30, x0 + wa + 4, 35), fill=WHITE)
    text(img, (x0 + wa + 8, 30), "S", WHITE, PXB, 2, shadow=INK)
    save(img, "brand-hermy.png")
    return img


def generic():
    """No Name: store brand. The mod prints the program's name over the lower half."""
    img = Image.new("RGB", (W, H), YELLOW)
    d = ImageDraw.Draw(img)
    text(img, (6, 5), "NO NAME BRAND", INK, PXB, 1)
    x = 6
    for i, bw in enumerate([2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 2, 1, 1, 2]):
        if i % 2 == 0:
            d.rectangle((x, 16, x + bw - 1, 22), fill=INK)
        x += bw + 1
    d.rectangle((0, 25, W, 25), fill=INK)
    save(img, "brand-generic.png")
    return img


def chip():
    """The menu chip: a casino chip in pool colours, PLAZA across the middle."""
    import math

    n = 50
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    px = img.load()
    c = (n - 1) / 2
    for y in range(n):
        for x in range(n):
            dx, dy = x - c, y - c
            r = math.hypot(dx, dy)
            if r > 24.5:
                continue
            if r > 23.3:
                px[x, y] = INK + (255,)
            elif r > 18.8:
                a = (math.degrees(math.atan2(dy, dx)) + 360 + 15) % 360
                px[x, y] = (CREAM if int(a // 30) % 2 == 0 else COBALT) + (255,)
            elif r > 17.7:
                px[x, y] = INK + (255,)
            else:
                px[x, y] = YELLOW + (255,)
    m = mask("PLAZA", PXR)
    img.paste(INK + (255,), ((n - m.width) // 2 + 1, (n - m.height) // 2), m)
    save(img, "chip.png")
    return img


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
    made = [claude(), codex(), pi(), shell(), gravy(), hermy(), generic()]
    c, b = chip(), banner()
    sheet = Image.new("RGB", (W * 2 + 30 + 60 + 40, H * 4 + 50), (91, 47, 37))
    for i, im in enumerate(made):
        sheet.paste(im, (10 + (i % 2) * (W + 10), 10 + (i // 2) * (H + 10)))
    sheet.paste(c, (W * 2 + 34, 10), c)
    sheet.paste(b.crop((0, 100, 28, 260)).resize((28, 160)), (W * 2 + 96, 6))
    if len(sys.argv) > 1:
        sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(sys.argv[1])
    print("ok")
