# Vapor 95: the style guide

The look, written down so every part can be checked against it.

## The one rule

Three materials, each with one job:

| Material | Is used for | Never for |
| --- | --- | --- |
| **Sand** (raised, warm, beveled) | anything you can press or drag: buttons, tabs, frames, bars, menus | content |
| **Night glass** (sunken, dark, see-through) | anything you read or type into: terminals, lists, fields | controls |
| **Light** (the pink → violet → cyan gradient) | the one thing that has your keyboard: the focused pane's caption, the shown tab, the selected row | decoration |

If it's sand, you can click it. If it's glass, you read it. If it glows, it's
where you are. Nothing breaks this, so nothing needs a legend.

## Where it comes from

| Reference | What is taken | What is left |
| --- | --- | --- |
| Windows 95 | two-step bevels, the taskbar, Start, caption buttons, the pixel UI font | grey; modal clutter |
| "Windows 96" (the vaporwave version of it) | pastel plastic, the gradient caption, katakana as texture | glitch, unreadable type |
| Death's Dynamic Shroud | saturated pink and violet, the dreamlike dusk | noise and overload |
| "Desert sand feels warm at night" | the warm sand against a cool night: the whole palette | |
| Frutiger Aero | gloss on buttons, glass you can see through, bubbles in the sky | skeuomorphic detail, lens flares |

## Palette

Sand: `#fff8ee` highlight, `#f1e6d6` lit edge, `#e2d3bf` face, `#cfbda8`
pressed, `#9d8791` shade, `#3b2648` plum outline, `#24152f` ink.

Night: `#160e28` terminal, `#150c29` at 85% for lists, `#1d1233` fields,
`#f3e7da` moonlit text, `#b3a3c0` dimmed text.

Light: `#ff4fa0` → `#8b4fe8` → `#22cfd6`. Out of focus it becomes dusty mauve,
`#7d6c86` → `#a898ac`. A selected row uses the cool half, `#7a45e0` → `#1fc4cc`.

Status: needs you `#ff3f7f`, done `#3ee6a8`, working `#ffb347`, idle `#8d7fa3`.

## Agent status

| Status | Mark | Motion |
| --- | --- | --- |
| Needs you | a pink glass bead with a halo | the halo breathes (1.2 s) |
| Done | a mint glass bead | none |
| Working | a small sun | turns slowly (2.6 s a turn) |
| Idle | nothing (a dim bead only where a mark is needed) | none |

Each is a different shape as well as a different colour. The words are plain:
"Needs you", "Done", "Working", "Idle".

## Type

| Font | Size | Used for |
| --- | --- | --- |
| Pixelated MS Sans Serif | 11 px | chrome: buttons, captions, menus, headings |
| Tahoma | 12 px | names and anything long: list rows, dialog text |
| Menlo | 13 px | terminals |
| PxPlus IBM VGA 8x16 | 16 px | terminals in the MS-DOS Prompt profile |

Katakana captions (ヘルプ, フィニッシュ, ワーキング, ローカル, リモート) sit beside
the English headings as texture. They never replace a label, and Start › View
turns them off.

## Parts

- **Bevel.** Two steps, as in Windows 95. Raised: highlight then lit edge on the
  top and left, plum then shade on the bottom and right. Pressed swaps them and
  the face moves one pixel down and right.
- **Button.** Sand face, a soft sheen on its top half, pixel label. The default
  button in a dialog has a plum outline. A button that is "on" stays pressed
  with a dithered face.
- **Caption.** 20 px, the gradient (or mauve), a white bold title over its own
  shadow, small sand keys on the right.
- **Window frame.** A 3 px sand border with the window bevel. Around a list the
  frame is only a border, so the glass inside shows the wallpaper.
- **Menu.** A sand panel, 22 px rows (28 px in Start), the cool gradient under
  the pointer, checkmarks on the left, shortcuts on the right, etched lines
  between groups. Start has the banner down its left side.
- **Field.** Sunken night glass with a moonlit caret: you type into the dark.

## Motion and sound

Still by default. Only three things move: the halo of an agent that needs you,
the working sun, and the pink glow on a taskbar button whose agent needs you.
Nothing slides, bounces or fades in. No sound of its own.

## In and out

In: bevels, gradients, gloss, dither, a little katakana, a good wallpaper.

Out: glitch effects, scanlines over text, fake error dialogs, marquee text,
busts and dolphins, anything that makes a terminal harder to read, and anything
that moves without telling you something.
