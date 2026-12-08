# Vapor Plaza Hotel & Casino

Herdr as the card room of a vaporwave hotel casino ("Vapor Plaza" for short).
Every tab is a card hanging from the top edge of the window; the terminals are
the cards you have played, lying on the table. The casino floor supplies the
cards, suits, chip and felt; the hotel's shopping arcade supplies the made-up
brands, the sale sticker and the points card. No sidebar, no tab strip, no bottom bar. Built for running
several coding agents at once: a card that needs you hangs lowest and glows
pink, one click takes you there, and nothing else moves while they work.
`STYLE.md` has the palette, type and rules in full.

![Vapor Plaza](preview.png)

## What you see

The window has no titlebar (`titlebar: "none"`, traffic lights moved off
screen) and the wallpaper `mods/vaporwave/img/wall/felt.jpg` behind everything
(cover). Terminals are 90% opaque. Fonts: Pixelated MS Sans Serif 11 px for
cards and controls (shipped in `mods/vaporwave/fonts/`), Tahoma 12 for long
text, Arial Black slanted for signs, Menlo 13 in terminals.

Top to bottom:

- **Hand** (100 px, `window_drag`, no background of its own). Pieces hang from
  the top edge: square top corners, rounded bottom corners, a 1 px ink outline
  and a hard shadow 3 px below. Left to right:
  - **Chip** (a 50 px poker chip). Opens the one menu, hanging under it. It
    is a reel (below) that rests on its first frame and plays once every 190
    frames (about 21 s): one turn with a 5 px hop, showing a spade on its back,
    then a glint on the rim. Its shadow is drawn into the frames so it narrows
    with the chip. While the menu is open it is the still chip, 3 px lower.
  - For each space, in Herdr's order: a **deck** (a cobalt card back, 58–108
    px wide by its name: suit, tab count, name; yellow lettering when it is
    the shown space), then that space's **cards**.
  - **Card**, one per tab, always 134 px wide. From the top: the program's brand
    picture (124×48 art, pixel for pixel, anchored at the bottom,
    so a resting card shows the wordmark and a taller card shows it all); a
    19 px row with the tab's number and its space's suit, the tab's name, "+N"
    for helper threads and the status mark; a 13 px status line. The card on
    the table is sign yellow. Heights: 58 px resting, 68 done, 84 working
    (the picture's 48 px plus the 36 px under it, so the
    whole picture shows), 92 needs you (`.spring("height")`). While its agent
    works the picture is its reel (below) and the name row carries no sun. A card that needs you has a pink layer behind it
    breathing (`.loop("opacity")`, 1.2 s) instead of the shadow. An idle
    card's picture is pale. A thin strip along the picture's bottom shows how
    full the agent's context is, when known.
  - A dashed **slot** with a + after the shown space's cards: a new tab there.
  - At the right: a tomato **starburst sticker** "N NEED YOU" (mint "N DONE"
    when nobody waits; absent when neither); the **Plaza Points** card (a
    row a provider: icon and name; a column a kind of limit: 5 HR, DAY, WEEK,
    MONTH; each cell a 36 px gauge with the percent left written in it,
    orange under 30%, pink under 15%; without the names, and with 32 px
    gauges, when the hand would otherwise fold a space away); an LCD
    **clock** with 営業中 25H under it; the window's minimize, maximize and
    close keys.
- **Table** (`tab: "active"`, 12 px gap, padding 10/12, `lone: true`). Each
  pane is a card: a 5 px cream border, 9 px corners, a 26 px top edge drawn by
  the mod. The border and top edge are yellow on the pane with the keyboard
  when the tab is split (`focus_lone: false`). On the top edge: the tab's
  number and suit, "program — folder (branch)" in bold, a context gauge, the
  status mark, and four keys: split right, split down, zoom, close.

### Suits and brands

