# Vapor Plaza

Herdr as a card table in a dead mall. Every tab is a card hanging from the top
edge of the window; the terminals are the cards you have played, lying on
convention carpet. No sidebar, no tab strip, no bottom bar. Built for running
several coding agents at once: a card that needs you hangs lowest and glows
pink, one click takes you there, and nothing else moves while they work.
`STYLE.md` has the palette, type and rules in full.

![Vapor Plaza](preview.png)

## What you see

The window has no titlebar (`titlebar: "none"`, traffic lights moved off
screen) and the wallpaper `mods/vaporwave/img/carpet.jpg` behind everything
(cover). Terminals are 90% opaque. Fonts: Pixelated MS Sans Serif 11 px for
cards and controls (shipped in `mods/vaporwave/fonts/`), Tahoma 12 for long
text, Arial Black slanted for signs, Menlo 13 in terminals.

Top to bottom:

- **Hand** (92 px, `window_drag`, no background of its own). Pieces hang from
  the top edge: square top corners, rounded bottom corners, a 1 px ink outline
  and a hard shadow 3 px below. Left to right:
  - **Chip** (a 50 px poker chip). Opens the one menu, hanging under it.
  - For each space, in Herdr's order: a **deck** (a cobalt card back, 58–108
    px wide by its name: suit, tab count, name; yellow lettering when it is
    the shown space), then that space's **cards**.
  - **Card**, one per tab, 64–134 px wide. From the top: the program's brand
    picture (124×48 art scaled to the card's width and anchored at the bottom,
    so a resting card shows the wordmark and a taller card shows it all); a
    19 px row with the tab's number and its space's suit, the tab's name, "+N"
    for helper threads and the status mark; a 13 px status line. The card on
    the table is sign yellow. Heights: 58 px resting, 68 done, 84 needs you
    (`.spring("height")`). A card that needs you has a pink layer behind it
    breathing (`.loop("opacity")`, 1.2 s) instead of the shadow. An idle
    card's picture is pale. A thin strip along the picture's bottom shows how
    full the agent's context is, when known.
  - A dashed **slot** with a + after the shown space's cards: a new tab there.
  - At the right: a tomato **starburst sticker** "N NEED YOU" (mint "N DONE"
    when nobody waits; absent when neither); the **Plaza Points** card (Claude
    and Codex: icon, a 44 px meter of what's left, a percentage); an LCD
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
HOT π; Antigravity → ANTI-GRAVY; Hermes → HERMY'S; a shell → SEA SHELL;
anything else → No Name Brand with the program's name printed over it. The art is pixel art drawn at 1x and saved at 3x.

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
- **Notice**: Herdr's toast as a 330×92 coupon headed ATTENTION SHOPPERS, with
  the agent's program icon, the title, the body and "Click to go there". It
  sits inside the table's top right corner, clear of the hand and of the top
  card's keys; more stack downward.

## How it behaves

- **Going places**: clicking a card shows its tab, switching space if needed
  (on release, so a press can become a drag); if an agent in it needs you,
  the click goes straight to that agent. Clicking a deck goes to that space. The sticker and the
  `vaporwave.next` command go to the next blocked agent after the focused one
  (or the next done one when none is blocked).
- **Fitting**: card width is the room divided by the cards, between 64 and 134
  px. Decks give up their names' width before a card gets narrower than 112.
  Under 84 px, other spaces fold into their decks one at a time (quiet ones
  first, then from the right) and are dealt back if they turn out to fit. A
  card that needs you keeps at least 108 px and is never folded; neither is
  one that has finished. A tab you "put away" (`tab.settle`) leaves the hand
  until its agent wants you; its deck's menu still lists it.
- **The table** (`table.js`): the layout's `table` node is a stack of `main`
  (the active tab block) and `spread` (a row, or a column of rows, of slots).
  A slot is a column: a 26 px block for the `slot` role with
  `props: { tab }`, then one `{ "terminal": … }` block per terminal of that
  tab, each with a 5 px cream border and a yellow `focus.border` (Herdr turns
  a terminal block's own border when it has the keyboard). Laying, picking up
  and filling rewrite that node with `layout.set` and pick the stack's child
  with `layout.select`; shared `vw.table` = `{ tabs, zoom, show, sig, at }`
  mirrors it for redraws. Rows: up to three in one, four as 2 + 2, five as
  3 + 2, six as 3 + 3. Node ids replace anything but letters and digits (a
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
  would take (the cell of the arrangement with one more card that the pointer
  is over), and on release lays it there, or flies it back. In the hand the
  card's place is a dashed outline until then.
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
  (the default), Convention Carpet, Pool Room, Open Sea. **Terminal Colours**
  sets its `theme`: MS-DOS Prompt (the default), Night Pool (`vaporwave`),
  Hotel Lounge, Open Sea. MS-DOS Prompt
  also sets the font to PxPlus IBM VGA 8x16 at 16 px, remembers the font you
  had, and the next choice puts it back.
- **View**: Full Screen, glass (the layout's `terminal_opacity`: Solid 1,
  Smoked Glass 0.9, Clear Glass 0.72), Japanese on the Signs, Plaza Points,
  Glow When an Agent Needs You, Count on the Dock Icon (shared `vw.prefs`),
  and Herdr's zoom.
- **Dock badge**: `setBadge` with the number of agents that need you; cleared
  when the layout closes.
- **Notices**: the layout names the mod as its toast (`"toast": "vaporwave"`).
  Herdr opens that copy in its own frame at the bottom right, so the copy
  opens the notice again as a frameless `kind: "window"` overlay (it doesn't
  take the keyboard) and closes itself. A notice closes after its timeout (8 s
  by default).
- **Plaza Points**: every 5 minutes `exec` runs a shell script on the machine
  with the most agents; it reads the Claude and Codex CLI logins there and
  asks each service's usage endpoint. Tokens stay on that machine; the result
  is shared `vw.usage`. The card's menu lists each limit, what's left and when
  it resets, with Check Now.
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
  numpy and Pillow), `brands.py` (brand pictures, the chip, the banner),
  `make_icons.py` (the small glyphs). They write into `mods/vaporwave/img/`.
- `themes/vaporwave*.json`: the four terminal colour sets; `claude-code/`: a
  Claude Code theme; `keys.json`: optional `layout:vaporwave` keys.
