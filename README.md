# Vapor Plaza Hotel & Casino, for Herdr

A vaporwave, [Balatro](https://www.playbalatro.com)-inspired layout for the
[Herdr](https://herdr.dev) app, built like the card room of a hotel casino
that never closes. Your coding agents are a hand of pixel-art playing cards:
every tab is a card hanging from the top edge of the window, and the
terminals are the cards you have played, lying on the felt. There is no
sidebar, no tab strip and no bar along the bottom.

![Vapor Plaza: three agents' cards laid on the table](preview.png)

Where the look comes from:

- **Balatro**: the card table, the chunky pixels, cards that hang, drop and
  overlap like a held hand, and a chip that flips.
- **Vaporwave and mall-soft album covers**: teal felt, hot pink, sunset
  yellow, a pool room, an open sea, and a little Japanese on the signs.
- **Windows 95 and MS-DOS**: bevelled keys, pixel fonts, and a VGA text-mode
  terminal as the default colours.
- **Parody shopping-mall brands**: every agent program gets a made-up product
  for its card. Claude Code is Crystal Claude, Codex is KODEX Moments, Pi is
  HOT π, oh-my-pi is OH MY π, Antigravity is Zero-G Sauce by ANTI-GRAVY, and
  so on for twenty of them.

While an agent works, its card's picture moves:

| | | | |
| --- | --- | --- | --- |
| ![Crystal Claude: bubbles rise](screenshots/loops/claude.gif) | ![KODEX Moments: the stripes run and the shutter blinks](screenshots/loops/codex.gif) | ![HOT π: it steams](screenshots/loops/pi.gif) | ![OH MY π: the pie steams and the cherry hops](screenshots/loops/omp.gif) |
| ![ANTI-GRAVY: the gravy boat floats](screenshots/loops/gravy.gif) | ![HERMY'S: the wings beat](screenshots/loops/hermy.gif) | ![GEMINT: the twin stars take turns](screenshots/loops/gemini.gif) | ![OPEN CODE: the bulbs chase and the sign stutters](screenshots/loops/opencode.gif) |
| ![KURSOR: the pointer leaves its trail](screenshots/loops/cursor.gif) | ![CO-PILOT: the jet crosses the sky](screenshots/loops/copilot.gif) | ![GROK ROCKS: the candy pops](screenshots/loops/grok.gif) | ![AMPED: the battery charges](screenshots/loops/amp.gif) |
| ![LOOSE GOOSE: it bobs and honks](screenshots/loops/goose.gif) | ![DEEP SEEK: the sonar rings spread](screenshots/loops/deepseek.gif) | ![KIMI: the rocket goes round the moon](screenshots/loops/kimi.gif) | ![KIRO BOO!: the ghost floats](screenshots/loops/kiro.gif) |
| ![QODER OATS: the bowl steams](screenshots/loops/qoder.gif) | ![KRUSH: it fizzes and the slice turns](screenshots/loops/crush.gif) | ![OH LLAMA: it chews](screenshots/loops/ollama.gif) | ![No Name Brand: the scanner reads the barcode](screenshots/loops/generic.gif) |

It is called Vapor Plaza for short. The casino floor gives it the cards, the
suits, the chip and the felt; the hotel's shopping arcade gives it the
made-up brands, the sale sticker and the points card.

It is built for running several coding agents at once: a card that needs you
hangs lower than the rest and glows pink, one click on it takes you there, and
nothing else moves while they work.

> **Beta.** Expect rough edges.

## The one rule

- **Cream card** is something you can click: cards, buttons, menus.
- **Dark water** is something you read: terminals, text fields.
- **Sign yellow** is where you are: the card on the table, the pane with the
  keyboard, the menu row under the pointer.
- **Pink, and hanging low,** is an agent that needs you.

## What you get

![The hand](screenshots/hand.png)

**The hand**, left to right:

- **The chip** <img src="screenshots/loops/chip.gif" alt="The chip turning over" width="56" align="right">
  opens the one menu: new tabs and spaces, every agent,
  wallpaper, terminal colours, view options, layouts, settings. Every twenty
  seconds or so it turns over once.
- **A deck per space**, in Herdr's order. Each space has a suit (♠ ♥ ♦ ♣ ★ ☾),
  printed on its cards so a card says where it lives without a word. Click a
  deck to go to that space; click it again, or right-click, for its menu.
- **A card per tab.** Its number and suit, its name, what its agent is doing
  and for how long, and its program's brand. Click to show it, drag it down
  to lay it beside, above or below what is showing, double-click to rename, right-click for
  its menu (lay on the table, rename, move, put away, its helpers, close).
  Point at a card and a **× key** shows on its corner: that closes the tab
  (it asks first if an agent is running there). A middle click does the same.
- **The dashed slot** deals a new tab into the space you are in.
- **The sale sticker** counts the agents that need you. Click it to go to the
  one that has waited longest. With nobody waiting it turns mint and counts
  the ones that have finished.
- **Plaza Points**, the players' club card, is the percent left of each plan's
  limits: a row for each provider (Claude, Codex, Antigravity, and whatever
  oh-my-pi is signed in to) and a column for each kind of limit (5-hour,
  daily, weekly, monthly, as the provider has them). A gauge turns orange
  under 30% left and pink under 15%. Click for every limit and when it
  resets. When the hand is short of room the card drops the names and keeps
  the icons.

  <img src="screenshots/points.png" alt="The points card and its menu" width="410">
- **The clock,** then the window's own keys.

![A full hand: cards overlap, and the one under the pointer comes to the top](screenshots/fan.png)

Cards never get narrower. When there are more than fit side by side they
close up like a held hand, each lying over the one before it; the card you
point at comes to the top. The card that is showing and any that needs you
stay whole. If it is still too full, the quiet spaces fold into their decks
one at a time. A card that needs you, or has finished, is always dealt.

**The table.** Each pane is a card with a cream edge. Its top edge carries the
tab's number and suit, "program — folder (branch)", how full the agent's
context is, its status light, and four keys: split right, split down, zoom,
close. In a split, the card with the keyboard turns yellow. Alone in its tab,
the zoom key maximizes the window instead (there is nothing to fill).

### Several cards on the table

![Three cards on the table](screenshots/table.png)

Drag a card down out of the hand and drop it on the table: it lies with the
card that is showing, and both stay their own tabs. Where you let go decides
how they lie:

- over the **left or right** part of a card, it lies **beside** it;
- over the **top or bottom** part, it lies **above or below** it.

The place it will take lights up while you hold it. Up to six lie together,
three across and three deep, from any space or machine. To move a laid card,
drag its card out of the hand again and drop it somewhere else.

| | |
| --- | --- |
| ![A card held over the lower half of the table](screenshots/table-drag.png) | ![Two cards one above the other, a third beside them](screenshots/table-stack.png) |

- Each laid card keeps its own top edge: its number and suit, its name, what
  runs in it, its context and status, and two keys: **fill the table** with
  it (and back), and **pick up** (back to the hand; it keeps running).
- In the hand, a laid card stands on a **yellow foot**. Click any of them to
  come back to the table; click any other card to see that one alone. The
  table is still there when you come back, and after a restart.
- Click a laid card to type in it: its top edge and frame turn yellow, and it
  becomes the active tab, so keys like close and rename act on it.
- Without dragging: right-click a card › **Lay on the Table**, or **Pick Up**.
  The chip has **Pick Up All Cards**.
- A tab that closes leaves the table by itself; with one card left, the table
  is that card alone again.

### Status, in plain words

| You see | It means |
| --- | --- |
| A card hanging lowest, glowing pink, "Needs you · 2m" | The agent is waiting for you, and for how long |
| A card hanging a little low, green tick, "Done · 1m ago" | It finished and you haven't looked yet |
| A card hanging low with its whole picture showing and moving (bubbles rise, the gravy boat floats), "Working · 4m" | It is busy; leave it alone |
| A short, pale card, only the foot of its picture showing | Nothing is running there |

The Dock icon counts the agents that need you (View › Count on the Dock Icon).
View › Moving Pictures turns the moving pictures and the chip's flip off; a
working card then shows a still picture and a small turning sun.

### Brands

Each program has a made-up brand printed on its card:

| Program | Brand |
| --- | --- |
| Claude Code | Crystal Claude |
| Codex | KODEX Moments |
| Pi | HOT π |
| oh-my-pi | OH MY π, the deluxe pie |
| Antigravity | ANTI-GRAVY, zero-g sauce |
| Hermes | HERMY'S winged delivery |
| Gemini | GEMINT, double-fresh gum |
| OpenCode | OPEN CODE, open 24 hours |
| Cursor | KURSOR, pointer trails |
| Copilot | CO-PILOT Airways |
| Grok | GROK ROCKS, popping candy |
| Amp | AMPED, heavy-duty cells |
| goose | LOOSE GOOSE |
| DeepSeek | DEEP SEEK, sonar caught |
| Kimi | KIMI, the moon shot |
| Kiro | KIRO BOO!, ghost cereal |
| Qoder | QODER OATS, old fashioned |
| Crush | KRUSH, orange soda |
| Ollama | OH LLAMA, home grown |
| a shell | SEA SHELL |
| anything else | No Name Brand, with the program's real name printed on it |

The real name is always in the card's tooltip and on the pane's top edge.

### Wallpapers and terminal colours

Four wallpapers (chip › Wallpaper): **Card Table** (the default: green baize
printed with the four suits), **Convention Carpet**, **Pool Room**, **Open
Sea**. They are 3840×2400, so they stay sharp on a 4K screen and on a tall
one. Four terminal colour sets (chip › Terminal Colours): **MS-DOS Prompt**
(the default; it brings the VGA text-mode font with it), **Night Pool**,
**Hotel Lounge**, **Open Sea**. View has three glass levels for how much
wallpaper shows through a terminal.

| | |
| --- | --- |
| ![Pool Room](screenshots/pool-room.png) | ![Open Sea](screenshots/open-sea.png) |
| ![The chip's menu, with the wallpapers](screenshots/menu.png) | ![A card's menu](screenshots/card-menu.png) |

## Install

Needs the Herdr desktop app on macOS. From a copy of this repository:

```sh
cp -R layouts mods themes ~/.config/herdr-app/
herdr-app check ~/.config/herdr-app/mods/vaporwave
herdr-app do layout.switch --name vaporwave
```

Your own layout stays as it was: ⇧⌘L (or chip › Layout) switches back, and
deleting the copied files removes Vapor Plaza.

Notices use Herdr's layout-chosen toast (the layout's `"toast"` key). A Herdr
build without it shows its own toasts instead; everything else is the same.

### Keys (optional)

`keys.json` holds a `layout:vaporwave` section, active only while this layout
shows. Merge it into `~/.config/herdr-app/keys.json`:

| Key | Does |
| --- | --- |
| ⌃Esc | opens the chip's menu |
| ⌘J | goes to the next agent that needs you (or the next one done) |
| F2 / ⇧F2 | rename the tab / the space, in this layout's dialog |
| ⌘W | closes the tab, asking first if an agent runs in it |

Every other shortcut is your own; menus print whatever your `keys.json` binds.

## What it reaches

Plaza Points is the only part that leaves Herdr. Every 5 minutes (and on Check
Now) a small shell script runs on each machine, the one with the most agents
first, and asks for your usage four ways: Claude's and Codex's own usage
endpoints, using the login each CLI already keeps there; `omp usage`, if
oh-my-pi is installed; and `agy usage`, if Antigravity's CLI is. The tokens
stay on that machine and are never printed or stored; only the percentages
come back. Claude's token is read from its own entry in Claude Code's login
file and no other, so the tokens that file keeps for MCP servers are never
sent anywhere. View › Plaza Points turns it off.

Nothing else reads files outside the mod's folder or reaches the network.

## Claude Code theme

`claude-code/vaporwave.json` is a Claude Code colour theme in the same
palette: sign yellow for Claude, mint for success, pink for what needs you.
See [claude-code/README.md](claude-code/README.md).

## Files

```
layouts/vaporwave.json      the layout: the hand on top, the table under it
layouts/vaporwave.svg       its picture in Herdr's layout chooser
mods/vaporwave/             the mod
  hand.js                   the hand: chip, decks, cards, sticker, points, clock
  reel.js                   moving pictures: a working card's picture, the chip's flip
  pane.js                   a played card's top edge
  table.js slot.js drag.js  cards laid side by side: the layout's table, a laid
                            card's top edge, the card in the air while you drag
  menu.js sheet.js notice.js   menus, dialogs, notices
  kit.js                    colours, card stock, buttons, suits, brands
  usage.js                  plan usage
  art/                      the scripts that drew the wallpapers, brands and icons
themes/vaporwave*.json      the four terminal colour sets
claude-code/                the Claude Code theme
keys.json                   optional keys
RECIPE.md                   the brief to build it from scratch
STYLE.md                    the style guide
```

## Credits

- Pixelated MS Sans Serif by lou (FontStruct), CC BY-SA 3.0.
- PxPlus IBM VGA 8x16 from VileR's Ultimate Oldschool PC Font Pack
  (int10h.org), CC BY-SA 4.0.
- The four wallpapers (3840×2400, drawn larger and scaled down so they stay
  sharp), the brand art and every icon are drawn by the scripts
  in `mods/vaporwave/art/`. The brands are made up; any likeness to a real
  product is a joke, not a claim.
- Inspired by Balatro (LocalThunk). It uses none of Balatro's art, and is not
  affiliated with Balatro, with Herdr, or with any agent program it draws a
  card for.

Licences for the fonts are beside them in `mods/vaporwave/fonts/`. The rest is
MIT (see `LICENSE`).
