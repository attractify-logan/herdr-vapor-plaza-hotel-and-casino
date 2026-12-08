// Vapor 95's kit: colours, bevels, buttons, status lights, gauges, menus and
// the small helpers every role shares.
//
// The one rule of the look, which everything here serves:
//   raised  = warm sand plastic, with Windows 95's two-step bevel
//   sunken  = night glass (lists, terminals), a little see-through
//   light   = the pink > violet > cyan gradient, for what has the keyboard

import { div, svg, image, PathBuilder, Background } from "gpui-kit";
import { h_flex } from "gpui-base";
import { settings, shared, setShared, run, layout, openOverlay, closeOverlay, exec, agents, spaces, panes, terminals, keys, machines, pickFolder } from "herdr";

export const A = "mods/vaporwave";
/** The system voice: captions, buttons, menus, tabs, the taskbar. */
export const PX = "Pixelated MS Sans Serif";
/** Your voice: names you gave things, and anything long. */
export const UI = "Tahoma";

export const C = {
  // sand, raised
  sandHi: "#fff8ee",
  sandLite: "#f1e6d6",
  sand: "#e2d3bf",
  sandDeep: "#cfbda8",
  sandSh: "#9d8791",
  plum: "#3b2648",
  ink: "#24152f",
  inkDim: "#6c5a70",
  inkOff: "#a3929c",
  field: "#1d1233",
  // night, sunken
  night: "#160e28",
  glass: "#150c29d9",
  night2: "#2a1a4a",
  moon: "#f3e7da",
  moonDim: "#b3a3c0",
  moonOff: "#8a7b9c",
  // light
  pink: "#ff4fa0",
  violet: "#8b4fe8",
  cyan: "#22cfd6",
  selA: "#7a45e0",
  selB: "#1fc4cc",
  offA: "#7d6c86",
  offB: "#a898ac",
  teal95: "#008080",
  sun: "#ffd76a",
  rose: "#ff7ab8",
  // status
  need: "#ff3f7f",
  done: "#3ee6a8",
  work: "#ffb347",
  idle: "#8d7fa3",
};

export const ICON = {
  folder: `${A}/icons/folder.svg`,
  net: `${A}/icons/folder-net.svg`,
  dos: `${A}/icons/dos.svg`,
  pc: `${A}/icons/pc.svg`,
  logo: `${A}/icons/logo.svg`,
  banner: `${A}/img/banner@2x.png`,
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
};

/** Herdr's status words, as people read them. */
export const STATUS_WORD = { working: "Working", blocked: "Needs you", done: "Done", idle: "Idle" };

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

/** The brand gradient across a (relative) parent: pink, violet, cyan. off: the dusty mauve of what isn't focused. */
export function brand(on = true) {
  if (!on) return hfill(C.offA, C.offB);
  return h_flex()
    .absolute()
    .top(0)
    .left(0)
    .size_full()
    .child(div().relative().flex_1().h_full().child(hfill(C.pink, C.violet)))
    .child(div().relative().flex_1().h_full().child(hfill(C.violet, C.cyan)));
}

/** The selection fill, the gradient's cool half, so pink stays for attention. */
export function selected() {
  return hfill(C.selA, C.selB);
}

/** A soft sheen on the top part of a (relative) parent of height h. */
export function gloss(h, strength = "66") {
  return div()
    .absolute()
    .top(0)
    .left(0)
    .w_full()
    .h(Math.round(h * 0.55))
    .child(vfill(`#ffffff${strength}`, "#ffffff00"));
}

/** Windows' 1 px dither over a (relative) parent: the look of a button that stays in. */
export function dither(color = C.sandHi) {
  const k = `d${color},${zoom()}`;
  let g = KEPT.grads.get(k);
  if (!g) {
    g = Background.checkerboard(color, Math.max(1, zoom()));
    KEPT.grads.set(k, g);
  }
  return window.paint_path(rect(), g).absolute().top(0).left(0).size_full();
}

function oval(w, h, x = 0, y = 0) {
  const k = `o${w},${h},${x},${y}`;
  let p = KEPT.paths.get(k);
  if (!p) {
    if (KEPT.paths.size > 800) KEPT.paths.clear();
    const rx = w / 2;
    const ry = h / 2;
    p = PathBuilder.fill()
      .move_to(x, y + ry)
      .arc_to(rx, ry, 0, false, true, x + w, y + ry)
      .arc_to(rx, ry, 0, false, true, x, y + ry)
      .close()
      .build();
    KEPT.paths.set(k, p);
  }
  return p;
}

