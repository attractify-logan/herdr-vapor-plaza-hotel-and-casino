# Vapor 95

Herdr as a vaporwave desktop: Windows 95 chrome in warm sand plastic, terminals
of night glass over a dusk wallpaper, and one pink → violet → cyan gradient on
whatever has the keyboard. Built for running several coding agents at once: who
needs you is visible from anywhere, one click gets you there, and nothing moves
while they work. `STYLE.md` has the palette, type and rules in full.

![Vapor 95](preview.png)

## What you see

The window has no titlebar (`titlebar: "none"`, traffic lights moved off
screen) and the wallpaper `mods/vaporwave/img/dusk.jpg` behind everything
(cover). Terminals are 86% opaque with no pane background, so the wallpaper
shows through them. Fonts: Pixelated MS Sans Serif 11 px for chrome (shipped in
`mods/vaporwave/fonts/`), Tahoma 12 for names and long text, Menlo 13 in
terminals.

Top to bottom:

- **Desk** (a row, 10 px padding, 10 px gap):
  - **Sidebar** (238 px, resizable 170–420). A sand window frame (3 px, the
    Windows 95 bevel, border only) around a night-glass well (`#150c29` at
    85%). Above the well, a sunken "Find a command…" field that opens the
    command palette. In the well, a scrolling list:
    - `NEEDS YOU`, `DONE`, `WORKING`: agents, each ranked by its most urgent
      thread. Rows show the program's icon, the tab's name, "space · machine"
      dimmed, a context gauge when known, and the status mark. Empty groups
      aren't drawn.
    - Then one heading per machine (`THIS MAC`, then each machine's name) with
      a + key (new space there). Space rows: a disclosure triangle, a folder
      (a networked one for remote spaces), the name, the most urgent status
      mark or a tab count. Tab rows under an open space: program icon, name,
      status mark, a close key on hover.
    - Headings are pink pixel caps with a small cyan katakana caption at the
      right; clicking one folds its section. The selected row has the cool
      gradient `#7a45e0` → `#1fc4cc` with white bold text. Rows are 24 px.
  - **Work** (a column):
    - **Tabs** (30 px, `window_drag`). Sand tabs 76–190 px wide standing on the
      pane below. The shown tab is 28 px tall with a 3 px gradient strip along
      its top and bold text; the others 24 px, a shade darker. Each has its
      status mark, its name and a close key (always on the shown tab, on hover
      on the others). Then a + key; a » key when tabs don't fit; and at the far
      right the window's minimize, maximize and close keys.
    - **Panes** (`tab: "active"`, 10 px gap, `lone: true`). Each pane is a
      window: a 3 px sand border and a 22 px header drawn by the mod. The
      caption is 20 px: the gradient when the pane has the keyboard, dusty
      mauve `#7d6c86` → `#a898ac` when not. In it: the program's icon,
      "program — folder (branch)" in white bold pixel type over its own shadow,
      a context gauge, the status mark, and four 16×14 sand keys: split right,
      split down, zoom, close.
- **Taskbar** (38 px, sand, a highlight line along its top):
  - **Start**: the sunset logo and "Start" in bold; pressed in while its menu
    is open.
  - **Space buttons**: one per space, sharing the row (36–172 px each), with an
    etched divider where the machine changes. Folder icon or status mark, then
    the name. The shown space is pressed in with a dithered face and bold text.
    A space with an agent that needs you, when it isn't the shown one, has a
    pink layer under its label breathing (1.1 s).
  - **Tray** (a sunken well at the right): a pink "N need you" button when any
    agent is blocked (else a mint "N done" when any finished); Claude and Codex
    usage as icon, a 30 px meter of what's left and a percentage; the clock.

### Overlays

- **Start menu**: a sand panel above the Start button, 28 px rows, with a 24 px
  banner down its left (night → violet → pink, "Vapor 95" running upward).
  Items: New Tab; New Tab with Agent ▸; New Space ▸; Go to Agent ▸; Terminal
  Profile ▸; View ▸; Layout ▸; Find a Command…; Settings…; Help ▸; Shut Down….
- **Menus** everywhere else are the same panel with 22 px rows: checkmarks or
  icons at the left, shortcuts (read from `keys()`) at the right, ▸ for a
  submenu, etched separators.
- **Dialogs**: a sand window with a gradient caption and a close key. Rename
  (a sunken night-glass field, Rename / Cancel), Close Tab and Close Space
  (the logo, a bold question, one plain sentence of consequence, the action as
  the outlined default button, Cancel), confirm, and About (wallpaper thumbnail,
  logo, versions).
- **Notice**: Herdr's toast as a 320×74 window with a gradient caption (the
  toast's title), the agent's program icon, the body and "Click to go there".
  It sits 8 px above the taskbar at the right edge; more stack upward.

## How it behaves

- **Status marks**, the same everywhere: needs you = a pink glass bead with a
  halo that breathes (opacity, 1.2 s); done = a mint bead; working = a small
  sun that turns (2.6 s); idle = nothing. All motion uses `.loop()` / `.spin()`,
  never a timer.
- **Going places**: clicking a sidebar row, a taskbar button, a tab or a notice
  goes there. The tray's "N need you" and the `vaporwave.next` command go to
  the next blocked agent after the focused one (or the next done one when none
  is blocked). The sidebar's order is given to Herdr with `setAgentOrder`.
- **Menus** are popup overlays (`frame: "none"`) placed in window px, kept
  inside the window and above the taskbar. The Start button opens on press and
  a second press closes it. Hovering a ▸ row opens its submenu beside it.
  Keys: ↑ ↓ move, → or Return opens a submenu with its first item selected, ←
  closes it and gives the keys back, Return chooses, Escape closes all, a
  letter jumps to the next item starting with it. Pressing, dragging onto an
  item and letting go chooses it.
- **Right-click**: a tab (Rename Tab…, Move Left, Move Right, New Tab, Close
  Tab); a space in the sidebar or the taskbar (its tabs, New Tab Here, Rename
  Space…, Show in Finder, Close Space…); an agent row (peek, keep).
- **Closing**: a tab with no agent, beside other tabs, closes at once. Any
  other tab asks first, naming how many agents will end.
- **Terminal Profile** sets the layout's `theme` with `layout.set`: Warm Sand
  (`vaporwave`), Shroud, One Hundred Mornings (light), Aero, MS-DOS Prompt.
  MS-DOS Prompt also sets the font to PxPlus IBM VGA 8x16 at 16 px, remembers
  the font you had, and the next profile puts it back.
- **View**: Sidebar (`layout.toggle`), Full Screen, glass (the layout's
  `terminal_opacity`: Solid 1, Smoked Glass 0.86, Clear Glass 0.7), Katakana
  Captions, Usage in the Tray, Glow When an Agent Needs You (shared
  `vw.prefs`), and Herdr's zoom.
- **Notices**: the layout names the mod as its toast (`"toast": "vaporwave"`).
  Herdr opens that copy in its own frame at the bottom right, over the tray, so
  the copy opens the notice again as a frameless `kind: "window"` overlay above
  the taskbar (it doesn't take the keyboard) and closes itself. A notice
  closes after its timeout (8 s by default).
- **Usage meters**: every 5 minutes `exec` runs a shell script on the machine
  with the most agents; it reads the Claude and Codex CLI logins there and asks
  each service's usage endpoint. Tokens stay on that machine; the result is
  shared `vw.usage`. The tray menu lists each limit, what's left and when it
  resets, with Check Now.
- **Zoom**: sizes written in the mod scale with `settings().zoom`; measured
  bounds and overlay positions are window px and are converted at the edges.
- **Mod commands** (for `keys.json`): `vaporwave.start`, `vaporwave.next`,
  `vaporwave.renametab`, `vaporwave.renamespace`, `vaporwave.closetab`,
  `vaporwave.about`, `vaporwave.usage`.

## Files

- `layouts/vaporwave.json`: root column → desk row [sidebar block, work column
  [tabs block, pane block]] → taskbar block. Every block's content is
  `{ "mod": "vaporwave", "props": { "role": … } }`; the pane header too.
- `mods/vaporwave/main.js`: picks the part by `props().role` (taskbar, sidebar,
  tabs, pane, menu, sheet, notice). `kit.js`: tokens, bevels, buttons,
  captions, status marks, menus, dialogs, prefs. One file per part beside it.
- `mods/vaporwave/art/make_art.py`, `make_icons.py`: draw the wallpaper, the
  Start banner and every icon (Python with Pillow and numpy).
- `themes/vaporwave*.json`: the five terminal profiles; `claude-code/`: a
  matching Claude Code theme; `keys.json`: optional `layout:vaporwave` keys.
