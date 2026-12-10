// The kit of Vapor Plaza (Hotel & Casino): colours, card stock, buttons, status lights, gauges,
// menus and the small helpers every role shares.
//
// The one rule of the look, which everything here serves:
//   cream card stock  = something you can click (cards, buttons, menus)
//   the pool at night = something you read (terminals, fields)
//   sign yellow       = where you are (the card on the table, the menu row)
//   pink, and height  = an agent needs you

import { div, svg, image, PathBuilder, Background } from "gpui-kit";
import { h_flex } from "gpui-base";
import { settings, shared, setShared, run, layout, openOverlay, closeOverlay, exec, agents, spaces, panes, terminals, keys, machines, pickFolder } from "herdr";

export const A = "mods/vaporwave";
/** The system voice: cards, buttons, menus. */
export const PX = "Pixelated MS Sans Serif";
/** Your voice: anything long. */
export const UI = "Tahoma";
/** The signs: heavy, slanted, yellow. */
export const SIGN = "Arial Black";

export const C = {
  // card stock, clickable
  cream: "#f6eed9",
  creamHi: "#fffaf0",
  creamLo: "#e6d9bb",
  grout: "#b3a585",
  ink: "#1b1638",
  inkDim: "#5d5676",
  inkOff: "#a29bb0",
  // the pool at night, readable
  water: "#061a26",
  glass: "#061a26e6",
  field: "#0b2a38",
  moon: "#e6f3ee",
  moonDim: "#8fb3b0",
  moonOff: "#5f8582",
  // signs
  yellow: "#ffd21f",
  yellowHi: "#ffe574",
  cobalt: "#1f44d6",
  cobaltLo: "#16309c",
  tomato: "#e2382c",
  teal: "#2c8a86",
  red: "#d42c3c",
  // status
  need: "#ff3d7f",
  done: "#17b890",
  mint: "#4fe0b5",
  shadow: "#00000099",
};

export const ICON = {
  folder: `${A}/icons/folder.svg`,
  net: `${A}/icons/folder-net.svg`,
  dos: `${A}/icons/dos.svg`,
  pc: `${A}/icons/pc.svg`,
  chip: `${A}/img/sprites/chip-jimbo.png`,
  chipFlip: `${A}/img/sprites/chip-jimbo-flip.png`,
  banner: `${A}/img/banner.png`,
  burst: `${A}/icons/burst.svg`,
  bell: `${A}/img/sprites/prop-concierge-bell.png`,
  bellReel: `${A}/img/sprites/reel-prop-bell.png`,
  hotelKey: `${A}/img/sprites/prop-hotel-key.png`,
  vipTicket: `${A}/img/sprites/prop-vip-ticket.png`,
};

export const GLYPH = {
  x: `${A}/icons/x.svg`,
  max: `${A}/icons/max.svg`,
  restore: `${A}/icons/restore.svg`,
  min: `${A}/icons/min.svg`,
  right: `${A}/icons/split-right.svg`,
  down: `${A}/icons/split-down.svg`,
  plus: `${A}/icons/plus.svg`,
  check: `${A}/icons/check.svg`,
  tri: `${A}/icons/tri-right.svg`,
  triDown: `${A}/icons/tri-down.svg`,
  bang: `${A}/icons/bang.svg`,
  dot: `${A}/icons/dot.svg`,
  find: `${A}/icons/find.svg`,
  gear: `${A}/icons/gear.svg`,
  sun: `${A}/icons/sun.svg`,
  up: `${A}/icons/up.svg`,
};

/** Herdr's status words, as people read them. */
export const STATUS_WORD = { working: "Working", blocked: "Needs you", done: "Done", idle: "Idle" };

/** The hand's height (the layout's hand block): menus and notices open below it. */
export const HAND_H = 100;

// ---- zoom
//
// Herdr scales every length a script writes by settings().zoom, while what it
// measures (on_size_change, event bounds and positions, viewport_size) and
// openOverlay({ at }) stay in raw window px. Convert at those boundaries.

export function zoom() {
  const z = Number(settings()?.zoom);
  return Number.isFinite(z) && z > 0 ? z : 1;
}

/** A measured length, in design px. */
export function unzoom(n) {
  return n == null ? n : n / zoom();
}

/** A design length, in window px. */
export function scaled(n) {
  return n == null ? n : n * zoom();
}

/** The window's size in window px, or null before the first frame. */
export function viewport() {
  try {
    const v = window.viewport_size();
    return v?.width ? v : null;
  } catch {
    return null;
  }
}

// ---- fills
//
// Built paths and gradients are immutable native values and cost several calls
// into the host, so each is made once and kept (redraws share a time budget).

const KEPT = (globalThis.__vaporwaveKit ??= { grads: new Map(), paths: new Map(), rect: null });

function rect() {
  return (KEPT.rect ??= PathBuilder.fill().move_to("0%", "0%").line_to("100%", "0%").line_to("100%", "100%").line_to("0%", "100%").close().build());
}