function paint(path, bg, w, h) {
  return window.paint_path(path, bg).absolute().top(0).left(0).w(w).h(h);
}

// ---- bevels

// Layers from the outside in: [right and bottom, top and left].
const BEVEL = {
  raised: [[C.plum, C.sandHi], [C.sandSh, C.sandLite]],
  pressed: [[C.sandHi, C.plum], [C.sandLite, C.sandSh]],
  window: [[C.plum, C.sandLite], [C.sandSh, C.sandHi]],
  field: [[C.sandHi, C.sandSh], [C.sandLite, C.plum]],
  well: [[C.sandHi, C.sandSh]],
  thin: [[C.sandSh, C.sandHi]],
};

/**
 * Wraps content in a bevel. o: { id, press (the kind shown while held; needs
 * id), bg, pad: n | [y, x], center }. Chain size and flex on the result. With
 * no bg the middle stays clear, so the wallpaper shows through a frame.
 */
export function bevel(kind, content, o = {}) {
  const layers = BEVEL[kind] ?? [];
  const held = o.press ? BEVEL[o.press] : null;
  const pad = Array.isArray(o.pad) ? o.pad : [o.pad ?? 0, o.pad ?? 0];
  let inner = div().relative().flex().flex_col().flex_1().min_w(0).min_h(0).pt(pad[0]).pb(pad[0]).pl(pad[1]).pr(pad[1]);
  if (o.bg) inner = inner.bg(o.bg);
  if (o.center) inner = inner.items_center().justify_center();
  // Held: the face moves a pixel down and right, as a real key does.
  if (o.id && held)
    inner = inner.id(`${o.id}~c`).active((s) =>
      s
        .pt(pad[0] + 1)
        .pb(Math.max(0, pad[0] - 1))
        .pl(pad[1] + 1)
        .pr(Math.max(0, pad[1] - 1)),
    );
  let el = inner.child(content);
  const press = Boolean(o.id && held);
  for (let i = layers.length - 1; i >= 0; i--) {
    const [rb, tl] = layers[i];
    const [hrb, htl] = press ? held[i] ?? held[held.length - 1] : [rb, tl];
    let a = (press ? div().id(`${o.id}~t${i}`) : div()).flex().flex_col().flex_1().min_w(0).min_h(0).border_t(1).border_l(1).border_color(tl);
    let b = (press ? div().id(`${o.id}~b${i}`) : div()).flex().flex_col().min_w(0).min_h(0).border_r(1).border_b(1).border_color(rb);
    if (press) {
      a = a.active((s) => s.border_color(htl));
      b = b.active((s) => s.border_color(hrb));
    }
    b = b.child(a.child(el));
    if (i > 0) b = b.flex_1();
    el = b;
  }
  return el;
}

/**
 * A push button. content: a string (the pixel font) or an element. o: { w, h,
 * minW, maxW, grow, pad: [y, x], toggled (stays in), primary (the plum
 * outline), disabled, bold, gloss (false: none), under (a layer beneath the
 * label), tooltip, onDown(e, cx), onRight(e, cx) }.
 */
export function button(id, content, onClick, o = {}) {
  const kind = o.toggled ? "pressed" : "raised";
  const h = o.h ?? 23;
  const text =
    typeof content === "string"
      ? div()
          .relative()
          .whitespace_nowrap()
          .text_color(o.disabled ? C.inkOff : C.ink)
          .when(Boolean(o.bold), (el) => el.font_weight(700))
          .child(content)
      : content;
  // The padding is the face's, so the sheen and the dither run edge to edge.
  const pad = o.pad ?? [0, 8];
  const face = h_flex().relative().flex_1().min_w(0).py(pad[0]).px(pad[1]).items_center().justify_center().gap(4).child(text);
  const body = div()
    .relative()
    .flex()
    .flex_1()
    .min_w(0)
    .when(o.toggled === true, (el) => el.child(dither()))
    .when(!o.toggled && o.gloss !== false, (el) => el.child(gloss(h - 4)))
    .when(Boolean(o.under), (el) => el.child(o.under))
    .child(face);
  let b = bevel(kind, body, {
    id: o.disabled ? undefined : id,
    press: o.disabled || o.toggled ? undefined : "pressed",
    bg: o.toggled ? C.sandDeep : o.bg ?? C.sand,
  });
  if (o.primary) b = div().flex().flex_col().border_1().border_color(C.plum).child(b.flex_1());
  b = b.id(`${id}~btn`).h(h).font_family(PX).text_size(11);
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
  // The click is the button's alone: what it sits on (a row, a notice) doesn't also act.
  if (!o.disabled && onClick)
    b = b.on_click((e, cx) => {
      cx.stop_propagation();
      onClick(e, cx);
    });
  return b;
}