A space's suit comes from its place in Herdr's order: ♠ ♥ ♦ ♣ ★ ☾, then again.
Hearts and diamonds are red, the star cobalt, the moon teal, the rest ink.

A program's brand: Claude Code → Crystal Claude; Codex → KODEX Moments; Pi →
HOT π; oh-my-pi → OH MY π; Antigravity → ANTI-GRAVY; Hermes → HERMY'S; Gemini
→ GEMINT; OpenCode → OPEN CODE; Cursor → KURSOR; Copilot → CO-PILOT; Grok →
GROK ROCKS; Amp → AMPED; goose → LOOSE GOOSE; DeepSeek → DEEP SEEK; Kimi →
KIMI; Kiro → KIRO BOO!; Qoder → QODER OATS; Crush → KRUSH; Ollama → OH LLAMA;
a shell → SEA SHELL; anything else → No Name Brand with the program's name
printed over it. A brand is found by the program's key in Herdr's table, else
the name its agent reports, else the first word of its name (`kit.js`
`BRANDS`). A banner is 124 × 48: a picture in the top 26 px, the name at 2x
in the bottom 22, which is all a resting card shows. The art is pixel art drawn at 1x and saved at 2x.

**Reels** (`reel.js`): each brand but the shell has a short loop, drawn by
`brands.py` as one PNG with every frame side by side (`img/reel-<brand>.png`,
16 to 24 frames): Crystal Claude's bubbles rise, KODEX's stripes slide and
its shutter blinks, HOT π steams and its π flickers, the gravy boat bobs and
drips upward, HERMY'S wings beat, No Name's scanner crosses the barcode. A
`Reel` is a nested view that shows one frame through a window one frame wide
(`image(sheet).left(-frame * w)` inside `overflow_hidden`). The hand owns one
timer (110 ms): it steps a shared frame count, makes or releases a reel for
each working card (`cx.new` is legal in a timer, not in render), and
`cx.notify(reel)`s only the reels, so the hand itself is not drawn again for a
frame. An animated GIF also plays in `image()`, but repaints at the screen's
rate and cost about two thirds more CPU in the test window; reels cost about
what the turning suns did. View › Moving Pictures (`motion`) turns reels and
the chip's flip off.

### Overlays

- **The chip's menu**: a cream slab with a 28 px banner down its left ("VAPOR
  PLAZA" running upward). Items: New Tab; New Tab with Agent ▸; New Space ▸;
  Go to Agent ▸; Wallpaper ▸; Terminal Colours ▸; View ▸; Layout ▸; Find a
  Command…; Settings…; Help ▸; Quit Herdr….
- **Menus** everywhere else are the same slab with 24 px rows: ticks or icons
  at the left, shortcuts (read from `keys()`) at the right, ▸ for a submenu,
  grout lines between groups, a yellow strip on the row under the pointer.
- **Dialogs**: a slab with a yellow sign band and a close key. Rename (a dark
  water field, Rename / Cancel), Close Tab and Close Space (the chip, a bold
  question, one plain sentence of consequence, the action as the yellow
  button, Cancel), confirm, and About (wallpaper thumbnail, versions, the
  rule).
- **Notice**: Herdr's toast as a 330×92 coupon headed ATTENTION GUESTS, with
  the agent's program icon, the title, the body and "Click to go there". It
  sits inside the table's top right corner, clear of the hand and of the top
  card's keys; more stack downward.

## How it behaves

- **Going places**: clicking a card shows its tab, switching space if needed
  (on release, so a press can become a drag); if an agent in it needs you,
  the click goes straight to that agent. Clicking a deck goes to that space. The sticker and the
  `vaporwave.next` command go to the next blocked agent after the focused one
  (or the next done one when none is blocked).