function grad(angle, from, to) {
  const k = `${angle},${from},${to}`;
  let g = KEPT.grads.get(k);
  if (!g) {
    if (KEPT.grads.size > 500) KEPT.grads.clear();
    g = Background.linear_gradient(angle, from, to);
    KEPT.grads.set(k, g);
  }
  return g;
}

/** A layer filling its (relative) parent with a left-to-right gradient. */
export function hfill(from, to) {
  return window.paint_path(rect(), grad(90, from, to)).absolute().top(0).left(0).size_full();
}

/** A layer filling its (relative) parent with a top-to-bottom gradient. */
export function vfill(top, bottom) {
  return window.paint_path(rect(), grad(180, top, bottom)).absolute().top(0).left(0).size_full();
}

// ---- card stock
//
// Everything clickable is a piece of cream card with an ink outline and a hard
// shadow under it, the way a card sits on a table. Pressing one pushes it down
// onto its shadow.

/**
 * A piece of card. o: { id, press (sinks while held; needs id), bg, r (corner),
 * sh (shadow depth), shadow (its colour), outline, pad: n | [y, x], hover }.
 * The shadow is inside the box it returns: size the result, not the face.
 */
export function slab(content, o = {}) {
  const r = o.r ?? 7;
  const sh = o.sh ?? 3;
  const pad = Array.isArray(o.pad) ? o.pad : [o.pad ?? 0, o.pad ?? 0];
  let face = div()
    .relative()
    .flex()
    .flex_col()
    .flex_1()
    .min_w(0)
    .min_h(0)
    .rounded(r)
    .bg(o.bg ?? C.cream)
    .border(1)
    .border_color(o.outline ?? C.ink)
    .py(pad[0])
    .px(pad[1]);
  if (o.id && (o.press || o.hover)) {
    face = face.id(`${o.id}~f`);
    if (o.hover) face = face.hover((s) => s.bg(o.hover));
    if (o.press) face = face.active((s) => s.top(sh));
  }
  return div()
    .relative()
    .flex()
    .flex_col()
    .pb(sh)
    .child(div().absolute().top(sh).left(0).right(0).bottom(0).rounded(r).bg(o.shadow ?? C.shadow))
    .child(face.child(content));
}

/**
 * Old name, kept for the dialogs: a "window" is a big slab, a "field" is a
 * sunken well of pool water, "well" is a dip in the card.
 */
export function bevel(kind, content, o = {}) {
  const pad = Array.isArray(o.pad) ? o.pad : [o.pad ?? 0, o.pad ?? 0];
  if (kind === "window") return slab(content, { bg: o.bg ?? C.cream, r: 9, sh: 4, pad: 0 });
  const inner = div().relative().flex().flex_col().flex_1().min_w(0).min_h(0).py(pad[0]).px(pad[1]).child(content);
  if (kind === "field") return div().flex().flex_col().rounded(4).bg(o.bg ?? C.field).border(1).border_color(C.ink).child(inner);
  return div().flex().flex_col().rounded(4).bg(o.bg ?? C.creamLo).border(1).border_color(C.grout).child(inner);
}

/**
 * A push button: chunky, outlined, on its own shadow. content: a string (the
 * pixel font) or an element. o: { w, h, minW, maxW, grow, pad: [y, x], r,
 * toggled (stays down), primary (sign yellow), disabled, bg, fg, tooltip,
 * onDown(e, cx), onRight(e, cx) }. The box it returns is h + 2 tall.
 */
export function button(id, content, onClick, o = {}) {
  const h = o.h ?? 22;
  const sh = 2;
  const r = o.r ?? 5;
  const pad = o.pad ?? [0, 10];
  const bg = o.toggled ? C.creamLo : o.bg ?? (o.primary ? C.yellow : C.creamHi);
  const text =
    typeof content === "string"
      ? div()
          .whitespace_nowrap()
          .font_weight(700)
          .text_color(o.disabled ? C.inkOff : o.fg ?? C.ink)
          .child(content)
      : content;
  let face = h_flex()
    .relative()
    .flex_none()
    .w_full()
    .h(h)
    .rounded(r)
    .bg(bg)
    .border(1)
    .border_color(o.disabled ? C.grout : C.ink)
    .py(pad[0])
    .px(pad[1])
    .items_center()
    .justify_center()
    .gap(4)
    .child(text);
  if (o.toggled) face = face.top(sh);
  else if (!o.disabled)
    face = face
      .id(`${id}~f`)
      .hover((s) => s.bg(o.primary ? C.yellowHi : o.bg ? o.bg : "#ffffff"))
      .active((s) => s.top(sh));
  let b = div()
    .id(`${id}~btn`)
    .relative()
    .flex()
    .flex_col()
    .h(h + sh)
    .font_family(PX)
    .text_size(11)
    .line_height("13px")
    .child(div().absolute().top(sh).left(0).right(0).h(h).rounded(r).bg(o.disabled ? C.grout : C.ink))
    .child(face);
  // grow: share the row with its neighbours, between minW and maxW.
  b = o.grow ? b.flex_1().min_w(o.minW ?? 0).max_w(o.maxW ?? 400) : b.flex_none();
  if (o.w) b = b.w(o.w);
  if (o.minW && !o.grow) b = b.min_w(o.minW);
  if (o.tooltip) b = b.tooltip(o.tooltip);
  // A press here is the button's: it must not drag the window or reach what's behind.
  b = b.on_mouse_down("left", (e, cx) => {
    cx.stop_propagation();
    o.onDown?.(e, cx);
  });
  if (o.onRight)
    b = b.on_mouse_down("right", (e, cx) => {
      cx.stop_propagation();
      o.onRight(e, cx);
    });
  // The click is the button's alone: what it sits on (a card, a notice) doesn't also act.
  if (!o.disabled && onClick)
    b = b.on_click((e, cx) => {
      cx.stop_propagation();
      onClick(e, cx);
    });
  return b;
}