/** One of the small caption buttons (16 x 14): a glyph on a sand key. */
export function capButton(id, glyph, onClick, tooltip, o = {}) {
  return button(id, svg(glyph).w(o.gw ?? 8).h(o.gh ?? 7).text_color(o.color ?? C.ink), onClick, { w: o.w ?? 16, h: o.h ?? 14, pad: [0, 0], gloss: false, tooltip });
}

/** An etched line: vertical (in bars) or horizontal (menus, dialogs). */
export function etch(vertical = false) {
  return vertical
    ? h_flex().flex_none().child(div().w(1).h_full().bg(C.sandSh)).child(div().w(1).h_full().bg(C.sandHi))
    : div().flex().flex_col().flex_none().w_full().child(div().h(1).w_full().bg(C.sandSh)).child(div().h(1).w_full().bg(C.sandHi));
}

/**
 * A caption bar: the gradient when it has the keyboard, dusty mauve when not.
 * o: { id, h, on, icon (element), title, right: [elements] }.
 */
export function caption(o) {
  const h = o.h ?? 20;
  return h_flex()
    .id(o.id)
    .relative()
    .flex_none()
    .w_full()
    .h(h)
    .pl(4)
    .pr(2)
    .gap(5)
    .items_center()
    .font_family(PX)
    .text_size(11)
    .child(brand(o.on !== false))
    .child(gloss(h, "50"))
    .when(Boolean(o.icon), (el) => el.child(div().relative().flex_none().child(o.icon)))
    .child(
      div()
        .relative()
        .flex_1()
        .min_w(0)
        .h(13)
        // The title over its own shadow, so it reads on pink and on cyan.
        .child(div().absolute().top(1).left(1).w_full().truncate().font_weight(700).line_height("13px").text_color("#24152f8c").child(o.title ?? ""))
        .child(div().absolute().top(0).left(0).w_full().truncate().font_weight(700).line_height("13px").text_color("#ffffff").child(o.title ?? "")),
    )
    .children((o.right ?? []).map((el) => div().relative().flex_none().child(el)));
}

// ---- status lights
//
//   Needs you  a pink glass bead with a halo that breathes
//   Done       a mint bead, still
//   Working    a small sun, turning slowly
//   Idle       a dim bead, only where a mark is needed

const BEAD = {
  blocked: ["#8e0f3c", "#ffb0cb", "#ff3f7f", "#c4124f"],
  done: ["#0a6b48", "#d2ffee", "#3ee6a8", "#0d9a68"],
  idle: ["#4b3f5e", "#d6cce2", "#8d7fa3", "#5d5072"],
};