- **Fitting**: a card keeps its width; pieces are placed absolutely
  (`.spring("left")`) so they can overlap. Short of room, in order: decks give
  up their names' width; the cards of a space close up, each lying over the
  one before it by the same amount, down to 46 px showing; a deck lies over
  the last card of the space before it too; other spaces fold into their decks
  one at a time (quiet ones first, then from the right) and are dealt back if
  they turn out to fit; what is left closes up to 26 px; last, the showing card
  and the ones that need you are lain over too (never under 84 px). The + key
  never lies over a card. A card that needs you is never folded; neither is
  one that has finished. A piece lying over a card casts a 3 px shadow on it.
- **The card under the pointer** is drawn last, so all of it shows, and hangs
  as low as whatever was lying over it. Overlapping cards all report the
  hover (the kit has no `occlude`), so the hand works out the top one itself:
  the card already raised while the pointer stays on it, else the rightmost.
  The highlight, the tooltip and the **× key** (top right of the picture;
  `Close Tab`, with the same confirmation as the menu) follow that card only.
  A middle click on a card closes its tab too. A turning svg (`.spin`) is
  painted over whatever lies on top of it, so a card that is lain over keeps
  its sun still. A tab you "put away" (`tab.settle`) leaves the hand
  until its agent wants you; its deck's menu still lists it.