/** One of the small keys on a card's top edge (18 x 15, 17 with its shadow): a glyph. */
export function capButton(id, glyph, onClick, tooltip, o = {}) {
  return button(id, svg(glyph).w(o.gw ?? 8).h(o.gh ?? 7).text_color(o.color ?? C.ink), onClick, { w: o.w ?? 18, h: o.h ?? 15, r: 4, pad: [0, 0], tooltip, bg: o.bg });
}

/** A grout line: vertical (in rows) or horizontal (menus, dialogs). */
export function etch(vertical = false) {
  return vertical ? div().flex_none().w(1).h_full().bg(C.grout) : div().flex_none().w_full().h(1).bg(C.grout);
}

/**
 * The sign along the top of a dialog or a notice: yellow, with its title in
 * ink. o: { id, h, on (false: plain card), title, right: [elements], r }.
 */
export function caption(o) {
  const h = o.h ?? 24;
  return h_flex()
    .id(o.id)
    .relative()
    .flex_none()
    .w_full()
    .h(h)
    .pl(9)
    .pr(4)
    .gap(6)
    .items_center()
    .rounded_t(o.r ?? 8)
    .bg(o.on === false ? C.creamLo : C.yellow)
    .border_b(1)
    .border_color(C.ink)
    .font_family(PX)
    .text_size(11)
    .line_height("13px")
    .when(Boolean(o.icon), (el) => el.child(div().flex_none().child(o.icon)))
    .child(
      div()
        .flex_1()
        .min_w(0)
        .truncate()
        .font_weight(700)
        .text_color(C.ink)
        .child(o.title ?? ""),
    )
    .children((o.right ?? []).map((el) => div().flex_none().child(el)));
}

/** The fill of the menu row the keyboard is on: a strip of sign yellow. */
export function selected() {
  return div().absolute().top(0).left(0).right(0).bottom(0).rounded(4).bg(C.yellow).border(1).border_color(C.ink);
}

/** Lettering for signs: heavy and slanted, over its own hard shadow. o: { color, shadow, drop }. */
export function signText(text, size = 16, o = {}) {
  const d = o.drop ?? Math.max(1, Math.round(size / 9));
  const line = () =>
    div()
      .whitespace_nowrap()
      .font_family(SIGN)
      .italic()
      .font_weight(900)
      .text_size(size)
      .line_height(`${Math.round(size * 1.1)}px`);
  return div()
    .relative()
    .flex_none()
    .pr(d)
    .pb(d)
    .child(line().absolute().top(d).left(d).text_color(o.shadow ?? C.ink).child(text))
    .child(line().relative().text_color(o.color ?? C.yellow).child(text));
}

// ---- status lights
//
//   Needs you  a pink bead with a halo that breathes
//   Done       a green bead with a tick, still
//   Working    a small sun, turning slowly
//   Idle       nothing, or a dim dot where a mark is needed

