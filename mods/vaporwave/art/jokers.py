"""Animated Balatro Joker card reels and the Jimbo Plaza Chip reel for Vapor Plaza.

Outputs into ../img/sprites/:
  chip-jimbo.png          still Plaza chip with Jimbo inlay (100x100 @ 2x)
  chip-jimbo-flip.png     26-frame reel: Jimbo looks up, laughs, chip flips over showing PLAZA 25, lands & glints
  reel-joker-jimbo.png    16-frame animated Joker card (106x142 @ 2x -> 53x71 design px)
  reel-joker-blueprint.png
  reel-joker-brainstorm.png
  reel-joker-gros-michel.png
  reel-joker-baron.png
  reel-joker-hanging-chad.png
  reel-prop-bell.png      8-frame ringing concierge bell (64x64 @ 2x -> 32x32 design px)
"""

import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

from brands import (
    INK, WHITE, CREAM, YELLOW, TOMATO, COBALT, TEAL,
    CHIP, CHIP_SHADOW, chip_face, sparkle,
)

MOD = Path(__file__).resolve().parent.parent
SPRITES = MOD / "img/sprites"
SCALE = 2

# Plaza Chip with Jimbo: slightly higher hop (7 design px) for extra card-table bounce
JIMBO_HOP = 7
JIMBO_CHIP_FRAMES = 26

# Joker card size in the hand rail (design px): 63x84 (exact Balatro 71:95 card ratio,
# matching the 84px height of a working card in the hand), saved @ 2x Retina (126x168).
JW, JH = 63, 84
JOKER_FRAMES = 16

PINK = (255, 61, 127)
MINT = (79, 224, 181)
SKY = (125, 226, 255)
CYAN = (38, 169, 245)
ORANGE = (244, 158, 22)
RED = (226, 56, 44)


