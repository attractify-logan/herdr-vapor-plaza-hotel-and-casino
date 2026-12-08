"""Vapor 95's icons and Start-menu banner, drawn from pixel grids.

Run:  python mods/vaporwave/art/make_icons.py
Writes mods/vaporwave/icons/*.svg and mods/vaporwave/img/banner.png (+ @2x).

Glyphs (one colour, tinted by the mod with svg()) use "#": every other
character is empty. Pictures (drawn with image()) use a palette: one
character per colour, "." is empty.
"""

from pathlib import Path

HERE = Path(__file__).resolve().parent
ICONS = HERE.parent / "icons"
IMG = HERE.parent / "img"
FONTS = HERE.parent / "fonts"


def runs(rows, pick):
    """Horizontal runs of matching cells: (x, y, width, key)."""
    out = []
    for y, row in enumerate(rows):
        x = 0
        while x < len(row):
            k = pick(row[x])
            if k is None:
                x += 1
                continue
            x0 = x
            while x < len(row) and pick(row[x]) == k:
                x += 1
            out.append((x0, y, x - x0, k))
    return out


def svg(rows, pick):
    w = max(len(r) for r in rows)
    h = len(rows)
    rects = "".join(f'<rect x="{x}" y="{y}" width="{n}" height="1" fill="{c}"/>' for x, y, n, c in runs(rows, pick))
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" shape-rendering="crispEdges">{rects}</svg>\n'


def glyph(name, art):
    rows = [r for r in art.strip("\n").split("\n")]
    (ICONS / f"{name}.svg").write_text(svg(rows, lambda ch: "#000" if ch == "#" else None))


def picture(name, art, palette):
    rows = [r for r in art.strip("\n").split("\n")]
    (ICONS / f"{name}.svg").write_text(svg(rows, lambda ch: palette.get(ch)))


GLYPHS = {
    # title-bar buttons, 8 x 7 like Windows 95's
    "x": """
##....##
.##..##.
..####..
...##...
..####..
.##..##.
##....##
""",
    "max": """
########
########
#......#
#......#
#......#
#......#
########
""",
    "restore": """
..######
..######
..#....#
######.#
######.#
#....###
######..
""",
    "min": """
........
........
........
........
........
.######.
.######.
""",
    # split the pane: a window with a line down, or across, its middle
    "split-right": """
########
########
#..##..#
#..##..#
#..##..#
#..##..#
########
""",
    "split-down": """
########
########
#......#
########
########
#......#
########
""",
    "plus": """
...##...
...##...
...##...
########
########
...##...
...##...
...##...
""",
    "check": """
.......#
......##
#....##.
##..##..
.####...
..##....
""",
    "tri-right": """
#...
##..
###.
####
###.
##..
#...
""",
    "tri-down": """
#######
.#####.
..###..
...#...
""",
    "bang": """
##
##
##
##
##
..
##
##
""",
    "dot": """
.##.
####
####
.##.
""",
    "find": """
..####....
.#....#...
#......#..
#......#..
#......#..
.#....#...
..#####...
......###.
.......###
........##
""",
    "gear": """
....##....
.#.####.#.
.########.
.###..###.
###....###
###....###
.###..###.
.########.
.#.####.#.
....##....
""",
}

# The working light: a small sun, turned by the mod (svg().spin()).
SUN = """
......#......
.#....#....#.
..#.......#..
....#####....
...#######...
...#######...
##.#######.##
...#######...
...#######...
....#####....
..#.......#..
.#....#....#.
......#......
"""

FOLDER = {
    "o": "#7a4a1e", "h": "#fff0c2", "y": "#ffd98a", "g": "#f4b860", "d": "#d98b3a", "s": "#3b2648",
}
FOLDER_ART = """
................
.ooooo..........
ohhhhhoooooooo..
oyyyyyyyyyyyyos.
oyhhhhhhhhhhhos.
oyhyyyyyyyyygos.
oyhyyyyyyyyygos.
oyhyyyyyyyyygos.
oyhyyyyyyyyygos.
oyhyyyyyyyyygos.
oyhyyyyyyyyygos.
oygggggggggggos.
oddddddddddddos.
.ooooooooooooos.
..sssssssssssss.
................
"""

# A folder on another machine: the same folder in aqua, on a network cable.
NET = {
    "o": "#0e5d6b", "h": "#e2fdff", "y": "#9ef0ee", "g": "#4fcfd6", "d": "#1f9fb0", "s": "#3b2648", "c": "#3b2648", "p": "#ff4fa0",
}
NET_ART = """
.ooooo..........
ohhhhhoooooooo..
oyyyyyyyyyyyyos.
oyhhhhhhhhhhhos.
oyhyyyyyyyyygos.
oyhyyyyyyyyygos.
oyhyyyyyyyyygos.
oyhyyyyyyyyygos.
oygggggggggggos.
oddddddddddddos.
.ooooooooooooos.
......cc........
......cc........
cccccppppccccccc
cccccppppccccccc
................
"""