/** A status light. o.on: "water" (on the dark) or "cream"; o.idle: draw idle too; o.still: no halo; o.calm: the sun does not turn. */
export function statusMark(status, o = {}) {
  const s = o.size ?? 12;
  if (status === "working") {
    const sun = svg(GLYPH.sun)
      .flex_none()
      .w(s + 1)
      .h(s + 1)
      .text_color(o.on === "water" ? C.yellow : C.ink);
    // calm: it does not turn. A turning picture is painted over whatever lies on top of it,
    // so a card that is lain over (hand.js) keeps its sun still.
    return o.calm ? sun : sun.spin(2600);
  }
  if (status !== "blocked" && status !== "done") {
    if (status === "idle" && o.idle) return div().flex_none().w(s).h(s).flex().items_center().justify_center().child(div().w(6).h(6).rounded(3).bg(C.inkOff));
    return div().flex_none().w(s).h(s);
  }
  const blocked = status === "blocked";
  const bead = div()
    .relative()
    .flex_none()
    .w(s)
    .h(s)
    .rounded(s / 2)
    .bg(blocked ? C.need : C.done)
    .border(1)
    .border_color(C.ink)
    .flex()
    .items_center()
    .justify_center()
    .child(blocked ? svg(GLYPH.bang).w(2).h(Math.max(6, s - 6)).text_color("#ffffff") : svg(GLYPH.check).w(Math.max(6, s - 5)).h(Math.max(5, s - 7)).text_color("#ffffff"));
  if (!blocked || o.still) return bead;
  // The halo breathes natively; no redraw is spent on it.
  return div()
    .relative()
    .flex_none()
    .w(s)
    .h(s)
    .child(
      div()
        .absolute()
        .top(-3)
        .left(-3)
        .w(s + 6)
        .h(s + 6)
        .rounded((s + 6) / 2)
        .bg("#ff3d7f8c")
        .loop("opacity", { from: 0, to: 1, period: 1200 }),
    )
    .child(bead);
}

// ---- context gauges

// terminals() hands over every terminal on every machine, so it's read at most
// every 3 s and shared by every part that draws a gauge.
const LEVELS = (globalThis.__vaporwaveLevels ??= { at: 0, map: new Map() });

/** How full each Claude Code session's context is: terminal address > percent.
 *  From the label a status line sets: vw.context, or Snow Leopard's sl.context. */
export function contextLevels() {
  const now = Date.now();
  if (now - LEVELS.at < 3000) return LEVELS.map;
  LEVELS.at = now;
  const out = new Map();
  for (const t of terminals() ?? []) {
    const v = Number(t?.labels?.["vw.context"] ?? t?.labels?.["sl.context"]);
    if (t?.address && Number.isFinite(v)) out.set(t.address, v);
  }
  LEVELS.map = out;
  return out;
}

/** A small level meter. Cobalt while there's room, amber from 70% used, pink from 85%.
 *  o.left: pct is what's left (the fill shrinks as it runs out). o.on: "water" | "cream". */
export function gauge(pct, w = 30, h = 7, o = {}) {
  const used = o.left ? 100 - pct : pct;
  const fill = Math.max(0, Math.min(w - 2, Math.round(((w - 2) * pct) / 100)));
  const color = used >= 85 ? C.need : used >= 70 ? "#f08a1c" : o.on === "water" ? C.mint : C.cobalt;
  return div()
    .relative()
    .flex_none()
    .w(w)
    .h(h)
    .bg(o.on === "water" ? "#00000070" : "#ffffff")
    .border(1)
    .border_color(o.on === "water" ? "#ffffff50" : C.ink)
    .when(fill > 0, (el) => el.child(div().absolute().top(0).left(0).w(fill).h(h - 2).bg(color)));
}

// ---- suits and brands
//
// A space is a suit, so a card says where it lives without a word. A program
// is a brand, printed on the card: made-up names, with the real one beside it.

const SUITS = [
  ["spade", C.ink],
  ["heart", C.red],
  ["diamond", C.red],
  ["club", C.ink],
  ["star", C.cobalt],
  ["moon", C.teal],
];

/** A space's suit: { name, icon, color }, by its place in Herdr's order. */
export function suitOf(space) {
  const [name, color] = SUITS[Math.max(0, (space?.index ?? 1) - 1) % SUITS.length];
  return { name, icon: `${A}/icons/suit-${name}.svg`, color };
}

export function suitIcon(suit, size = 10, color = null) {
  return svg(suit.icon)
    .flex_none()
    .w(size)
    .h(size)
    .text_color(color ?? suit.color);
}

const BRANDS = {
  claude: "claude", "claude-code": "claude", codex: "codex", pi: "pi", antigravity: "gravy", agy: "gravy", hermes: "hermy",
  omp: "omp", "oh-my-pi": "omp", gemini: "gemini", opencode: "opencode", cursor: "cursor", "cursor-agent": "cursor",
  copilot: "copilot", "github-copilot": "copilot", grok: "grok", "grok-build": "grok", amp: "amp", goose: "goose",
  "dsh-tui": "deepseek", deepseek: "deepseek", kimi: "kimi", "kimi-code": "kimi", kiro: "kiro", "kiro-cli": "kiro",
  qoder: "qoder", qodercli: "qoder", crush: "crush", ollama: "ollama",
};
// The colour along each picture's top edge: a card taller than its picture carries on in it.
const BRAND_TOP = {
  claude: "#c9f6f1", codex: "#ffc800", pi: "#fff5ea", shell: "#78c8ff", gravy: "#1a1048", hermy: "#f6eed9", generic: "#ffd21f",
  omp: "#fff5ea", gemini: "#c8f8da", opencode: "#1c1044", cursor: "#008080", copilot: "#543eb8", grok: "#100c1e", amp: "#c6f034",
  goose: "#ffdcb0", deepseek: "#164a9c", kimi: "#0e0e3c", kiro: "#9870f2", qoder: "#ac1e2c", crush: "#ffb42c", ollama: "#161a58",
};