/** A status light. o.on: "night" (lists) or "sand" (bars); o.idle: draw idle too. */
export function statusMark(status, o = {}) {
  const s = o.size ?? 12;
  if (status === "working")
    return svg(GLYPH.sun)
      .flex_none()
      .w(s + 1)
      .h(s + 1)
      .text_color(o.on === "sand" ? "#c96a12" : C.sun)
      .spin(2600);
  const b = BEAD[status];
  if (!b || (status === "idle" && !o.idle)) return div().flex_none().w(s).h(s);
  const bead = div()
    .relative()
    .flex_none()
    .w(s)
    .h(s)
    .child(paint(oval(s, s), b[0], s, s))
    .child(paint(oval(s - 2, s - 2, 1, 1), grad(180, b[2], b[3]), s, s))
    .child(paint(oval((s - 2) * 0.62, (s - 2) * 0.44, 1 + (s - 2) * 0.19, 1.4), grad(180, "#fffffff0", "#ffffff20"), s, s));
  if (status !== "blocked") return bead;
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
        .child(paint(oval(s + 6, s + 6), "#ff3f7f8c", s + 6, s + 6))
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

/** A small level meter. Cool while there's room, amber from 70% used, pink from 85%.
 *  o.left: pct is what's left (the fill shrinks as it runs out). o.on: "night" | "sand". */
export function gauge(pct, w = 30, h = 7, o = {}) {
  const used = o.left ? 100 - pct : pct;
  const fill = Math.max(0, Math.min(w - 2, Math.round(((w - 2) * pct) / 100)));
  const [a, b] = used >= 85 ? ["#ffb347", "#ff3f7f"] : used >= 70 ? ["#ffe08a", "#ffae4a"] : [C.cyan, C.violet];
  return div()
    .relative()
    .flex_none()
    .w(w)
    .h(h)
    .bg(o.on === "sand" ? "#3b264830" : "#00000070")
    .border_1()
    .border_color(o.on === "sand" ? C.sandSh : "#ffffff38")
    .when(fill > 0, (el) => el.child(div().absolute().top(0).left(0).w(fill).h(h - 2).child(hfill(a, b))));
}

// ---- programs and names

/** A program's icon at size: shells are the MS-DOS prompt. */
export function programIcon(program, size = 16) {
  if (!program || program.shell || program.key === "shell" || !program.icon) return image(ICON.dos).flex_none().w(size).h(size);
  if (!program.tint) return image(program.icon).flex_none().w(size).h(size);
  const inner = Math.round(size * 0.72);
  return div()
    .flex_none()
    .w(size)
    .h(size)
    .bg(program.tile ?? C.plum)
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

// ---- preferences (Start > View), shared "vw.prefs"
//   kana    small katakana captions beside the sidebar's headings
//   usage   Claude's and Codex's plan usage in the tray
//   flash   a space's taskbar button glows pink while an agent there needs you

export const PREF_DEFAULTS = { kana: true, usage: true, flash: true };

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

export const MENU = { row: 22, startRow: 28, sep: 9, frame: 3, banner: 24 };

/** A menu's size in design px. */
export function menuSize(items, start = false) {
  const row = start ? MENU.startRow : MENU.row;
  let h = MENU.frame * 2;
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
  const w = (start ? MENU.banner : 0) + 30 + longest + (chord ? 22 + chord * 8 : 0) + (sub ? 16 : 0) + 18;
  return { w: Math.ceil(Math.min(460, Math.max(start ? 210 : 150, w))), h };
}

/** The taskbar's height (the layout's taskbar block): menus and notices stay above it. */
export const TASKBAR_H = 38;

/** The spot for a menu of size (w, h design px) near `at`, kept inside the window and off the taskbar. */
function fit(at, w, h) {
  const v = viewport();
  const z = zoom();
  let x = at.x;
  let y = at.y;
  if (v) {
    const floor = v.height - (TASKBAR_H - 2) * z;
    if (x + w * z > v.width - 2) x = at.flipX != null ? at.flipX - w * z : v.width - w * z - 2;
    if (y + h * z > floor) y = floor - h * z;
  }
  return { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) };
}

/**
 * Opens a menu. at: { x, y } in window px, or { above: bounds } to sit on top
 * of what was clicked (the taskbar), or { below: bounds }. o: { start, owner,
 * parents (a submenu's chain of overlay ids), first (opened from the keyboard:
 * its first item starts selected) }. Returns its overlay id.
 */
export function openMenu(items, at, o = {}) {
  const { w, h } = menuSize(items, o.start);
  const z = zoom();
  let spot = null;
  if (at?.above) spot = fit({ x: at.above.x, y: at.above.y - h * z - 1 }, w, h);
  else if (at?.below) spot = fit({ x: at.below.x, y: at.below.y + at.below.height + 1 }, w, h);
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

const SHEET = { about: [360, 300], rename: [380, 176], confirm: [400, 164], closetab: [400, 164], closespace: [400, 164] };

/** Opens a dialog (the sheet role): kind and its props. */
export function openSheet(kind, p = {}) {
  const [w, h] = SHEET[kind] ?? [400, 164];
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
 * closeTab: id, open: path, usage }.
 */
export function perform(act) {
  if (!act) return;
  if (act.run) run(act.run[0], act.run[1] ?? {});
  if (act.sheet) openSheet(act.sheet[0], act.sheet[1] ?? {});
  if (act.toggle) run("layout.toggle", { id: act.toggle });
  if (act.look) setLook(act.look);
  if (act.pref) setPref(act.pref[0], act.pref[1]);
  if (act.closeTab) askCloseTab(act.closeTab);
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

/** A space's menu (the sidebar's and the taskbar's right-click): its tabs, then what to do with it. */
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