DOS = {
    "f": "#3b2648", "t": "#8b4fe8", "u": "#ff4fa0", "k": "#160e28", "w": "#f3e7da", "c": "#37e3e8", "l": "#fff8ee", "s": "#9d8791",
}
DOS_ART = """
................
ffffffffffffffff
fuuuuttttttttccf
fuuuuttttttttccf
ffffffffffffffff
fkkkkkkkkkkkkkkf
fkwkkkkkkkkkkkkf
fkkwkkkkkkkkkkkf
fkkkwkkkkkkkkkkf
fkkwkkkwwwwkkkkf
fkwkkkkkkkkkkkkf
fkkkkkkkkkkkkkkf
fkkkkkkkkkkkkkkf
ffffffffffffffff
................
................
"""

# This Mac / a machine: a little beige tower-and-screen.
PC = {
    "o": "#3b2648", "b": "#e2d3bf", "h": "#fff8ee", "s": "#9d8791", "k": "#160e28", "p": "#ff4fa0", "c": "#37e3e8", "v": "#8b4fe8",
}
PC_ART = """
................
.oooooooooooooo.
.ohhhhhhhhhhhso.
.ohkkkkkkkkkbso.
.ohkppvvvcckbso.
.ohkppvvvcckbso.
.ohkkkkkkkkkbso.
.ohkkkkkkkkkbso.
.ohbbbbbbbbbbso.
.osssssssssssso.
.oooooooooooooo.
....obbbbbso....
.oooooooooooooo.
.ohbbbbbbbbccso.
.oooooooooooooo.
................
"""

# The Start logo: the banded sun in a window frame.
LOGO = {
    "o": "#3b2648", "1": "#fff4b4", "2": "#ffd670", "3": "#ffa463", "4": "#ff6a8a", "5": "#e0409f", "n": "#21143c", "c": "#37e3e8", "v": "#8b4fe8",
}
LOGO_ART = """
....................
.....oooooooooo.....
...oo1111111111oo...
..o11111111111111o..
.o1111111111111111o.
.o2222222222222222o.
o222222222222222222o
o222222222222222222o
o333333333333333333o
o333333333333333333o
onnnnnnnnnnnnnnnnnno
o444444444444444444o
o444444444444444444o
onnnnnnnnnnnnnnnnnno
.o5555555555555555o.
.onnnnnnnnnnnnnnnno.
..o55555555555555o..
...oo5555555555oo...
.....oooooooooo.....
....................
"""


def banner():
    """The Start menu's side banner: the dusk gradient, VAPOR 95 running up it."""
    from PIL import Image, ImageDraw, ImageFont

    def lerp(a, b, t):
        return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))

    cyan, violet, pink, night = (34, 207, 214), (139, 79, 232), (255, 79, 160), (33, 20, 60)
    for scale, name in ((1, "banner.png"), (2, "banner@2x.png")):
        w, h = 24 * scale, 260 * scale
        im = Image.new("RGB", (w, h))
        px = im.load()
        for y in range(h):
            t = y / (h - 1)
            c = lerp(night, violet, t / 0.45) if t < 0.45 else lerp(violet, pink, (t - 0.45) / 0.55)
            for x in range(w):
                px[x, y] = c
        # the text, drawn flat then turned to read bottom-to-top
        bold = ImageFont.truetype(str(FONTS / "PixelatedMSSansSerif-Bold.ttf"), 16 * scale)
        reg = ImageFont.truetype(str(FONTS / "PixelatedMSSansSerif-Regular.ttf"), 16 * scale)
        strip = Image.new("RGBA", (h, w), (0, 0, 0, 0))
        d = ImageDraw.Draw(strip)
        d.fontmode = "1"
        x = 8 * scale
        y = (w - 16 * scale) // 2 - scale
        d.text((x + scale, y + scale), "Vapor", font=bold, fill=(36, 21, 47, 150))
        d.text((x, y), "Vapor", font=bold, fill=(255, 255, 255, 255))
        x += d.textlength("Vapor", font=bold) + 4 * scale
        d.text((x, y), "95", font=reg, fill=(255, 215, 106, 255))
        im.paste(strip.rotate(90, expand=True), (0, 0), strip.rotate(90, expand=True))
        im.save(IMG / name)


def main():
    ICONS.mkdir(exist_ok=True)
    IMG.mkdir(exist_ok=True)
    for name, art in GLYPHS.items():
        glyph(name, art)
    glyph("sun", SUN)
    picture("folder", FOLDER_ART, FOLDER)
    picture("folder-net", NET_ART, NET)
    picture("dos", DOS_ART, DOS)
    picture("pc", PC_ART, PC)
    picture("logo", LOGO_ART, LOGO)
    banner()
    print(f"wrote {len(list(ICONS.glob('*.svg')))} icons to {ICONS} and the banner to {IMG}")


if __name__ == "__main__":
    main()