/** A program's brand: { key, img, top, label }. label: text to print on the store-brand card, else null. */
/** Frames in each brand's reel (img/reel-<brand>.png). art/brands.py REEL holds the same numbers. */
const REELS = {
  claude: 24, codex: 17, pi: 16, gravy: 24, hermy: 20, generic: 16,
  omp: 16, gemini: 16, opencode: 16, cursor: 24, copilot: 24, grok: 16, amp: 18,
  goose: 20, deepseek: 24, kimi: 24, kiro: 20, qoder: 16, crush: 16, ollama: 20,
};
/** Fallback launch argv by brand key when knownAgents() has not reported a command yet. */
export const AGENT_ARGV = {
  claude: ["claude"], codex: ["codex"], pi: ["pi"], omp: ["omp"],
  gravy: ["agy"], hermy: ["hermes"], gemini: ["gemini"], opencode: ["opencode"],
  cursor: ["cursor-agent"], copilot: ["copilot"], grok: ["grok"], amp: ["amp"],
  goose: ["goose"], deepseek: ["deepseek"], kimi: ["kimi"], kiro: ["kiro"],
  qoder: ["qoder"], crush: ["crush"], ollama: ["ollama"],
};

/** The chip's flip (img/sprites/chip-jimbo-flip.png): Jimbo looks up, laughs, then the chip flips
 *  over revealing PLAZA 25 and lands with a rim glint. */
export const CHIP_FLIP = { n: 26, hop: 7, shadow: 4, every: 115 };

/** Animated Balatro Jokers for the hand rail (img/sprites/reel-joker-*.png, 63x84 design px @ 2x —
 *  exact Balatro 71:95 proportions, matching the 84px height of a working card in the hand). */
export const JOKER_SIZE = { w: 63, h: 84 };
export const JOKERS = [
  { key: "blueprint", name: "Blueprint", pop: "COPY →", popBg: C.cobalt, popFg: "#ffffff", blurb: "Drag beside a card to clone that agent on the right", img: `${A}/img/sprites/joker-blueprint.png`, reel: `${A}/img/sprites/reel-joker-blueprint.png`, n: 16 },
  { key: "brainstorm", name: "Brainstorm", pop: "← COPY", popBg: C.tomato, popFg: "#ffffff", blurb: "Drag beside a card to clone that agent on the left", img: `${A}/img/sprites/joker-brainstorm.png`, reel: `${A}/img/sprites/reel-joker-brainstorm.png`, n: 16 },
  { key: "gros-michel", name: "Gros Michel", pop: "+15 MULT", popBg: C.yellow, popFg: C.ink, blurb: "Click to cycle terminal colours (1 in 6 chance: Extinct!)", img: `${A}/img/sprites/joker-gros-michel.png`, reel: `${A}/img/sprites/reel-joker-gros-michel.png`, n: 16 },
  { key: "baron", name: "Baron", pop: "×1.5 MULT", popBg: C.red, popFg: "#ffffff", blurb: "Click to tour hotel wallpapers (×1.5 per working agent)", img: `${A}/img/sprites/joker-baron.png`, reel: `${A}/img/sprites/reel-joker-baron.png`, n: 16 },
  { key: "hanging-chad", name: "Hanging Chad", pop: "RETRIGGER!", popBg: C.teal, popFg: "#ffffff", blurb: "Click to retrigger Plaza Points & Jimbo's chip flip (×3)", img: `${A}/img/sprites/joker-hanging-chad.png`, reel: `${A}/img/sprites/reel-joker-hanging-chad.png`, n: 16 },
  { key: "jimbo", name: "Joker", pop: "+4 MULT", popBg: C.need, popFg: "#ffffff", blurb: "Click to cycle Balatro deck backs", img: `${A}/img/sprites/joker-jimbo.png`, reel: `${A}/img/sprites/reel-joker-jimbo.png`, n: 16 },
];

/** Actual Balatro deck backs for spaces in the hand (exact Balatro Wiki designs in Vapor Plaza palette). */
export const DECK_BACKS = [
  { key: "blue", name: "Blue Deck", img: `${A}/img/sprites/deck-blue.png` },
  { key: "red", name: "Red Deck", img: `${A}/img/sprites/deck-red.png` },
  { key: "checkered", name: "Checkered Deck", img: `${A}/img/sprites/deck-checkered.png` },
  { key: "green", name: "Green Deck", img: `${A}/img/sprites/deck-green.png` },
  { key: "nebula", name: "Nebula Deck", img: `${A}/img/sprites/deck-nebula.png` },
  { key: "plasma", name: "Plasma Deck", img: `${A}/img/sprites/deck-plasma.png` },
];

