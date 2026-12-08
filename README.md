# Vapor 95 for Herdr

A vaporwave layout for the [Herdr](https://herdr.dev) app. Windows 95 chrome
in warm sand plastic, night-glass terminals over a dusk wallpaper, and one
pink → violet → cyan gradient that always marks the thing that has your
keyboard.

It is built for running several coding agents at once: you can see who needs
you from anywhere in the window, get there in one click, and nothing moves
while they work.

> **Beta.** Expect rough edges.

![Vapor 95](preview.png)

## What you get

- **Taskbar** (bottom). **Start**, one button per space (the shown one is
  pressed in), and a tray on the right: a pink **N need you** button that takes
  you to the next agent waiting on you, your Claude and Codex plan limits as
  two small meters, and the clock. A space whose agent needs you glows pink
  until you look at it.
- **Sidebar** (left). Agents first, sorted by what they want from you:
  **Needs you**, **Done**, **Working**. Then every machine's spaces and their
  tabs. Click a row to go there; right-click for its menu; the + beside a
  machine makes a new space on it. The field at the top opens Herdr's command
  search.
- **Tabs** (top). The shown tab stands taller with the gradient along its top.
  Double-click to rename, right-click for more, + for a new tab. Tabs that
  don't fit go into a » menu. The window's own minimize, maximize and close
  are on the right, and the bare strip between drags the window.
- **Panes are little windows.** Each has a caption with its program and
  folder, how full the agent's context is, its status light, and four keys:
  split right, split down, fill the tab, close. The focused pane's caption
  wears the gradient; the others go dusty mauve.
- **Start menu.** Everything else: new tabs (with any agent installed on that
  machine), new spaces, Go to Agent, terminal profiles, view options, other
  layouts, settings, help. Arrow keys work in it: ↑ ↓ move, → opens a submenu,
  ← closes it, Return chooses, Escape leaves.
- **Notices.** When an agent finishes or needs you while you're looking
  elsewhere, a small window comes up above the tray. Click it to go there. It
  never takes the keyboard and closes by itself.
- **Dialogs that ask in plain words.** Closing a tab with an agent in it asks
  first ("1 agent and every terminal in it will be ended"); a plain shell
  beside other tabs just closes.

![Start menu](screenshots/start-menu.png)

### Status, in plain words

| You see | It means |
| --- | --- |
| A pink bead with a breathing halo | **Needs you**: the agent is waiting on an answer |
| A mint bead | **Done**: it finished since you last looked |
| A small turning sun | **Working** |
| Nothing | Idle |

Colour is never the only signal: each has its own shape, a word in tooltips
and menus, and its own group in the sidebar.

### Terminal profiles

Start › Terminal Profile:

| Profile | Look |
| --- | --- |
| Warm Sand (default) | moonlit text on deep violet, a gold cursor |
| Shroud | near-black violet, for late nights |
| One Hundred Mornings | light: plum ink on pale pink paper |
| Aero | deep teal glass |
| MS-DOS Prompt | VGA colours on black, in the VGA text-mode font |

Start › View chooses how much wallpaper shows through the terminals (Solid,
Smoked Glass, Clear Glass), and turns the katakana captions, the usage meters
and the pink glow on or off. Herdr's own zoom (⌘+ / ⌘−) scales everything.

## Install

Needs the Herdr desktop app on macOS. From a copy of this repository:

```sh
cp -R layouts mods themes ~/.config/herdr-app/
herdr-app check ~/.config/herdr-app/mods/vaporwave
herdr-app do layout.switch --name vaporwave
```

Your own layout stays as it was: ⇧⌘L (or Start › Layout) switches back, and
deleting the copied files removes Vapor 95.

Notices use Herdr's layout-chosen toast (the layout's `"toast"` key). A Herdr
build without it shows its own toasts instead; everything else is the same.

### Keys (optional)

`keys.json` holds a `layout:vaporwave` section, active only while this layout
shows. Merge it into `~/.config/herdr-app/keys.json`:

| Key | Does |
| --- | --- |
| ⌃Esc | opens the Start menu |
| ⌘J | goes to the next agent that needs you (or the next one done) |
| F2 / ⇧F2 | rename the tab / the space, in this layout's dialog |
| ⌘W | closes the tab, asking first if an agent runs in it |

Every other shortcut is your own; menus print whatever your `keys.json` binds.

## What it reaches

The usage meters are the only part that leaves Herdr. Every 5 minutes (and on
Check Now) a small shell script runs on the machine with the most agents and
asks Claude's and Codex's own usage endpoints, using the login each CLI
already keeps there. The tokens stay on that machine and are never printed or
stored; only the percentages come back. Start › View › Usage in the Tray turns
it off.

Nothing else reads files outside the mod's folder or reaches the network.

## Claude Code theme

`claude-code/vaporwave.json` is a matching Claude Code colour theme. See
[claude-code/README.md](claude-code/README.md).

## Files

```
layouts/vaporwave.json      the layout: sidebar, tabs, panes, taskbar
layouts/vaporwave.svg       its picture in Herdr's layout chooser
mods/vaporwave/             the mod: one file per part, kit.js for shared pieces
  art/                      the scripts that drew the wallpaper and the icons
themes/vaporwave*.json      the five terminal profiles
claude-code/                the Claude Code theme
keys.json                   optional keys
RECIPE.md                   the brief to build it from scratch
STYLE.md                    the style guide
```

## Credits

- Pixelated MS Sans Serif by lou (FontStruct), CC BY-SA 3.0.
- PxPlus IBM VGA 8x16 from VileR's Ultimate Oldschool PC Font Pack
  (int10h.org), CC BY-SA 4.0.
- The wallpaper "Warm Sand, 2 A.M." and every icon are drawn by the scripts in
  `mods/vaporwave/art/`.

Licences for the fonts are beside them in `mods/vaporwave/fonts/`. The rest is
MIT (see `LICENSE`).
