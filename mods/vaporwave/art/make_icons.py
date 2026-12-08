"""Vapor Plaza's small icons, drawn from pixel grids.

Run:  python mods/vaporwave/art/make_icons.py
Writes mods/vaporwave/icons/*.svg. The suits and the starburst (suit-*.svg,
burst.svg) are plain paths kept beside them; brands.py draws the pictures.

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
    print(f"wrote {len(list(ICONS.glob('*.svg')))} icons to {ICONS}")


if __name__ == "__main__":
    main()