/** Picks a space's deck back artwork by preference ("auto" cycles by space index). */
export function deckBackOf(space) {
  const mode = pref("deckBack");
  if (mode && mode !== "auto") {
    const pick = DECK_BACKS.find((d) => d.key === mode);
    if (pick) return pick;
  }
  return DECK_BACKS[Math.max(0, (space?.index ?? 1) - 1) % DECK_BACKS.length];
}

export function brandOf(program, app = null) {
  let key = "generic";
  if (!program || program.shell || program.key === "shell") key = "shell";
  else key = BRANDS[program.key] ?? BRANDS[app ?? ""] ?? BRANDS[String(program.name ?? "").toLowerCase().split(" ")[0]] ?? "generic";
  return {
    key,
    img: `${A}/img/brand-${key}.png`,
    // Its moving picture, for while the agent works (reel.js).
    reel: REELS[key] ? { sheet: `${A}/img/reel-${key}.png`, n: REELS[key] } : null,
    top: BRAND_TOP[key],
    label: key === "generic" ? String(program?.name ?? "Agent").toUpperCase() : null,
  };
}

/** "2m", "1h 05m": how long ago `since` (epoch ms) was, as of `now`. "" when unknown. */
export function ago(since, now = Date.now()) {
  if (!since) return "";
  const m = Math.max(0, Math.floor((now - since) / 60000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${Math.floor(h / 24)}d`;
}

// ---- programs and names

/** A program's icon at size: shells are the prompt. */
export function programIcon(program, size = 16) {
  if (!program || program.shell || program.key === "shell" || !program.icon) return image(ICON.dos).flex_none().w(size).h(size);
  if (!program.tint) return image(program.icon).flex_none().w(size).h(size);
  const inner = Math.round(size * 0.72);
  return div()
    .flex_none()
    .w(size)
    .h(size)
    .bg(program.tile ?? C.ink)
    .flex()
    .items_center()
    .justify_center()
    .child(svg(program.icon).w(inner).h(inner).text_color(program.color ?? "#ffffff"));
}

/** The last part of a path, "~" at home. */
export function base(path, home) {
  if (!path) return "";
  if (home && path === home) return "~";
  const parts = String(path).split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? "/";
}

/** The program a space or tab shows best: its first agent's, else its first terminal's. */
export function leadProgram(spaceId, tabId = null) {
  const a = agents().find((x) => x.space === spaceId && (!tabId || x.tab === tabId));
  if (a) return a.program;
  const s = spaces().find((x) => x.id === spaceId);
  const tabs = tabId ? [tabId] : (s?.tabs ?? []).map((t) => t.id);
  const p = panes().find((x) => tabs.includes(x.tab) && x.terminal);
  return p?.program ?? null;
}

/** A tab's one name everywhere: its own, else its lead program's ("zsh", "Claude Code"), else "Tab N". */
export function tabLabel(spaceId, tab) {
  if (!tab) return "";
  if (tab.named) return tab.name;
  return leadProgram(spaceId, tab.id)?.name ?? `Tab ${tab.name}`;
}

/** The agent's tab name, as the tab bar prints it. */
export function agentName(a) {
  const s = spaces().find((x) => x.id === a.space);
  const t = s?.tabs.find((x) => x.id === a.tab);
  return (t && tabLabel(s.id, t)) || a.tab_name || a.program?.name || "Agent";
}

/** Agents in a status, the longest-waiting first. */
export function withStatus(status) {
  return agents()
    .filter((a) => a.status === status)
    .sort((a, b) => a.seq - b.seq);
}

/** The one after the focused agent, so repeated clicks walk the list. */
export function nextAfterFocus(list) {
  const i = list.findIndex((a) => a.focused);
  return list[i < 0 ? 0 : (i + 1) % list.length] ?? null;
}

// ---- shortcuts, as menus print them

const KEYNAME = {
  enter: "↩", return: "↩", escape: "Esc", backspace: "⌫", delete: "Del", tab: "Tab", space: "Space",
  left: "←", right: "→", up: "↑", down: "↓", pageup: "PgUp", pagedown: "PgDn", home: "Home", end: "End",
};

function pretty(chord) {
  const parts = chord.split("-");
  let k = parts.pop();
  if (k === "" && parts.length) k = "-";
  const mods = new Set(parts);
  const name = KEYNAME[k] ?? (k.length === 1 ? k.toUpperCase() : k.toUpperCase());
  return `${mods.has("ctrl") ? "⌃" : ""}${mods.has("alt") ? "⌥" : ""}${mods.has("shift") ? "⇧" : ""}${mods.has("cmd") ? "⌘" : ""}${name}`;
}

// keys() hands over every binding on each call, so the table is rebuilt at most every 3 s.
const CHORDS = (globalThis.__vaporwaveChords ??= { at: 0, map: null });

/** The shortcut bound to an action here (global, this layout's or the terminal's), e.g. "⇧⌘D", or "". */
export function shortcut(action) {
  const now = Date.now();
  if (!CHORDS.map || now - CHORDS.at > 3000) {
    const map = new Map();
    const ok = (s) => s === "global" || s === "layout:vaporwave" || s === "terminal";
    for (const k of keys() ?? []) {
      if (!ok(k.section) || String(k.keys).includes(" ")) continue;
      if (!map.has(k.action) || k.section === "layout:vaporwave") map.set(k.action, pretty(String(k.keys)));
    }
    CHORDS.map = map;
    CHORDS.at = now;
  }
  return CHORDS.map.get(action) ?? "";
}

// ---- preferences (the menu's View), shared "vw.prefs"
//   kana    small katakana lines on the signs
//   usage   what is left of each plan's limits (Claude, Codex, Antigravity, …), as Plaza Points
//   flash   a card glows pink while its agent needs you
//   badge   the Dock icon counts the agents that need you
//   motion  moving pictures: a working card's picture, and the chip's flip

export const PREF_DEFAULTS = { kana: true, usage: true, flash: true, badge: true, motion: true, jokers: true, deckBack: "auto" };

export function pref(name) {
  return { ...PREF_DEFAULTS, ...(shared("vw.prefs") ?? {}) }[name];
}

export function setPref(name, value) {
  setShared("vw.prefs", { ...(shared("vw.prefs") ?? {}), [name]: value });
}

// ---- the layout

/** Is a layout node shown? */
export function shown(id) {
  const find = (n) => (!n || typeof n !== "object" ? null : n.id === id ? n : (n.children ?? []).map(find).find(Boolean) ?? null);
  const n = find(layout());
  return n ? !n.hidden : false;
}

/** Sets look fields on this layout's root (terminal profile, glass), keeping the rest. */
export function setLook(fields) {
  const l = layout();
  if (!l || typeof l !== "object") return;
  run("layout.set", { layout: { ...l, ...fields } });
}

// ---- menus
//
// One menu role draws them all. items: [{ label, act, shortcut, detail,
// checked, disabled, header, sep, sub: [items], icon (a picture's path),
// program (drawn as its icon), status }].

export const MENU = { row: 24, startRow: 26, sep: 9, frame: 5, banner: 28, shadow: 4 };

/** A menu's size in design px. */
export function menuSize(items, start = false) {
  const row = start ? MENU.startRow : MENU.row;
  let h = MENU.frame * 2 + MENU.shadow;
  let longest = 0;
  let chord = 0;
  let sub = false;
  for (const it of items) {
    if (it.sep) {
      h += MENU.sep;
      continue;
    }
    h += row;
    longest = Math.max(longest, (it.label ?? "").length * 6.3 + (it.detail ? it.detail.length * 5.6 + 12 : 0));
    chord = Math.max(chord, (it.shortcut ?? "").length);
    sub = sub || Boolean(it.sub);
  }
  const w = (start ? MENU.banner + 4 : 0) + 34 + longest + (chord ? 22 + chord * 8 : 0) + (sub ? 16 : 0) + 18;
  return { w: Math.ceil(Math.min(460, Math.max(start ? 210 : 150, w))), h };
}

/** The spot for a menu of size (w, h design px) near `at`, kept inside the window. */
function fit(at, w, h) {
  const v = viewport();
  const z = zoom();
  let x = at.x;
  let y = at.y;
  if (v) {
    const floor = v.height - 2;
    if (x + w * z > v.width - 2) x = at.flipX != null ? at.flipX - w * z : v.width - w * z - 2;
    if (y + h * z > floor) y = floor - h * z;
  }
  return { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) };
}

/**
 * Opens a menu. at: { x, y } in window px, or { below: bounds } to hang under
 * what was clicked (a card, the chip), or { above: bounds }. o: { start, owner,
 * parents (a submenu's chain of overlay ids), first (opened from the keyboard:
 * its first item starts selected) }. Returns its overlay id.
 */
export function openMenu(items, at, o = {}) {
  const { w, h } = menuSize(items, o.start);
  const z = zoom();
  let spot = null;
  if (at?.above) spot = fit({ x: at.above.x, y: at.above.y - h * z - 1 }, w, h);
  else if (at?.below) spot = fit({ x: at.below.x, y: at.below.y + at.below.height + 2 * z }, w, h);
  else if (at) spot = fit(at, w, h);
  const id = openOverlay({
    mod: "vaporwave",
    kind: "popup",
    frame: "none",
    width: w,
    height: h,
    ...(spot ? { at: spot } : {}),
    // origin: where it opened (window px), so a row can be found without the pointer.
    props: { role: "menu", items, start: Boolean(o.start), owner: o.owner ?? null, parents: o.parents ?? [], origin: spot, first: Boolean(o.first) },
  });
  if (!(o.parents ?? []).length) setShared("vw.menu", { owner: o.owner ?? null, id });
  return id;
}

/** Closes whichever menu is open, with its submenus. */
export function closeMenus() {
  const m = shared("vw.menu");
  for (const s of [...(shared("vw.menus") ?? [])].reverse()) closeOverlay(s.id);
  if (m?.id) closeOverlay(m.id);
  if (m?.id || m?.owner) setShared("vw.menu", null);
}

// ---- dialogs

const SHEET = { about: [380, 334], rename: [380, 190], confirm: [400, 176], closetab: [400, 176], closespace: [400, 176] };

/** Opens a dialog (the sheet role): kind and its props. */
export function openSheet(kind, p = {}) {
  const [w, h] = SHEET[kind] ?? [400, 176];
  return openOverlay({
    mod: "vaporwave",
    kind: "dialog",
    frame: "none",
    // A key makes a second open replace the first instead of stacking.
    key: p.key ?? `vw-${kind}`,
    width: p.width ?? w,
    height: p.height ?? h,
    props: { role: "sheet", kind, ...p },
  });
}

/** Closes a tab the way a terminal app does: at once when only a shell runs in
 *  it, else after asking (an agent is in it, or it's the space's last tab). */
export function askCloseTab(tabId) {
  const s = spaces().find((x) => x.tabs.some((t) => t.id === tabId));
  if (!s) return;
  if (s.tabs.length > 1 && !agents().some((a) => a.tab === tabId)) run("tab.close", { id: tabId, confirmed: true });
  else openSheet("closetab", { tab: tabId });
}

/**
 * Does what a menu item or a button says: { run: [command, args], sheet:
 * [kind, props], toggle: node id, look: {...}, pref: [name, value], goto:
 * "blocked" | "done", keepBy: [thread, agent, place], newSpaceIn, fullscreen,
 * closeTab: id, open: path, usage, table: "clear" | ["lay" | "pick", tab id] }.
 */
/** table.js fills this in, so menus opened from anywhere can lay cards and pick them up. */
export const TABLE_ACTS = (globalThis.__vaporwaveTableActs ??= {});

export function perform(act) {
  if (!act) return;
  if (act.run) run(act.run[0], act.run[1] ?? {});
  if (act.sheet) openSheet(act.sheet[0], act.sheet[1] ?? {});
  if (act.toggle) run("layout.toggle", { id: act.toggle });
  if (act.look) setLook(act.look);
  if (act.pref) setPref(act.pref[0], act.pref[1]);
  if (act.closeTab) askCloseTab(act.closeTab);
  // Set by table.js (it imports this file): what a menu item does to the table.
  if (act.table) TABLE_ACTS.run?.(act.table);
  if (act.fullscreen) window.toggle_fullscreen();
  if (act.goto) {
    const a = nextAfterFocus(withStatus(act.goto));
    if (a) run("agent.focus", { terminal: a.address });
  }
  // [thread, its agent, "right" | "down"]: show the agent, then give the thread a pane beside it.
  if (act.keepBy) {
    run("pane.focus", { terminal: act.keepBy[1] });
    run("terminal.keep", { terminal: act.keepBy[0], place: act.keepBy[2] });
  }
  if (act.open) exec("open", [act.open]).catch(() => {});
  if (act.usage) setShared("vw.usage.ask", Date.now());
  if (act.newSpaceIn)
    pickFolder({ prompt: "New Space" })
      .then((folder) => folder && run("space.new", { folder, machine: "" }))
      .catch(() => {});
}

/** A space's menu (its deck in the hand): its tabs, then what to do with it. */
export function spaceItems(s) {
  return [
    ...s.tabs.map((t) => ({
      label: tabLabel(s.id, t),
      detail: STATUS_WORD[t.status] ?? "",
      status: t.status,
      program: leadProgram(s.id, t.id) ?? { shell: true },
      checked: s.active && t.active,
      act: { run: ["tab.select", { id: t.id }] },
    })),
    { sep: true },
    { label: "New Tab Here", act: { run: ["tab.new", { space: s.id }] } },
    { label: "Rename Space…", act: { sheet: ["rename", { what: "space", id: s.id }] } },
    ...(!s.machine && s.folder ? [{ label: "Show in Finder", act: { open: s.folder } }] : []),
    { sep: true },
    { label: "Close Space…", act: { sheet: ["closespace", { space: s.id }] } },
  ];
}

/** "This Mac", then each other machine Herdr can reach, as places for a new space. */
export function newSpaceItems() {
  return [
    { label: "On This Mac", icon: ICON.folder, act: { run: ["space.new", { machine: "" }] } },
    ...machines()
      .filter((m) => m.name && m.layout !== "unavailable")
      .map((m) => ({ label: `On ${m.name}`, icon: ICON.net, act: { run: ["space.new", { machine: m.name }] } })),
    { sep: true },
    { label: "In a Folder…", act: { newSpaceIn: true } },
  ];
}