- **The table** (`table.js`): the layout's `table` node is a stack of `main`
  (the active tab block) and `spread`: a row of up to three columns, each one
  slot or a column of up to three slots, so cards lie side by side and one
  above another (six at most).
  A slot is a column: a 26 px block for the `slot` role with
  `props: { tab, col }`, then one `{ "terminal": … }` block per terminal of that
  tab (in a row instead when the card lies across the whole table), each with a 5 px cream border and a yellow `focus.border` (Herdr turns
  a terminal block's own border when it has the keyboard). Laying, picking up
  and filling rewrite that node with `layout.set` and pick the stack's child
  with `layout.select`; shared `vw.table` = `{ cols, tabs, zoom, show, sig, at }`
  mirrors it for redraws (`cols`: tab ids top to bottom, columns left to
  right). A card laid from a menu takes a new column while there are fewer
  than three, then goes under the shortest. Filling the table with one card
  writes one row with the others hidden; `col` in each header's props keeps
  the arrangement. Node ids replace anything but letters and digits (a
  remote id has a slash); a slot's tab is read from its header's props.
- **Keeping it true** (`Hand.syncTable`, on every redraw): laid tabs that are
  gone, or whose terminals changed, are laid again; the spread shows exactly
  when the active tab is one of its cards; when the tab changes the keyboard
  moves to that card's frame (`pane.focus { terminal }`); when another frame
  is clicked its tab becomes the active one. Each step is sent once per state.
- **Dragging a card** (`drag.js`): a press on a card is a click on release,
  or, after 6 px, a drag. The hand opens a frameless `kind: "window"` overlay
  over the whole window; it draws the card at the pointer
  (`on_window_mouse_move`, springs on `left` and `top`), outlines the place it
  would take, and on release lays it there, or flies it back. The place goes
  by the laid card under the pointer and its nearest edge (`dropPlace`): left
  or right makes a new column beside that card's column, top or bottom puts it
  above or below that card; with no room that way it takes the other, and
  with none at all the card says so. Dragging a card that is already laid
  moves it. In the hand the card's place is a dashed outline until then.
- **Right-click**: a card (Lay on the Table or Pick Up, Rename Tab…, Move
  Left, Move Right, Put Away, its helper threads, New Tab Here, Close Tab); a deck (its tabs, New Tab Here,
  Rename Space…, Show in Finder, Close Space…).
- **Menus** are popup overlays (`frame: "none"`) placed in window px and kept
  inside the window. The chip opens on press and a second press closes it.
  Hovering a ▸ row opens its submenu beside it. Keys: ↑ ↓ move, → or Return
  opens a submenu, ← closes it, Return chooses, Escape closes all, a letter
  jumps to the next item starting with it.
- **Closing**: a tab with no agent, beside other tabs, closes at once. Any
  other tab asks first, naming how many agents will end.
- **Wallpaper** sets the layout's `background` with `layout.set`: Card Table
  (the default), Convention Carpet, Pool Room, Open Sea. Each is
  `img/wall/<name>.jpg`, 3840×2400: drawn at 5120×3200 and scaled down, with
  no blur over it, saved at JPEG quality 92 with full colour resolution. Herdr
  keeps a picture in memory under its path until it restarts, so a wallpaper
  drawn again shows after a restart, or at once under a new path. **Terminal Colours**
  sets its `theme`: MS-DOS Prompt (the default), Night Pool (`vaporwave`),
  Hotel Lounge, Open Sea. MS-DOS Prompt
  also sets the font to PxPlus IBM VGA 8x16 at 16 px, remembers the font you
  had, and the next choice puts it back.
- **View**: Full Screen, glass (the layout's `terminal_opacity`: Solid 1,
  Smoked Glass 0.9, Clear Glass 0.72), Japanese on the Signs, Moving Pictures, Plaza Points,
  Glow When an Agent Needs You, Count on the Dock Icon (shared `vw.prefs`),
  and Herdr's zoom.
- **Dock badge**: `setBadge` with the number of agents that need you; cleared
  when the layout closes.
- **Notices**: the layout names the mod as its toast (`"toast": "vaporwave"`).
  Herdr opens that copy in its own frame at the bottom right, so the copy
  opens the notice again as a frameless `kind: "window"` overlay (it doesn't
  take the keyboard) and closes itself. A notice closes after its timeout (8 s
  by default).
- **Plaza Points** (`usage.js`): every 5 minutes `exec` runs a shell script on
  each machine, the one with the most agents first. It asks Claude's and
  Codex's usage endpoints with the logins their CLIs keep there, and runs
  `omp usage --json --redact` and `agy usage --json` where those are
  installed. Tokens stay on that machine. Claude's is taken from after
  `"claudeAiOauth"` in its login file: the file's first `"accessToken"`
  belongs to an MCP server. Every answer becomes one shape, shared `vw.usage`
  = `{ list, from }`, a service being `{ key, name, plan, windows: [{ kind,
  label, pct, resets }] }`; `kind` (hours, day, week, month) comes from the
  window's length and picks its column, and a cell shows the fullest window
  of its kind. A provider is taken from the first machine that knows it, and
  from its own CLI before oh-my-pi's copy. The card's menu lists each limit,
  what's left and when it resets, with Check Now.
- **Zoom**: sizes written in the mod scale with `settings().zoom`; measured
  bounds and overlay positions are window px and are converted at the edges.
- **Mod commands** (for `keys.json`): `vaporwave.start`, `vaporwave.next`,
  `vaporwave.renametab`, `vaporwave.renamespace`, `vaporwave.closetab`,
  `vaporwave.cleartable`, `vaporwave.about`, `vaporwave.usage`.

## Files

- `layouts/vaporwave.json`: root column → hand block → table stack (`main`,
  the active tab, and `spread`, the laid cards). Mod content is
  `{ "mod": "vaporwave", "props": { "role": … } }`; the pane header too.
- `mods/vaporwave/main.js`: picks the part by `props().role` (hand, pane,
  slot, drag, menu, sheet, notice). `kit.js`: tokens, slabs, buttons, status marks, suits,
  brands, menus, dialogs, prefs. One file per part beside it.
- `mods/vaporwave/art/`: `felt.py`, `carpet.py`, `pool.py`, `sky.py` (the wallpapers,
  numpy and Pillow), `brands.py` (brand pictures and their reels, the chip and its flip, the banner),
  `make_icons.py` (the small glyphs). They write into `mods/vaporwave/img/`,
  the wallpapers into `img/wall/`.
- `themes/vaporwave*.json`: the four terminal colour sets; `claude-code/`: a
  Claude Code theme; `keys.json`: optional `layout:vaporwave` keys.
