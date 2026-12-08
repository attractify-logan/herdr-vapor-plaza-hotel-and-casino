# Vapor Plaza: the style guide

The look, written down so every part can be checked against it.

## The one rule

Four signals, each with one job:

| Signal | Is used for | Never for |
| --- | --- | --- |
| **Cream card** (outlined, on a hard shadow) | anything you can press: cards, buttons, keys, menus | content |
| **Dark water** (flat, deep blue-green) | anything you read or type into: terminals, fields | controls |
| **Sign yellow** | where you are: the card on the table, the pane with the keyboard, the menu row | decoration |
| **Pink, and height** | an agent that needs you: its card glows and hangs lowest | anything else |

If it's cream, you can click it. If it's dark, you read it. If it's yellow,
you're there. If it hangs low and pink, go there. Nothing breaks this, so
nothing needs a legend.

## The idea

The window is a card table. Tabs are a hand of cards hanging from the top
edge; terminals are the cards you have played. A space is a suit. A program is
a brand printed on the card. There is one bar, and it is the hand.

It must not read as another layout with new paint: no list down the left, no
strip of tabs, no bar along the bottom.

## Where it comes from

| Reference | What is taken | What is left |
| --- | --- | --- |
| Collectible card games | cards with a picture, a name and a state; a hand along the top; chunky outlines and hard shadows; suits | scoring, rarity, any rule to learn |
| Supermarket album covers | sale stickers, heavy slanted yellow lettering, Korean and Japanese lines beside the English | clutter |
| Parody brands in vaporwave games | a made-up brand for each program | real logos |
| Liminal rooms: a flooded tile room, a convention hall, an open sea | the three wallpapers | people, clutter |
| Windows 95 | the pixel UI font, plain dialogs, small square keys | bevels, grey, a taskbar |

## Palette

Card: `#f6eed9` cream, `#fffaf0` lit, `#e6d9bb` dip, `#b3a585` grout,
`#1b1638` ink, `#5d5676` dim ink.

Water: `#061a26` terminal, `#0b2a38` field, `#e6f3ee` moonlit text, `#8fb3b0`
dimmed text.

Signs: `#ffd21f` yellow, `#1f44d6` cobalt, `#e2382c` tomato, `#2c8a86` teal,
`#d42c3c` suit red.

Status: needs you `#ff3d7f`, done `#17b890`, mint `#4fe0b5`.

## Agent status

| Status | On the card | Mark | Motion |
| --- | --- | --- | --- |
| Needs you | hangs lowest (84 px), pink glow, "Needs you · 2m" in pink | a pink bead with ! | the glow breathes (1.2 s); the card drops on a spring |
| Done | hangs a little low (68 px), "Done · 1m ago" in green | a green bead with a tick | none |
| Working | rests (58 px), "Working · 4m" | a small sun | turns slowly (2.6 s a turn) |
| Idle | rests, its picture pale, the program's name | nothing | none |

Each differs in height, shape and words as well as colour.

## Type

| Font | Size | Used for |
| --- | --- | --- |
| Pixelated MS Sans Serif | 11 px | cards, buttons, menus, the pane's top edge |
| Tahoma | 12 px | anything long: dialog text, notices |
| Arial Black, slanted | 16–22 px | signs: the sticker's number, a dialog's big name |
| Menlo | 13 px | terminals |
| PxPlus IBM VGA 8x16 | 16 px | terminals in MS-DOS Prompt |

Japanese lines (営業中, お知らせ, 年中無休) sit beside the English as texture.
They never replace a label, and View turns them off.

## Parts

- **Slab.** A rounded cream face, a 1 px ink outline, and a hard shadow 2–4 px
  below it. Pressing pushes the face down onto its shadow. No bevels, no
  gradients, no gloss.
- **Card.** A slab with a square top, hanging from the window's top edge.
  From the top: the brand picture (its wordmark is the bottom strip, so a
  resting card shows the name and a low-hanging one shows the whole picture),
  the tab's number and suit and name, then one line of status.
- **Deck.** A cobalt card back with an inset line, the suit, a tab count and
  the space's name. A second back peeks out below when cards are put away.
- **Played card.** A pane: a 5 px cream border with rounded corners, a 26 px
  top edge. Yellow when it has the keyboard in a split.
- **Menu.** A cream slab, 24 px rows, a yellow strip under the pointer, ticks
  on the left, shortcuts on the right, grout lines between groups. The chip's
  menu has the banner down its left side.
- **Dialog.** A slab with a yellow sign band for its title. The answer that
  does the thing is the yellow button.
- **Field.** Dark water with a pale caret: you type into the dark.
- **Sticker.** A tomato starburst with a slanted yellow number.

## Motion and sound

Still by default. Four things move: a card dropping or rising on a spring when
its state changes, the pink glow of a card that needs you, the working sun,
and the halo of a pink bead. Nothing slides in, bounces for fun or fades. No
sound of its own.

## In and out

In: card stock, hard shadows, suits, made-up brands, a sale sticker, a little
Japanese, three quiet wallpapers.

Out: glitch effects, scanlines over text, fake error dialogs, marquee text,
busts and dolphins, real logos, anything that makes a terminal harder to read,
and anything that moves without telling you something.