def _jimbo_inlay_sprite() -> Image.Image:
    """Crop the exact Balatro Jimbo bust from joker-jimbo.png (cream bg -> transparent)
    and scale cleanly to fit inside the 50x50 chip's 34x34 yellow inlay."""
    src = Image.open(SPRITES / "joker-jimbo.png").convert("RGBA")
    # Crop centered around Jimbo (excluding the JOKER edge letters and card border)
    crop = src.crop((34, 42, 180, 232))
    arr = np.array(crop)
    # Make warm cream card stock (#f6eed9) transparent while keeping Jimbo's pure white face & pom-poms!
    # Cream has R~246, G~238, B~217 (R-B >= 14), whereas white face/pom-poms have R-B <= 10.
    r, g, b = arr[:, :, 0].astype(int), arr[:, :, 1].astype(int), arr[:, :, 2].astype(int)
    is_cream = (r >= 225) & (g >= 215) & (b >= 190) & ((r - b) >= 13) & ((r - b) <= 45)
    # Flood-fill cream from the crop border so we never touch any interior pixel
    from collections import deque
    h, w = is_cream.shape
    vis = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_cream[y, x] and not vis[y, x]:
                vis[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_cream[y, x] and not vis[y, x]:
                vis[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not vis[ny, nx] and is_cream[ny, nx]:
                vis[ny, nx] = True
                q.append((ny, nx))
    arr[vis, 3] = 0
    # Crisp 2x-safe downsample into 32x34 (fits inside r=16.8 inlay with zero clipping)
    rgb = Image.fromarray(arr[:, :, :3]).resize((31, 35), Image.Resampling.BOX)
    a = Image.fromarray(arr[:, :, 3]).resize((31, 35), Image.Resampling.BOX)
    out = rgb.convert("RGBA")
    out.putalpha(a.point(lambda v: 255 if v >= 120 else 0))
    return out


_JIMBO_BUST = None


def draw_mini_jimbo(face_base: Image.Image, look_up: int = 0, laugh: int = 0, bob_y: int = 0, hat_jiggle: int = 0, sparks: int = 0) -> Image.Image:
    """Place the exact Balatro Jimbo bust inside the 50x50 Plaza chip's yellow inlay
    with crisp animated eye glance (look up), open-mouth laugh bounce, and laugh sparkles."""
    global _JIMBO_BUST
    if _JIMBO_BUST is None:
        _JIMBO_BUST = _jimbo_inlay_sprite()

    img = face_base.copy()
    n = CHIP
    c = (n - 1) / 2.0

    layer = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    bust = _JIMBO_BUST.copy()
    # In the 31x35 bust:
    #   eyes sit around y=15..17, left eye x=11..13, right eye x=17..19
    #   red grin sits around y=19..23, x=10..20
    bd = ImageDraw.Draw(bust)
    if look_up:
        # Eyes glance clearly UP: brighten lower sclera and shift dark pupils UP by 1-2px
        # Clear pupil row (y=16) to white sclera and place crisp dark pupils at y=15
        bd.rectangle((11, 16, 13, 16), fill=WHITE + (255,))
        bd.rectangle((17, 16, 19, 16), fill=WHITE + (255,))
        bd.rectangle((11, 15, 12, 15), fill=INK + (255,))
        bd.rectangle((18, 15, 19, 15), fill=INK + (255,))
        # Arch orange brow slightly higher
        bd.line((11, 13, 13, 13), fill=ORANGE + (255,))
        bd.line((17, 13, 19, 13), fill=ORANGE + (255,))
    if laugh >= 2:
        # Happy ^ ^ squinting laugh eyes!
        bd.rectangle((11, 15, 13, 16), fill=ORANGE + (255,))
        bd.rectangle((17, 15, 19, 16), fill=ORANGE + (255,))
        bd.point((11, 16), fill=INK + (255,))
        bd.point((12, 15), fill=INK + (255,))
        bd.point((13, 16), fill=INK + (255,))
        bd.point((17, 16), fill=INK + (255,))
        bd.point((18, 15), fill=INK + (255,))
        bd.point((19, 16), fill=INK + (255,))
        # Open laughing mouth (dark mouth interior, bright white upper teeth, pink tongue)
        bd.rectangle((11, 19, 19, 23), fill=RED + (255,))
        bd.rectangle((12, 20, 18, 22), fill=INK + (255,))
        bd.line((12, 20, 18, 20), fill=WHITE + (255,))
        bd.line((14, 22, 16, 22), fill=PINK + (255,))
    elif laugh == 1:
        # Wider beaming smile
        bd.rectangle((11, 20, 19, 21), fill=WHITE + (255,))

    # Subtle vertical stretch when laughing/bouncing (makes the hat horns pop up!)
    if hat_jiggle > 0:
        bust = bust.resize((31, 35 + hat_jiggle), Image.Resampling.NEAREST)

    bx = (n - bust.width) // 2
    by = 10 + bob_y - hat_jiggle
    layer.paste(bust, (bx, by), bust)

    # Clip cleanly inside the chip's yellow inlay (r <= 16.9)
    mask_inlay = Image.new("L", (n, n), 0)
    mpx = mask_inlay.load()
    for y in range(n):
        for x in range(n):
            if math.hypot(x - c, y - c) <= 16.9:
                mpx[x, y] = 255
    img.paste(layer, (0, 0), Image.composite(layer.split()[3], Image.new("L", (n, n), 0), mask_inlay))

    # Laugh sparkles popping out around the hat/rim!
    if sparks > 0:
        idraw = ImageDraw.Draw(img)
        if sparks == 1:
            sparkle(idraw, 12, 13, WHITE + (255,), 2)
            sparkle(idraw, 38, 12, PINK + (255,), 1)
        elif sparks == 2:
            sparkle(idraw, 11, 11, PINK + (255,), 2)
            sparkle(idraw, 39, 13, WHITE + (255,), 2)
        else:
            sparkle(idraw, 14, 10, WHITE + (255,), 1)
            sparkle(idraw, 37, 10, PINK + (255,), 2)

    return img


def blank_chip_inlay() -> Image.Image:
    """Classic Vapor Plaza cobalt/cream chip with a clean yellow inlay ready for Jimbo."""
    n = CHIP
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    px = img.load()
    c = (n - 1) / 2.0
    for y in range(n):
        for x in range(n):
            dx, dy = x - c, y - c
            r = math.hypot(dx, dy)
            if r > 24.5:
                continue
            a = math.degrees(math.atan2(dy, dx)) % 360
            lit = math.cos(math.radians(a - 225))
            if r > 23.3:
                col = INK
            elif r > 18.8:
                insert = int(a // 30) % 2 == 0
                if insert:
                    col = (255, 252, 244) if lit > 0.5 else (208, 194, 160) if lit < -0.5 else CREAM
                else:
                    col = (74, 112, 240) if lit > 0.5 else (18, 40, 142) if lit < -0.5 else COBALT
            elif r > 17.7:
                col = INK
            elif r > 15.8:
                col = (255, 240, 150) if lit > 0.3 else (222, 156, 16) if lit < -0.3 else YELLOW
            else:
                col = YELLOW
            px[x, y] = col + (255,)
    d = ImageDraw.Draw(img)
    for k in range(6):
        ang = math.radians(15 + 60 * k)
        x, y = round(c + 21 * math.cos(ang) - 0.5), round(c + 21 * math.sin(ang) - 0.5)
        d.rectangle((x, y, x + 1, y + 1), fill=COBALT + (255,))
    for x, y in ((9, 12), (10, 11), (11, 10)):
        px[x, y] = WHITE + (255,)
    return img


def chip_frame_ex(front: Image.Image, back: Image.Image, deg: float, hop: int, glint: int = -1) -> Image.Image:
    """Render one frame of the chip turned `deg` degrees with `hop` vertical lift."""
    n = CHIP
    out = Image.new("RGBA", (n, n + JIMBO_HOP + CHIP_SHADOW), (0, 0, 0, 0))
    cosv, sinv = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    top = JIMBO_HOP - hop
    # Narrowing elliptical table shadow
    sw = max(5, round(n * abs(cosv)))
    sx0 = (n - sw) // 2
    ImageDraw.Draw(out).ellipse(
        (sx0, JIMBO_HOP + CHIP_SHADOW, sx0 + sw - 1, JIMBO_HOP + CHIP_SHADOW + n - 1),
        fill=(0, 0, 0, 153),
    )
    if abs(cosv) < 0.08:
        d = ImageDraw.Draw(out)
        x0 = n // 2 - 2
        d.rectangle((x0, top + 1, x0 + 4, top + n - 2), fill=INK + (255,))
        for y in range(top + 2, top + n - 2):
            d.rectangle((x0 + 1, y, x0 + 3, y), fill=(CREAM if ((y - top) // 6) % 2 == 0 else COBALT) + (255,))
        return out
    face = front if cosv > 0 else back
    w = max(3, round(n * abs(cosv)))
    sq = face.resize((w, n), Image.Resampling.NEAREST)
    x0 = (n - w) // 2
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
        gx, gy = 9, top + 9
        sparkle(d, gx, gy, WHITE + (255,), glint)
        if glint >= 4:
            for qx, qy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
                out.putpixel((gx + qx, gy + qy), WHITE + (255,))
    return out


def build_jimbo_chip():
    """Build chip-jimbo.png and the 26-frame chip-jimbo-flip.png reel:
    Rest -> Jimbo looks up -> Jimbo laughs -> Chip flips 360° revealing PLAZA 25 -> Lands & glints."""
    base = blank_chip_inlay()
    plaza_back = chip_face(back=False)  # Classic "PLAZA 25" face on the reverse of the flip!

    rest = draw_mini_jimbo(base, look_up=0, laugh=0, bob_y=0, hat_jiggle=0, sparks=0)
    # Save still 2x Retina chip
    rest.resize((CHIP * SCALE, CHIP * SCALE), Image.Resampling.NEAREST).save(SPRITES / "chip-jimbo.png", optimize=True)

    frames = []
    # Frame 0: Rest
    frames.append(chip_frame_ex(rest, plaza_back, 0, 0))
    # Frames 1-5: Jimbo looks UP (curious upward glance, eyebrows lift)
    up1 = draw_mini_jimbo(base, look_up=1, laugh=0, bob_y=0, hat_jiggle=0)
    up2 = draw_mini_jimbo(base, look_up=1, laugh=1, bob_y=-1, hat_jiggle=1)
    for face, hop in ((up1, 0), (up2, 1), (up2, 1), (up2, 0), (up1, 0)):
        frames.append(chip_frame_ex(face, plaza_back, 0, hop))
    # Frames 6-13: Jimbo LAUGHS! (3 joyful bounces, wide laughing mouth, squinting eyes, sparks!)
    laugh_hi = draw_mini_jimbo(base, look_up=0, laugh=2, bob_y=-2, hat_jiggle=1, sparks=1)
    laugh_lo = draw_mini_jimbo(base, look_up=0, laugh=1, bob_y=0, hat_jiggle=0, sparks=0)
    laugh_hi2 = draw_mini_jimbo(base, look_up=0, laugh=2, bob_y=-2, hat_jiggle=2, sparks=2)
    laugh_hi3 = draw_mini_jimbo(base, look_up=0, laugh=2, bob_y=-1, hat_jiggle=1, sparks=3)
    for face, hop in (
        (laugh_hi, 1), (laugh_lo, 0),
        (laugh_hi2, 2), (laugh_lo, 0),
        (laugh_hi3, 1), (laugh_lo, 0),
        (laugh_hi2, 1), (laugh_lo, 0),
    ):
        frames.append(chip_frame_ex(face, plaza_back, 0, hop))
    # Frame 14: Anticipation crouch before flip
    frames.append(chip_frame_ex(rest, plaza_back, 0, -1))
    # Frames 15-22: 360° chip flip showing PLAZA 25 on the back!
    turn = [(40, 3), (88, 6), (132, 7), (180, 7), (228, 6), (272, 4), (318, 2), (355, 0)]
    for deg, hop in turn:
        frames.append(chip_frame_ex(rest, plaza_back, deg, hop))
    # Frames 23-25: Land & rim glint
    for g in (2, 4, 2):
        frames.append(chip_frame_ex(rest, plaza_back, 0, 0, glint=g))

    assert len(frames) == JIMBO_CHIP_FRAMES, len(frames)
    fw, fh = CHIP, CHIP + JIMBO_HOP + CHIP_SHADOW
    strip = Image.new("RGBA", (fw * len(frames), fh), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        strip.paste(fr, (fw * i, 0))
    strip.resize((strip.width * SCALE, strip.height * SCALE), Image.Resampling.NEAREST).save(
        SPRITES / "chip-jimbo-flip.png", optimize=True
    )
    return frames


def load_card_2x(name: str) -> Image.Image:
    """Load a Joker card sprite resized crisply to 2x Retina mini-card size (106x142)."""
    im = Image.open(SPRITES / name).convert("RGBA")
    arr = np.array(im)
    rgb = Image.fromarray(arr[:, :, :3]).resize((JW * SCALE, JH * SCALE), Image.Resampling.BOX)
    a = Image.fromarray(arr[:, :, 3]).resize((JW * SCALE, JH * SCALE), Image.Resampling.BOX)
    out = rgb.convert("RGBA")
    out.putalpha(a.point(lambda v: 255 if v >= 128 else 0))
    return out


def draw_star_2x(d: ImageDraw.Draw, x: int, y: int, r: int, color):
    """Crisp 2x pixel sparkle (hard 2px blocks)."""
    if r <= 0:
        return
    s = 2
    d.rectangle((x - r * s, y, x + (r + 1) * s - 1, y + s - 1), fill=color)
    d.rectangle((x, y - r * s, x + s - 1, y + (r + 1) * s - 1), fill=color)


def save_joker_strip(name: str, frames: list[Image.Image]):
    w, h = JW * SCALE, JH * SCALE
    strip = Image.new("RGBA", (w * len(frames), h), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        strip.paste(fr, (w * i, 0))
    strip.save(SPRITES / f"reel-joker-{name}.png", optimize=True)


def build_joker_jimbo():
    base = load_card_2x("joker-jimbo.png")
    frames = []
    for f in range(JOKER_FRAMES):
        fr = Image.new("RGBA", base.size, (0, 0, 0, 0))
        # Subtle cheerful bob (2px Retina = 1 design px)
        dy = -2 if f in (2, 3, 4, 10, 11, 12) else 0
        fr.paste(base, (0, dy), base)
        d = ImageDraw.Draw(fr)
        # Hat-bell glints twinkling in alternating rhythm
        r1 = (0, 1, 2, 1, 0, 0, 0, 0)[(f // 2) % 8]
        r2 = (0, 0, 0, 0, 1, 2, 1, 0)[(f // 2) % 8]
        if r1:
            draw_star_2x(d, 76, 40 + dy, r1, WHITE + (255,))
        if r2:
            draw_star_2x(d, 30, 72 + dy, r2, YELLOW + (255,))
            draw_star_2x(d, 96, 72 + dy, r2, PINK + (255,))
        frames.append(fr)
    save_joker_strip("jimbo", frames)
    return frames


def build_joker_blueprint():
    base = load_card_2x("joker-blueprint.png")
    arr0 = np.array(base)
    w, h = base.size
    ys, xs = np.mgrid[0:h, 0:w]
    # Cobalt card interior mask (stay inside the dark indigo border & cream trim)
    inner = (xs >= 10) & (xs < w - 10) & (ys >= 10) & (ys < h - 10) & (arr0[:, :, 3] > 0)
    # Identify blueprint blue tones (B significantly > R) so we brighten the blueprint lines cleanly
    is_blue = inner & (arr0[:, :, 2].astype(int) - arr0[:, :, 0].astype(int) > 35)

    frames = []
    for f in range(JOKER_FRAMES):
        arr = arr0.copy()
        # Diagonal mint/cyan blueprint scan beam sweeping left-to-right across the card
        pos = -40 + int((w + h + 60) * f / JOKER_FRAMES)
        band = is_blue & (np.abs((xs + ys * 0.65) - pos) <= 10)
        # Brighten blue pixels in the scan band toward crisp mint-cyan (#4fe0b5 / #8fd8ff)
        arr[band, 0] = np.minimum(255, arr[band, 0].astype(int) + 45).astype(np.uint8)
        arr[band, 1] = np.minimum(255, arr[band, 1].astype(int) + 95).astype(np.uint8)
        arr[band, 2] = np.minimum(255, arr[band, 2].astype(int) + 35).astype(np.uint8)
        fr = Image.fromarray(arr)
        d = ImageDraw.Draw(fr)
        # Subtle sparkle on upper schematic circle
        r = (0, 0, 1, 2, 1, 0, 0, 0)[(f // 2) % 8]
        if r:
            draw_star_2x(d, 88, 22, r, MINT + (255,))
        frames.append(fr)
    save_joker_strip("blueprint", frames)
    return frames


def build_joker_brainstorm():
    base = load_card_2x("joker-brainstorm.png")
    arr0 = np.array(base)
    # Identify red-pen annotation pixels (R high, G/B lower)
    is_red = (arr0[:, :, 3] > 0) & (arr0[:, :, 0].astype(int) - arr0[:, :, 2].astype(int) > 70)
    frames = []
    for f in range(JOKER_FRAMES):
        arr = arr0.copy()
        # Pulse the red-pen annotations subtly like fresh marker / active thought
        pulse = int(round(28 * (0.5 + 0.5 * math.sin(2 * math.pi * f / JOKER_FRAMES))))
        arr[is_red, 0] = np.minimum(255, arr[is_red, 0].astype(int) + pulse).astype(np.uint8)
        arr[is_red, 2] = np.minimum(255, arr[is_red, 2].astype(int) + pulse // 2).astype(np.uint8)
        fr = Image.fromarray(arr)
        d = ImageDraw.Draw(fr)
        # Idea-spark popping beside Jimbo's left-glancing hat
        r = (0, 1, 2, 1, 0, 0, 0, 0)[((f + 3) // 2) % 8]
        if r:
            draw_star_2x(d, 26, 64, r, YELLOW + (255,))
        r2 = (0, 0, 0, 0, 1, 2, 1, 0)[((f + 3) // 2) % 8]
        if r2:
            draw_star_2x(d, 96, 52, r2, PINK + (255,))
        frames.append(fr)
    save_joker_strip("brainstorm", frames)
    return frames


def build_joker_gros_michel():
    base = load_card_2x("joker-gros-michel.png")
    arr0 = np.array(base)
    w, h = base.size
    ys, xs = np.mgrid[0:h, 0:w]
    # Identify yellow banana pixels (R > 190, G > 155, B < 95)
    is_banana = (arr0[:, :, 3] > 0) & (arr0[:, :, 0] > 190) & (arr0[:, :, 1] > 155) & (arr0[:, :, 2] < 95)
    frames = []
    for f in range(JOKER_FRAMES):
        arr = arr0.copy()
        # Golden specular sheen sweeping up the banana peel
        pos = h + 20 - int((h + 60) * f / JOKER_FRAMES)
        band = is_banana & (np.abs((ys - xs * 0.45) - pos) <= 8)
        arr[band, 0] = 255
        arr[band, 1] = np.minimum(255, arr[band, 1].astype(int) + 45).astype(np.uint8)
        arr[band, 2] = np.minimum(255, arr[band, 2].astype(int) + 120).astype(np.uint8)
        fr = Image.fromarray(arr)
        d = ImageDraw.Draw(fr)
        # Twinkle sparkles beside the lucky banana
        r = (0, 1, 2, 1, 0, 0, 0, 0)[(f // 2) % 8]
        if r:
            draw_star_2x(d, 88, 50, r, WHITE + (255,))
        r2 = (0, 0, 0, 0, 1, 2, 1, 0)[(f // 2) % 8]
        if r2:
            draw_star_2x(d, 40, 114, r2, WHITE + (255,))
        frames.append(fr)
    save_joker_strip("gros-michel", frames)
    return frames


def build_joker_baron():
    base = load_card_2x("joker-baron.png")
    frames = []
    # Sequential royal crown-gem sparkles (left sapphire -> center ruby -> right sapphire)
    gems = [(38, 50, SKY), (62, 40, WHITE), (88, 50, SKY), (62, 26, YELLOW)]
    for f in range(JOKER_FRAMES):
        fr = Image.new("RGBA", base.size, (0, 0, 0, 0))
        dy = -2 if f in (4, 5, 6, 7) else 0
        fr.paste(base, (0, dy), base)
        d = ImageDraw.Draw(fr)
        for idx, (gx, gy, col) in enumerate(gems):
            phase = (f - idx * 4) % JOKER_FRAMES
            r = {0: 1, 1: 2, 2: 2, 3: 1}.get(phase, 0)
            if r:
                draw_star_2x(d, gx, gy + dy, r, col + (255,))
        frames.append(fr)
    save_joker_strip("baron", frames)
    return frames


def build_joker_hanging_chad():
    """Hanging Chad: subtle pendulum swing on the hanging 'O' chad (preserving true transparent punched hole!)."""
    # Work from full 213x285 sprite so the rotated chad stays crisp before 2x downsampling
    full = Image.open(SPRITES / "joker-hanging-chad.png").convert("RGBA")
    arr = np.array(full)
    # Extract the hanging "O" chad bounding box (diagonal piece sticking out bottom-left of box 2)
    # In 213x285: hole is x=[62..150], y=[94..129]; hanging chad sits roughly x=[12..90], y=[122..204]
    # Instead of destructive surgery that could smudge the K-box border, we animate a crisp
    # micro-pendulum sway on the hanging chad region & subtle glint across the punched hole edge!
    # Wait: we CAN cleanly separate the diagonal chad by finding its bright cream/white body + dark outline
    # OR even cleaner: pivot-shift the hanging chad pixel-by-pixel with clean ballot-cream backing!
    w, h = full.size
    # Sample clean ballot cream background color near bottom-left
    ballot_bg = tuple(int(v) for v in arr[240, 26, :3]) + (255,)
    slate = (56, 108, 134, 255)

    # Create clean base where the resting chad in x=[8..86], y=[128..208] is neatly extracted & masked
    # Identify the bright white/off-white chad face inside the region (lum > 236, low sat) + its border
    # Actually let's inspect cleanly: the chad has a crisp diagonal shape from pivot (62, 128).
    # Rotate only the chad sprite gently (-5° to +6° around pivot (64, 130))?
    # Simpler & 100% artifact-free: create a clean crisp pixel-art "O" chad patch matching the card's exact style!
    chad_w, chad_h = 74, 34
    chad = Image.new("RGBA", (chad_w, chad_h), (0, 0, 0, 0))
    cd = ImageDraw.Draw(chad)
    cd.rounded_rectangle((1, 1, chad_w - 2, chad_h - 2), radius=7, fill=(248, 248, 242, 255), outline=(56, 108, 134, 255), width=3)
    # Crisp pixel "O" centered in the chad (matching the card's dark indigo serif "O")
    ox, oy = chad_w // 2, chad_h // 2
    cd.rectangle((ox - 9, oy - 10, ox + 9, oy + 10), fill=INK + (255,))
    cd.rectangle((ox - 4, oy - 6, ox + 4, oy + 6), fill=(248, 248, 242, 255))

    # Build clean card background behind the hanging chad by cloning clean K/E rows from the right side
    clean_card = full.copy()
    # Copy clean ballot cream + tally marks onto the area where the static chad sat (left of x=86, y=126..206)
    cdraw = ImageDraw.Draw(clean_card)
    # Only paint over pixels in the static chad bounding polygon (diagonal from (62,126) down-left to (10,178))
    cdraw.polygon([(64, 127), (87, 152), (34, 206), (8, 180)], fill=ballot_bg)
    # Restore left vertical teal inner border line (x=15..18) and dark outer indigo border (x=4..9)
    for y in range(126, 212):
        # Copy outer left border columns from clean row y=90
        for x in range(0, 22):
            clean_card.putpixel((x, y), full.getpixel((x, 90)))
    # Restore clean K-box left rounded border from E-box (y=176..212 -> copy onto K-box y=134..170 for x=56..90)
    for dy in range(36):
        for x in range(56, 90):
            clean_card.putpixel((x, 134 + dy), full.getpixel((x, 176 + dy)))
    # Restore tally marks on left of K-box from J-box (y=58..82 -> y=140..164 for x=28..55)
    for dy in range(24):
        for x in range(28, 55):
            clean_card.putpixel((x, 140 + dy), full.getpixel((x, 58 + dy)))

    frames = []
    pivot = (64, 130)
    for f in range(JOKER_FRAMES):
        # Smooth pendulum swing (-42° base angle ± 9° swing!)
        ang = 44.0 + 9.0 * math.sin(2 * math.pi * f / JOKER_FRAMES)
        fr_full = clean_card.copy()
        # Rotate chad & shadow around its right-top attachment corner
        # Place chad on a canvas centered at its attachment point (chad_w - 6, 6)
        canvas = Image.new("RGBA", (220, 220), (0, 0, 0, 0))
        attach_x, attach_y = 110, 110
        canvas.paste(chad, (attach_x - (chad_w - 6), attach_y - 6), chad)
        rot = canvas.rotate(ang, resample=Image.Resampling.NEAREST, center=(attach_x, attach_y))
        # Soft grey pixel drop shadow underneath swinging chad
        shad = Image.new("RGBA", rot.size, (168, 176, 178, 130))
        shad.putalpha(rot.split()[3].point(lambda v: 115 if v > 128 else 0))
        px = pivot[0] - attach_x
        py = pivot[1] - attach_y
        fr_full.alpha_composite(shad, (px + 4, py + 7))
        fr_full.alpha_composite(rot, (px, py))

        # Downsample cleanly to 2x mini-card size (106x142) with hard binary alpha
        farr = np.array(fr_full)
        rgb = Image.fromarray(farr[:, :, :3]).resize((JW * SCALE, JH * SCALE), Image.Resampling.BOX)
        a = Image.fromarray(farr[:, :, 3]).resize((JW * SCALE, JH * SCALE), Image.Resampling.BOX)
        out = rgb.convert("RGBA")
        out.putalpha(a.point(lambda v: 255 if v >= 128 else 0))
        frames.append(out)
    save_joker_strip("hanging-chad", frames)
    return frames


def build_bell_reel():
    """8-frame ringing concierge desk bell reel (64x64 @ 2x -> 32x32 design px) for notices."""
    base = Image.open(SPRITES / "prop-concierge-bell.png").convert("RGBA")
    sz = 64
    arr = np.array(base)
    rgb = Image.fromarray(arr[:, :, :3]).resize((sz, sz), Image.Resampling.BOX)
    a = Image.fromarray(arr[:, :, 3]).resize((sz, sz), Image.Resampling.BOX)
    small = rgb.convert("RGBA")
    small.putalpha(a.point(lambda v: 255 if v >= 128 else 0))

    frames = []
    offsets = [(0, 0), (-2, -2), (2, -1), (-2, -2), (2, 0), (0, -1), (0, 0), (0, 0)]
    for f, (dx, dy) in enumerate(offsets):
        fr = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
        fr.paste(small, (dx, dy), small)
        if f in (1, 2, 3, 4):
            d = ImageDraw.Draw(fr)
            draw_star_2x(d, 10 if f % 2 else 50, 12, 2, PINK + (255,))
            draw_star_2x(d, 52 if f % 2 else 12, 18, 1, YELLOW + (255,))
        frames.append(fr)
    strip = Image.new("RGBA", (sz * len(frames), sz), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        strip.paste(fr, (sz * i, 0))
    strip.save(SPRITES / "reel-prop-bell.png", optimize=True)
    return frames


if __name__ == "__main__":
    chip_frames = build_jimbo_chip()
    j_frames = {
        "jimbo": build_joker_jimbo(),
        "blueprint": build_joker_blueprint(),
        "brainstorm": build_joker_brainstorm(),
        "gros-michel": build_joker_gros_michel(),
        "baron": build_joker_baron(),
        "hanging-chad": build_joker_hanging_chad(),
    }
    bell_frames = build_bell_reel()
    print(f"ok chip-jimbo-flip:{len(chip_frames)} jokers:{JOKER_FRAMES}x{len(j_frames)} bell:{len(bell_frames)}")
