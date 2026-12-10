// The hand: every tab on every machine as one card, hanging from the top edge
// of the window. It is the only bar this layout has.
//
//   chip      the one menu: new things, agents, wallpaper, colours, view
//   decks     a deck per space, in Herdr's order; its suit marks its cards
//   cards     a card per tab: its number and suit, its name, what its agent
//             is doing and for how long, and its program's brand
//             - hangs LOWEST, glowing pink, when its agent needs you
//             - hangs low, its whole picture showing and moving, while its
//               agent works (reel.js)
//             - hangs a little low, with a green tick, when it has finished
//             - is yellow when it is the one showing
//             - has a yellow foot when it is laid on the table beside others
//             click to show it; right-click for its menu; drag it down onto
//             the table to lay it beside, above or below what is showing
//             (table.js, by where you let go); the key
//             that shows under the pointer (or a middle click) closes it
//   +         deals a new tab into the shown space
//   right     a sale sticker counting who needs you (click: go to the next
//             one), what is left of each plan's limits as Plaza Points, the
//             clock, and the window's own keys
//
// When the hand is too full to fan every space out, the other spaces fold
// into their decks; a card that needs you, or has finished, is always dealt.
// It also takes the layout's key commands ("vaporwave.<command>" in keys.json).

import { div, svg, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { spaces, agents, terminals, panes, machines, focused, run, shared, setShared, openOverlay, nextCommand, knownAgents, layouts, layout, settings, setBadge, window as appWindow } from "herdr";
import {
  A, C, PX, ICON, GLYPH, STATUS_WORD, HAND_H, zoom, unzoom, scaled, viewport, capButton, statusMark, gauge, signText, suitOf, suitIcon, brandOf, ago, contextLevels,
  programIcon, tabLabel, leadProgram, agentName, withStatus, openMenu, closeMenus, shortcut, pref, setPref, spaceItems, newSpaceItems, perform, openSheet, askCloseTab,
  CHIP_FLIP, JOKERS, JOKER_SIZE, DECK_BACKS, deckBackOf, AGENT_ARGV,
} from "./kit.js";
import { refreshUsage, usageIcons, usageItems, usageList, usageSentence, usedOf, leftOf, topPct, KINDS } from "./usage.js";
import Reel, { FRAME_MS, tick, nowFrame } from "./reel.js";
import { table, tableFromLayout, tableSig, setTable, showTable, layTab, pickUp, clearTable, tabTerminals, tabOfTerminal, selectTab, TABLE_MAX } from "./table.js";

// How far a card hangs down, by what its agent is doing. A working card comes down
// just far enough to show its whole picture (48 px, over the 36 the name, the
// status line and the edges take); one that needs you always hangs lowest.
const DROP = { blocked: 92, working: 84, done: 68, rest: 58 };
// A card laid on the table hangs this much lower, on a yellow foot.
const FOOT = 5;
// How far a press on a card moves before it is a drag (design px).
const DRAG_START = 6;
// A card is always w wide, so its picture is drawn pixel for pixel. When the hand
// runs out of room the cards close up like a held hand, each lying over the one
// before it, rather than shrink. Each still shows strip of its left edge; under
// that the other spaces fold into their decks, and floor is the least one shows.
// open: the least shown of the card that is showing, or of one that needs you.
const CARD = { w: 134, gap: 6, strip: 46, floor: 26, open: 84 };
// The points card: the widths of a service's name, of one gauge and of the gap between
// them; the same for the tight card (icons, no names), which it becomes when the hand would
// otherwise have to fold a space away; how many services it lists.
const POINTS = { name: 74, cell: 36, gap: 5, tight: { name: 28, cell: 32, gap: 3 }, rows: 5 };
/** A head start for a card's reel, from its tab's id, so two cards of one brand don't move as one. */
const headStart = (id) => [...String(id)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7) % 60;
const DECK_W = 74;
const DECK_MIN = DECK_W;
/** Every space's deck is the exact same playing-card width, regardless of name length. */
const deckW = () => DECK_W;
const PLUS_W = 34;
const ART = { w: 124, h: 48 };
const RANK = { blocked: 0, done: 1, working: 2, idle: 3 };

/** The terminal colours: a theme file each (themes/<name>.json). */
export const PROFILES = [
  // The default. It brings its own type: the VGA text-mode font, at the size it was drawn for.
  ["vaporwave-dos", "MS-DOS Prompt", { font: "PxPlus IBM VGA 8x16", font_size: 16 }],
  ["vaporwave", "Night Pool"],
  ["vaporwave-lounge", "Hotel Lounge"],
  ["vaporwave-sea", "Open Sea"],
];

/** The wallpapers: a picture each (img/wall/<name>.jpg, 3840 x 2400). */
export const WALLPAPERS = [
  ["felt", "Card Table"],
  ["carpet", "Convention Carpet"],
  ["pool", "Pool Room"],
  ["sky", "Open Sea"],
];

/** The font the other colour sets use, unless you had one of your own. */
const PLAIN = { font: "Menlo", font_size: 13 };

/**
 * What picking a colour set changes. One with a font of its own remembers the
 * font you had (pref "font"); the next one without puts it back.
 */
function profileAct(name, own) {
  const l = layout() ?? {};
  const kept = pref("font");
  const special = PROFILES.some(([, , o]) => o && o.font === l.font);
  if (own) {
    const keep = !kept && !special && l.font ? { pref: ["font", { font: l.font, font_size: l.font_size ?? PLAIN.font_size }] } : {};
    return { look: { theme: name, ...own }, ...keep };
  }
  if (kept) return { look: { theme: name, font: kept.font, font_size: kept.font_size }, pref: ["font", null] };
  if (special) return { look: { theme: name, ...PLAIN } };
  return { look: { theme: name } };
}

// How much of the wallpaper shows through a terminal: the layout's terminal_opacity.
const GLASS = [
  ["Solid", 1],
  ["Smoked Glass", 0.9],
  ["Clear Glass", 0.72],
];

const LAYOUT_NAMES = { main: "Herdr", terminals: "Terminals", win98: "Herdr 98", snowleopard: "Snow Leopard", vaporwave: "Vapor Plaza" };
const layoutName = (n) => LAYOUT_NAMES[n] ?? n.charAt(0).toUpperCase() + n.slice(1);

// The agents each machine can start, asked once per machine and kept.
const KNOWN = (globalThis.__vaporwaveKnown ??= {});

function askKnown(machine) {
  const k = machine ?? "";
  if (KNOWN[k]) return;
  KNOWN[k] = { list: [] };
  knownAgents(machine ? { on: machine } : {})
    .then((list) => {
      KNOWN[k] = { list: (list ?? []).filter((a) => a.installed && a.run) };
    })
    .catch(() => {
      delete KNOWN[k];
    });
}

/** Resolves the launch argv for an agent card on `machine`, preferring Herdr's knownAgents() entry. */
function resolveAgentArgv(machine, program, app, brandKey) {
  if (!brandKey || brandKey === "shell") return null;
  const list = KNOWN[machine ?? ""]?.list ?? [];
  const pKey = String(program?.key ?? "").toLowerCase();
  const pName = String(program?.name ?? "").toLowerCase();
  const aKey = String(app ?? "").toLowerCase();
  const hit =
    list.find((a) => a.key && (a.key.toLowerCase() === pKey || a.key.toLowerCase() === aKey)) ??
    list.find((a) => pName && String(a.name ?? "").toLowerCase() === pName) ??
    list.find((a) => brandOf(a).key === brandKey);
  if (hit?.run?.length) return hit.run;
  return AGENT_ARGV[brandKey] ?? null;
}

function clock(d) {
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  h = h % 12 || 12;
  return `${h}:${m}`;
}

/** Every agent, the ones waiting on you first, for the menu's Go to Agent. */
function agentItems() {
  const list = agents();
  if (!list.length) return [{ label: "No agents running", disabled: true }];
  const sp = spaces();
  const rows = [...list].sort((a, b) => (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) || a.seq - b.seq);
  const waiting = withStatus("blocked");
  return [
    { label: "Next One That Needs You", shortcut: shortcut("vaporwave.next"), disabled: !waiting.length, act: { goto: "blocked" } },
    { sep: true },
    ...rows.map((a) => {
      const machine = sp.find((s) => s.id === a.space)?.machine;
      return {
        label: agentName(a),
        detail: `${STATUS_WORD[a.status] ?? ""} · ${a.space_name}${machine ? ` on ${machine}` : ""}`,
        status: a.status,
        program: a.program,
        checked: a.focused,
        act: { run: ["agent.focus", { terminal: a.address }] },
      };
    }),
  ];
}

// A helper reports to its agent, so its finishing isn't news (the agent's is); an error is.
const helperStatus = (k, listed) => {
  const s = listed.get(k.address)?.status ?? k.status;
  return s === "error" ? "blocked" : s === "done" ? "idle" : s;
};

export default class Hand {
  init(_p, cx) {
    this.now = new Date();
    this.size = null;
    this.badge = undefined;
    this.asked = shared("vw.usage.ask") ?? 0;
    // The press a card took, until it is let go: a click, or the start of a drag.
    this.press = null;
    // The table, as the layout kept it.
    this.T = tableFromLayout();
    setShared("vw.table", this.T);
    setShared("vw.drag", null);
    this.last = { cur: null, ft: null };
    this.tried = "";
    // The card under the pointer: it comes to the top of the fan and shows its close key.
    // over: every card the pointer is on (they overlap); order: the cards, left to right.
    this.hot = null;
    this.hotDeck = null;
    this.hotJoker = null;
    this.hotChip = false;
    this.hotSticker = false;
    this.over = new Set();
    this.order = [];
    this.cardSlots = [];
    // Card deal-in animation: tabs seen before vs newly dealt tabs that spring in from the top edge.
    this.seenTabs = null;
    this.dealing = new Set();
    // Balatro Joker trigger bounce state: key -> { seq, hop, badge, text, bg, fg }; offset rotates which Jokers sit first.
    this.jokerPop = new Map();
    this.jokerShown = new Set();
    this.jokerOffset = 0;
    this.extinct = false; // Gros Michel's iconic 1-in-6 brief vanish gag
    this.chipFrom = 0;
    // Moving pictures (reel.js): a reel for each working card, by tab, the Jimbo chip's flip,
    // and the animated Balatro Jokers on the rail.
    // want: what the last redraw asked for; shown: the reels it used; gone: ones to let go.
    this.reels = new Map();
    this.want = new Map();
    this.shown = new Set();
    this.gone = [];
    this.chip = cx.new(Reel, { sheet: ICON.chipFlip, n: CHIP_FLIP.n, w: 50, h: 50 + CHIP_FLIP.hop + CHIP_FLIP.shadow, every: CHIP_FLIP.every, from: 0 });
    this.jokerReels = new Map(
      JOKERS.map((j, i) => [j.key, cx.new(Reel, { sheet: j.reel, n: j.n, w: JOKER_SIZE.w, h: JOKER_SIZE.h, from: i * 3 })]),
    );
    cx.timer.every(FRAME_MS, (cx) => this.frame(cx));
    // The cards count minutes, so they are redrawn twice a minute.
    cx.timer.every(30000, (cx) => {
      this.now = new Date();
      if (pref("usage")) refreshUsage();
      cx.notify();
    });
    if (pref("usage")) refreshUsage();
    askKnown(null);
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        try {
          this.command(c);
        } catch (e) {
          console.log(`vaporwave: ${c} failed: ${e}`);
        }
        cx.notify();
      }
    });
  }

  /** Leaving the layout: the Dock icon stops counting. */
  close() {
    setBadge(null);
  }

  command(c) {
    const s = spaces().find((x) => x.active);
    const t = s?.tabs.find((x) => x.active);
    switch (c) {
      case "start":
        return this.toggleMenu(null);
      case "next":
        return perform({ goto: withStatus("blocked").length ? "blocked" : "done" });
      case "renametab":
        return t && openSheet("rename", { what: "tab", id: t.id });
      case "renamespace":
        return s && openSheet("rename", { what: "space", id: s.id });
      case "closetab":
        return t && askCloseTab(t.id);
      case "about":
        return openSheet("about");
      case "usage":
        return refreshUsage(true);
      case "cleartable":
        return clearTable();
    }
  }

  /**
   * Keeps the table true (table.js): its cards still exist and still have the
   * terminals their frames show, the spread shows exactly when the active tab
   * is one of its cards, and the keyboard is in that card's frame.
   */
  syncTable(all) {
    let T = table();
    // The layout is what lasts. If it was changed from outside (a reset, an edited
    // file) well after our last write, it is right and our note of it is stale.
    const L = tableFromLayout();
    if (L.tabs.join() !== T.tabs.join() && Date.now() - (T.at ?? 0) > 1500) {
      T = { ...L, at: Date.now() };
      setShared("vw.table", T);
    }
    const cur = all.find((s) => s.active)?.tabs.find((t) => t.active)?.id ?? null;
    const f = focused();
    const ft = f?.terminal ?? null;
    // Each step is tried once per state: a command that didn't take isn't sent again every frame.
    const once = (key, fn) => {
      if (this.tried === key) return;
      this.tried = key;
      fn();
    };
    const done = () => {
      this.last = { cur, ft };
      return T;
    };
    if (!T.tabs.length) return done();
    // Before every machine has reported, a missing tab isn't a closed one.
    if (!panes().length || machines().some((m) => m.layout === "loading")) return T;
    const live = new Set(all.flatMap((s) => s.tabs.map((t) => t.id)));
    const tabs = T.tabs.filter((id) => live.has(id));
    const sig = tableSig(tabs);
    if (tabs.length !== T.tabs.length || sig !== T.sig) {
      once(`set:${sig}`, () => setTable(tabs, { show: tabs.includes(cur), zoom: T.zoom }));
      return T;
    }
    const on = tabs.includes(cur);
    if (on !== T.show) {
      once(`show:${on}:${cur}`, () => showTable(on));
      return T;
    }
    if (!on) return done();
    // One card fills the table and another of its cards was chosen: show them all again.
    if (T.zoom && T.zoom !== cur) {
      once(`all:${cur}`, () => setTable(tabs, { show: true }));
      return T;
    }
    const ftTab = tabOfTerminal(ft);
    const framed = Boolean(f) && f.pane == null && Boolean(ftTab);
    if (cur !== this.last.cur) {
      // The tab changed (its card was clicked, a key, a notice): the keyboard follows it.
      if (!(framed && ftTab === cur)) once(`focus:${cur}`, () => run("pane.focus", { terminal: ftTab === cur ? ft : tabTerminals(cur)[0] }));
    } else if (framed && ftTab !== cur && tabs.includes(ftTab)) {
      // Another card on the table was clicked: its tab becomes the active one.
      once(`tab:${ftTab}:${ft}`, () => {
        selectTab(ftTab);
        run("pane.focus", { terminal: ft });
      });
    } else if (f && f.pane != null && ftTab === cur) {
      // The keyboard went to the tab's own pane, which isn't the one showing.
      once(`frame:${cur}:${ft}`, () => run("pane.focus", { terminal: ft }));
    }
    return done();
  }

  /** One frame of the moving pictures: step the clock, keep a reel for every card at work,
   *  and redraw only the reels. The hand itself is redrawn only when a reel comes or goes. */
  frame(cx) {
    const n = tick();
    const on = pref("motion");
    // Let go of the reels the last redraw no longer used.
    this.gone = this.gone.filter((e) => {
      if (this.shown.has(e)) return true;
      e.release();
      return false;
    });
    let changed = false;
    for (const [id, r] of this.reels) {
      const w = on ? this.want.get(id) : null;
      if (!w) {
        this.reels.delete(id);
        this.gone.push(r.e);
        changed = true;
      } else if (w.key !== r.key) {
        r.e.set_props(w.props);
        r.key = w.key;
      }
    }
    if (on)
      for (const [id, w] of this.want)
        if (!this.reels.has(id)) {
          this.reels.set(id, { e: cx.new(Reel, w.props), key: w.key });
          changed = true;
        }
    if (changed) cx.notify();
    for (const r of this.reels.values()) cx.notify(r.e);
    // Tick visible Balatro Joker reels on the shared clock (only when Moving Pictures is on).
    if (on) for (const key of this.jokerShown) cx.notify(this.jokerReels.get(key));
    // Jimbo looks up, laughs, and flips the Plaza chip once in a while (or when retriggered by Hanging Chad).
    if (on && (n + this.chipFrom) % CHIP_FLIP.every <= CHIP_FLIP.n) cx.notify(this.chip);
  }

  /** Immediately plays Jimbo's look-up, laugh, and chip flip animation from frame 0. */
  triggerChip(cx) {
    if (!pref("motion")) return;
    this.chipFrom = (CHIP_FLIP.every - (nowFrame() % CHIP_FLIP.every)) % CHIP_FLIP.every;
    this.chip.set_props({ sheet: ICON.chipFlip, n: CHIP_FLIP.n, w: 50, h: 50 + CHIP_FLIP.hop + CHIP_FLIP.shadow, every: CHIP_FLIP.every, from: this.chipFrom });
    cx.notify(this.chip);
  }

  /** Trigger a snappy Balatro bounce + mult badge pop on a Joker card. */
  triggerJoker(key, cx, o = {}) {
    const seq = (this.jokerPop.get(key)?.seq ?? 0) + 1;
    this.jokerPop.set(key, { seq, hop: true, badge: true, text: o.text ?? null, bg: o.bg ?? null, fg: o.fg ?? null });
    cx.notify();
    cx.timer.after(o.hopMs ?? 240, (cx) => {
      const cur = this.jokerPop.get(key);
      if (!cur || cur.seq !== seq) return;
      this.jokerPop.set(key, { ...cur, hop: false });
      cx.notify();
    });
    cx.timer.after(o.badgeMs ?? 1300, (cx) => {
      const cur = this.jokerPop.get(key);
      if (!cur || cur.seq !== seq) return;
      this.jokerPop.delete(key);
      cx.notify();
    });
  }

  /** Runs each Balatro Joker's thematic, non-disruptive Vapor Plaza ability on click. */
  activateJoker(key, cx) {
    if (key === "gros-michel") {
      // Gros Michel: +15 Mult & cycles Terminal Colours, with Balatro's iconic 1-in-6 "EXTINCT!" gag.
      const l = layout() ?? {};
      const cur = typeof (l.theme ?? settings()?.theme) === "string" ? (l.theme ?? settings()?.theme) : PROFILES[0][0];
      const idx = PROFILES.findIndex(([name]) => name === cur);
      const [nextName, nextLabel, nextOwn] = PROFILES[(idx + 1) % PROFILES.length];
      perform(profileAct(nextName, nextOwn));
      if (Math.random() < 1 / 6) {
        this.triggerJoker(key, cx, { text: "EXTINCT!", bg: C.tomato, fg: "#ffffff", badgeMs: 1400 });
        cx.timer.after(420, (cx) => {
          this.extinct = true;
          cx.notify();
        });
        cx.timer.after(4400, (cx) => {
          this.extinct = false;
          this.triggerJoker(key, cx, { text: "SAFE!", bg: C.yellow, fg: C.ink });
        });
      } else {
        this.triggerJoker(key, cx, { text: nextLabel.toUpperCase() });
      }
      return;
    }
    if (key === "baron") {
      // Baron: tours the royal suites — cycles Hotel Casino Wallpapers.
      const paper = String(layout()?.background?.image ?? "");
      const idx = WALLPAPERS.findIndex(([name]) => paper.endsWith(`/${name}.jpg`));
      const [nextName, nextLabel] = WALLPAPERS[(idx + 1) % WALLPAPERS.length];
      perform({ look: { background: { image: `${A}/img/wall/${nextName}.jpg`, fit: "cover" } } });
      this.triggerJoker(key, cx, { text: nextLabel.toUpperCase() });
      return;
    }
    if (key === "hanging-chad") {
      // Hanging Chad: retriggers Plaza Points + Jimbo's chip flip, bouncing 2 additional times (×3 total)!
      refreshUsage(true);
      this.triggerChip(cx);
      this.triggerJoker(key, cx, { text: "RETRIGGER!", hopMs: 170, badgeMs: 1600 });
      cx.timer.after(270, (cx) => this.triggerJoker(key, cx, { text: "AGAIN! ×2", hopMs: 170, badgeMs: 1300 }));
      cx.timer.after(540, (cx) => this.triggerJoker(key, cx, { text: "AGAIN! ×3", hopMs: 210, badgeMs: 1200 }));
      return;
    }
    if (key === "jimbo") {
      // Classic Joker: cycles Balatro Deck Backs across the hand.
      const modes = ["auto", ...DECK_BACKS.map((d) => d.key)];
      const cur = pref("deckBack") ?? "auto";
      const next = modes[(modes.indexOf(cur) + 1) % modes.length];
      setPref("deckBack", next);
      const label = next === "auto" ? "AUTO DECKS" : (DECK_BACKS.find((d) => d.key === next)?.name ?? next).toUpperCase();
      this.triggerJoker(key, cx, { text: label });
      return;
    }
    if (key === "brainstorm") {
      // Clicking Brainstorm copies the leftmost Joker's bounce (drag beside a card to clone left!).
      this.triggerJoker(key, cx);
      const leftKey = JOKERS[this.jokerOffset % JOKERS.length]?.key;
      if (leftKey && leftKey !== "brainstorm") cx.timer.after(140, (cx) => this.triggerJoker(leftKey, cx));
      return;
    }
    if (key === "blueprint") {
      // Clicking Blueprint copies the Joker to its right's bounce (drag beside a card to clone right!).
      this.triggerJoker(key, cx);
      const bpIdx = JOKERS.findIndex((x) => x.key === "blueprint");
      const rightKey = JOKERS[(bpIdx + 1) % JOKERS.length]?.key;
      if (rightKey && rightKey !== "blueprint") cx.timer.after(140, (cx) => this.triggerJoker(rightKey, cx));
      return;
    }
    this.triggerJoker(key, cx);
  }

  /** The pointer came onto a card, or left it. Cards overlap and every card under the pointer
   *  says so, so the one on top is worked out here: the card already raised while the pointer
   *  stays on it, else the one that lies uppermost in the fan (the rightmost). */
  hover(id, hovered, cx) {
    if (hovered) this.over.add(id);
    else this.over.delete(id);
    const hot = this.over.has(this.hot) ? this.hot : this.order.filter((x) => this.over.has(x)).pop() ?? null;
    if (hot === this.hot) return;
    this.hot = hot;
    cx.notify();
  }

  /** How far a tab's card hangs down (design px). */
  drop(f, id) {
    return (DROP[f.status] ?? DROP.rest) + (this.T.tabs.includes(id) ? FOOT : 0);
  }

  /** A press on a card has moved: past DRAG_START it becomes a card in the air (drag.js). */
  dragMove(e, cx) {
    // The pointer is below the hand: it is on no card (a card can miss that when it leaves fast).
    if (this.hot !== null && e.position.y > HAND_H * zoom()) {
      this.over.clear();
      this.hot = null;
      cx.notify();
    }
    const p = this.press;
    if (!p) return;
    if (e.pressed_button !== "left") {
      // Let go outside the window.
      this.press = null;
      if (p.dragging) this.dragEnd(cx);
      return;
    }
    if (p.dragging) return;
    const dx = e.position.x - p.at.x;
    const dy = e.position.y - p.at.y;
    if (dx * dx + dy * dy < (DRAG_START * zoom()) ** 2) return;
    const v = viewport();
    if (!v) return;
    p.dragging = true;
    closeMenus();
    if (p.copyKind) {
      const b = p.bounds ?? { x: p.at.x - scaled(JOKER_SIZE.w / 2), y: scaled(4) };
      openOverlay({
        mod: "vaporwave",
        kind: "window",
        frame: "none",
        width: unzoom(v.width),
        height: unzoom(v.height),
        at: { x: 0, y: 0 },
        props: {
          role: "drag",
          kind: p.copyKind,
          joker: p.joker,
          slots: this.cardSlots,
          from: { x: b.x, y: b.y },
          grab: { dx: p.at.x - b.x, dy: p.at.y - b.y },
          pt: { x: e.position.x, y: e.position.y },
        },
      });
      setShared("vw.drag", { joker: p.copyKind });
      cx.notify();
      return;
    }
    const b = p.bounds ?? { x: p.at.x - scaled(p.card.w / 2), y: 0 };
    openOverlay({
      mod: "vaporwave",
      kind: "window",
      frame: "none",
      width: unzoom(v.width),
      height: unzoom(v.height),
      at: { x: 0, y: 0 },
      props: { role: "drag", tab: p.tab, card: p.card, from: { x: b.x, y: b.y }, grab: { dx: p.at.x - b.x, dy: p.at.y - b.y }, pt: { x: e.position.x, y: e.position.y } },
    });
    setShared("vw.drag", { tab: p.tab });
    cx.notify();
  }

  /** The button came up: a click on the card it went down on, or the end of a drag. */
  dragUp(e, cx) {
    const p = this.press;
    this.press = null;
    if (!p) return;
    if (p.dragging) return this.dragEnd(cx);
    const b = p.bounds;
    const inside = !b || !e.position || (e.position.x >= b.x && e.position.x <= b.x + b.width && e.position.y >= b.y && e.position.y <= b.y + b.height);
    if (inside) p.go();
  }

  /** The card comes back to its place in the hand once it has flown home (or landed). */
  dragEnd(cx) {
    cx.timer.after(230, (cx) => {
      const drag = shared("vw.drag");
      const copiedJoker = drag?.copied ? drag.joker : null;
      setShared("vw.drag", null);
      if (copiedJoker) this.triggerJoker(copiedJoker, cx);
      else cx.notify?.();
    });
  }

  menuItems() {
    const s = spaces().find((x) => x.active);
    const known = KNOWN[s?.machine ?? ""]?.list ?? [];
    const l = layout() ?? {};
    const look = l.theme ?? settings()?.theme;
    const theme = typeof look === "string" ? look : null;
    const glass = Number(l.terminal_opacity ?? 1);
    const paper = String(l.background?.image ?? "");
    const sc = shortcut;
    return [
      { label: "New Tab", icon: ICON.dos, shortcut: sc("tab.new"), act: { run: ["tab.new", {}] } },
      {
        label: "New Tab with Agent",
        sub: known.length
          ? known.map((a) => ({ label: a.name, program: a, act: { run: ["tab.new", { argv: a.run }] } }))
          : [{ label: s?.machine ? `No agents found on ${s.machine}` : "No agents found on this Mac", disabled: true }],
      },
      { label: "New Space", icon: ICON.folder, sub: newSpaceItems() },
      { sep: true },
      { label: "Go to Agent", sub: agentItems() },
      { label: "Pick Up All Cards", detail: "off the table", disabled: !table().tabs.length, act: { table: "clear" } },
      { sep: true },
      { label: "Wallpaper", sub: WALLPAPERS.map(([name, label]) => ({ label, checked: paper.endsWith(`/${name}.jpg`), act: { look: { background: { image: `${A}/img/wall/${name}.jpg`, fit: "cover" } } } })) },
      {
        label: "Deck Back",
        sub: [
          { label: "Auto by Space", checked: pref("deckBack") === "auto", act: { pref: ["deckBack", "auto"] } },
          { sep: true },
          ...DECK_BACKS.map((d) => ({ label: d.name, checked: pref("deckBack") === d.key, act: { pref: ["deckBack", d.key] } })),
        ],
      },
      { label: "Terminal Colours", sub: PROFILES.map(([name, label, own]) => ({ label, checked: theme === name, act: profileAct(name, own) })) },
      {
        label: "View",
        sub: [
          { label: "Full Screen", act: { fullscreen: true } },
          { sep: true },
          ...GLASS.map(([label, v]) => ({ label, checked: Math.abs(glass - v) < 0.04, act: { look: { terminal_opacity: v } } })),
          { sep: true },
          { label: "Japanese on the Signs", checked: pref("kana"), act: { pref: ["kana", !pref("kana")] } },
          { label: "Moving Pictures", checked: pref("motion"), act: { pref: ["motion", !pref("motion")] } },
          { label: "Balatro Jokers", checked: pref("jokers"), act: { pref: ["jokers", !pref("jokers")] } },
          { label: "Plaza Points (Plan Limits Left)", checked: pref("usage"), act: { pref: ["usage", !pref("usage")] } },
          { label: "Glow When an Agent Needs You", checked: pref("flash"), act: { pref: ["flash", !pref("flash")] } },
          { label: "Count on the Dock Icon", checked: pref("badge"), act: { pref: ["badge", !pref("badge")] } },
          { sep: true },
          { label: "Bigger", shortcut: sc("app.zoom_in"), act: { run: ["app.zoom_in"] } },
          { label: "Smaller", shortcut: sc("app.zoom_out"), act: { run: ["app.zoom_out"] } },
          { label: "Actual Size", shortcut: sc("app.zoom_reset"), act: { run: ["app.zoom_reset"] } },
        ],
      },
      { label: "Layout", sub: layouts().map((n) => ({ label: layoutName(n), checked: n === shared("layout"), act: { run: ["layout.switch", { name: n }] } })) },
      { sep: true },
      { label: "Find a Command…", shortcut: sc("app.palette"), act: { run: ["app.palette"] } },
      { label: "Settings…", shortcut: sc("app.settings"), act: { run: ["app.settings"] } },
      {
        label: "Help",
        sub: [
          { label: "Herdr Help", shortcut: sc("app.help"), act: { run: ["app.help"] } },
          { label: "What's New", act: { run: ["app.whats_new"] } },
          { label: "Send Feedback…", act: { run: ["app.feedback"] } },
          { sep: true },
          { label: "About Vapor Plaza", act: { sheet: ["about", {}] } },
        ],
      },
      { sep: true },
      {
        label: "Quit Herdr…",
        act: {
          sheet: [
            "confirm",
            {
              title: "Quit Herdr?",
              detail: "The window closes. Your agents and terminals keep running, and are here when you open Herdr again.",
              yes: "Quit",
              command: { name: "app.quit", args: {} },
            },
          ],
        },
      },
    ];
  }

  /** Opens the menu under the chip, or closes it. */
  toggleMenu(bounds) {
    const m = shared("vw.menu");
    if (m?.owner === "start" && m.id) return closeMenus();
    // The click that just closed it (a press outside the menu) was on the chip itself.
    if (bounds && m?.closed === "start" && Date.now() - (m.at ?? 0) < 300) return;
    closeMenus();
    const at = bounds ? { below: bounds } : { x: scaled(10), y: scaled(62) };
    openMenu(this.menuItems(), at, { start: true, owner: "start" });
  }

  /** What a tab's card shows: its agents, the most urgent first, and its helpers. */
  facts(s, t, ags, listed, terms) {
    const list = ags.filter((a) => a.tab === t.id).sort((a, b) => (RANK[a.status] ?? 3) - (RANK[b.status] ?? 3) || a.seq - b.seq);
    // An agent's live helpers, depth first; one in trouble makes the card need you.
    const kids = (addr, depth = 0) => (depth > 4 ? [] : terms.filter((k) => k.parent === addr && k.state === "live").flatMap((k) => [k, ...kids(k.address, depth + 1)]));
    const helpers = list.flatMap((a) => kids(a.address)).filter((k) => !list.some((a) => a.address === k.address));
    const stuck = helpers.find((k) => helperStatus(k, listed) === "blocked") ?? null;
    const lead = list[0] ?? null;
    const status = stuck && (RANK[t.status] ?? 3) > 0 ? "blocked" : t.status ?? lead?.status ?? null;
    const since = status === "working" ? t.working_since ?? lead?.since : lead?.since ?? t.changed_at;
    return { list, lead, helpers, stuck, status, since, program: lead?.program ?? leadProgram(s.id, t.id), app: lead?.app ?? null };
  }

  cardMenu(s, t, f, e) {
    closeMenus();
    const helpers = f.helpers.slice(0, 8).map((k) => ({
      label: k.name || k.template || k.program?.name || k.address,
      detail: "helper",
      program: k.program,
      act: { run: ["terminal.peek", { terminal: k.address }] },
    }));
    const T = table();
    const laid = T.tabs.includes(t.id);
    const cur = spaces()
      .find((x) => x.active)
      ?.tabs.find((x) => x.active)?.id;
    // Something to lie beside: the cards on the table, or another card that is showing.
    const beside = T.tabs.filter((x) => x !== t.id).length > 0 || (cur && cur !== t.id);
    openMenu(
      [
        laid
          ? { label: "Pick Up", detail: "off the table", act: { table: ["pick", t.id] } }
          : { label: "Lay on the Table", detail: "beside what's showing", disabled: !beside || T.tabs.length >= TABLE_MAX, act: { table: ["lay", t.id] } },
        { sep: true },
        { label: "Rename Tab…", shortcut: s.active && t.active ? shortcut("vaporwave.renametab") : "", act: { sheet: ["rename", { what: "tab", id: t.id }] } },
        { label: "Move Left", disabled: t.index <= 1, act: { run: ["tab.move", { id: t.id, index: t.index - 1 }] } },
        { label: "Move Right", disabled: t.index >= s.tabs.length, act: { run: ["tab.move", { id: t.id, index: t.index + 1 }] } },
        { label: "Put Away", detail: "back in its deck", disabled: s.tabs.length < 2, act: { run: ["tab.settle", { id: t.id }] } },
        ...(helpers.length ? [{ sep: true }, { label: "Its Helpers", header: true }, ...helpers] : []),
        { sep: true },
        { label: "New Tab Here", act: { run: ["tab.new", { space: s.id }] } },
        { sep: true },
        { label: "Close Tab", act: { closeTab: t.id } },
      ],
      { x: e.position.x, y: e.position.y },
      { owner: `card-${t.id}` },
    );
  }

  /** One tab's card. w: its width. */
  card(s, t, w, f, ctx, cover = 0) {
    const here = s.active && t.active;
    const suit = suitOf(s);
    const label = tabLabel(s.id, t);
    const st = f.status;
    const laid = this.T.tabs.includes(t.id);
    const hot = this.hot === t.id;
    const inner = w - 10;
    // The picture is as wide as the card; its bottom strip (the wordmark) is what a resting card shows.
    const artH = Math.round((inner * ART.h) / ART.w);
    // Hovering pulls a card down slightly out of the hand like inspecting a real playing card.
    const h = Math.min(HAND_H - 4, Math.max(this.drop(f, t.id) + (hot ? 6 : 0), hot ? cover + 5 : 0));
    // In the air (being dragged): its place in the hand is an empty outline.
    if (shared("vw.drag")?.tab === t.id)
      return div()
        .id(`card-${t.id}`)
        .relative()
        .flex_none()
        .w(w)
        .h(h + 3)
        .child(div().absolute().top(0).left(0).right(0).bottom(3).rounded_b(8).border(2).border_dashed().border_color("#f6eed9b0").bg("#00000030"));
    const glow = st === "blocked" && pref("flash");
    const brand = brandOf(f.program, f.app);
    // At work, the picture moves (and stands in for the turning sun). The reel is made on
    // the next frame (frame()), so the still picture shows for an instant first.
    const moving = st === "working" && pref("motion") && Boolean(brand.reel);
    const reelKey = moving ? `${brand.key}:${inner}` : null;
    if (moving) this.want.set(t.id, { key: reelKey, props: { ...brand.reel, w: inner, h: artH, from: headStart(t.id) } });
    const reel = moving ? this.reels.get(t.id) : null;
    const live = reel && reel.key === reelKey ? reel.e : null;
    if (live) this.shown.add(live);
    const level = f.lead ? ctx.get(f.lead.address) : undefined;
    const quiet = !here && (!st || st === "idle");
    const time = ago(f.since, this.now.getTime());
    const sub =
      st === "blocked"
        ? `Needs you${time ? ` · ${time}` : ""}`
        : st === "done"
          ? time === "now" || !time
            ? "Done just now"
            : `Done · ${time} ago`
          : st === "working"
            ? `Working${time && time !== "now" ? ` · ${time}` : ""}`
            : f.lead
              ? f.program?.name ?? "Idle"
              : f.program?.name ?? "shell";
    // The store brand's printed name: double size when it fits the card.
    const big = Boolean(brand.label) && brand.label.length * 14 <= inner - 6;
    const art = div()
      .relative()
      .flex_1()
      .min_h(0)
      .overflow_hidden()
      .rounded_b(3)
      .border_l(1)
      .border_r(1)
      .border_b(1)
      .border_color(C.ink)
      .bg(brand.top)
      .child(
        live
          ? div().absolute().bottom(0).left(0).w(inner).h(artH).child(live)
          : image(brand.img)
              .absolute()
              .bottom(0)
              .left(0)
              .w(inner)
              .h(artH)
              .when(quiet, (el) => el.opacity(0.55)),
      )
      // The store-brand card has the program's own name printed on it.
      .when(Boolean(brand.label), (el) =>
        el.child(
          div()
            .absolute()
            .bottom(3)
            .left(0)
            .right(0)
            .px(3)
            .truncate()
            .text_center()
            .text_size(big ? 22 : 11)
            .line_height(big ? "20px" : "12px")
            .font_weight(700)
            .text_color(C.ink)
            .when(quiet, (x) => x.opacity(0.55))
            .child(brand.label),
        ),
      )
      // How full the agent's context is, along the picture's bottom edge.
      .when(level !== undefined, (el) =>
        el.child(
          div()
            .absolute()
            .bottom(0)
            .left(0)
            .right(0)
            .h(3)
            .bg("#1b163866")
            .child(
              div()
                .h(3)
                .w(Math.max(1, Math.round((inner * Math.min(100, level)) / 100)))
                .bg(level >= 85 ? C.need : level >= 70 ? "#f08a1c" : C.cobalt),
            ),
        ),
      );
    const name = h_flex()
      .flex_none()
      .h(19)
      .gap(4)
      .items_center()
      .child(h_flex().flex_none().gap(1).items_center().child(div().font_weight(700).text_color(suit.color).child(String(t.index))).child(suitIcon(suit, 9)))
      .child(div().flex_1().min_w(0).truncate().font_weight(700).text_color(C.ink).child(label))
      .when(f.helpers.length > 0, (el) => el.child(div().flex_none().text_color(C.inkDim).child(`+${f.helpers.length}`)))
      .when(Boolean(st) && st !== "idle" && !moving, (el) => el.child(statusMark(st, { size: 11, still: true, calm: cover > 0 && !hot })));
    const line = div()
      .flex_none()
      .h(13)
      .truncate()
      .text_color(st === "blocked" ? "#c8104f" : st === "done" ? "#0d7f63" : C.inkDim)
      .when(st === "blocked" || st === "done", (el) => el.font_weight(700))
      .child(sub);
    const sh = hot ? 5 : 3;
    const face = v_flex()
      .id(`card-f-${t.id}`)
      .absolute()
      .top(0)
      .left(0)
      .right(0)
      .bottom(sh)
      .rounded_b(8)
      .bg(here ? (hot ? C.yellowHi : C.yellow) : hot ? C.creamHi : C.cream)
      .border(1)
      .border_color(C.ink)
      .px(4)
      .pb(laid ? 2 + FOOT : 2)
      .child(art)
      .child(name)
      .child(line)
      // Laid on the table: a yellow foot (bright while the table is what's showing).
      .when(laid, (el) =>
        el.child(
          div()
            .absolute()
            .bottom(0)
            .left(0)
            .right(0)
            .h(FOOT)
            .rounded_b(7)
            .border_t(1)
            .border_color(C.ink)
            .bg(this.T.show ? (here ? "#f0a800" : C.yellow) : "#c9b25a"),
        ),
      );
    const where = `${s.name}${s.machine ? ` on ${s.machine}` : ""}`;
    const dealing = this.dealing.has(t.id);
    return (
      div()
        .id(`card-${t.id}`)
        .relative()
        .flex_none()
        .w(w)
        .h(h + sh)
        .top(dealing ? -38 : 0)
        .opacity(dealing ? 0.15 : 1)
        // Card-like snappy springs: dealt down from the top edge, and popping down on status or hover.
        .spring("height", { response: 250, damping: 0.56 })
        .spring("top", { response: 260, damping: 0.56 })
        .transition("opacity", { duration: 150, easing: "ease-out" })
        .child(
          glow
            ? div().absolute().top(0).left(-3).right(-3).bottom(0).rounded_b(11).bg(C.need).loop("opacity", { from: 0.3, to: 1, period: 1200 })
            : div().absolute().top(sh).left(hot ? 1 : 0).right(hot ? -1 : 0).bottom(0).rounded_b(8).bg(C.shadow),
        )
        .child(face)
        // Under the pointer: a key that closes the tab, on the picture's corner.
        .when(hot, (el) => el.child(div().absolute().top(4).right(5).child(capButton(`card-x-${t.id}`, GLYPH.x, () => perform({ closeTab: t.id }), "Close this tab", { w: 18, h: 15 }))))
        .on_hover((hovered, cx) => this.hover(t.id, hovered, cx))
        // Only the card on top speaks: the ones under it are under the pointer too.
        .when(hot, (el) =>
          el.tooltip(
            `${label} — ${f.program?.name ?? "shell"} in ${where}${st ? ` · ${STATUS_WORD[st]}` : ""}${f.stuck ? " (a helper is stuck)" : ""}${level !== undefined ? ` · context ${Math.round(level)}% full` : ""}${laid ? " · on the table" : " · drag it down to lay it beside, above or below what's showing"}`,
          ),
        )
        .on_mouse_down("middle", (_e, cx) => {
          cx.stop_propagation();
          perform({ closeTab: t.id });
        })
        // A press starts a click or a drag (dragMove, dragUp); a double-click renames.
        // Stopping the press keeps it from dragging the window.
        .on_mouse_down("left", (e, cx) => {
          cx.stop_propagation();
          if (e.click_count >= 2) {
            this.press = null;
            return openSheet("rename", { what: "tab", id: t.id });
          }
          this.press = {
            tab: t.id,
            at: { x: e.position.x, y: e.position.y },
            bounds: e.bounds ?? null,
            card: { label, index: t.index, suit, brand: { img: brand.img, top: brand.top, label: brand.label ?? null }, w },
            go: () => {
              const waiting = f.list.find((a) => a.status === "blocked");
              if (waiting) return run("agent.focus", { terminal: waiting.address });
              if (!s.active) run("space.select", { id: s.id });
              if (!here) run("tab.select", { id: t.id });
            },
          };
        })
        .on_mouse_down("right", (e, cx) => {
          cx.stop_propagation();
          this.cardMenu(s, t, f, e);
        })
    );
  }

  /** A space's deck: uniform playing-card width with an actual Balatro deck back.
   *  Click to go there; its menu holds every tab. */
  deck(s, w, folded, away) {
    const suit = suitOf(s);
    const ink = s.active ? C.yellow : C.cream;
    const tabs = s.tabs.length;
    const hot = this.hotDeck === s.id;
    const back = deckBackOf(s);
    const h = 58 + (s.active ? 4 : 0) + (hot ? 5 : 0);
    const sh = hot ? 5 : 3;
    const peek = folded || away > 0 || tabs > 1;
    const imgH = Math.round((w * 285) / 213);
    const menu = (e) => {
      closeMenus();
      openMenu(spaceItems(s), e.bounds ? { below: e.bounds } : { x: e.position.x, y: e.position.y }, { owner: `deck-${s.id}` });
    };
    return div()
      .id(`deck-${s.id}`)
      .relative()
      .flex_none()
      .w(w)
      .h(h + sh)
      .spring("height", { response: 230, damping: 0.56 })
      .child(div().absolute().top(sh).left(0).right(0).bottom(0).rounded_b(8).bg(C.shadow))
      // A second card back peeks out below and shifts on hover: a real deck stack.
      .when(peek, (el) =>
        el.child(
          div()
            .absolute()
            .top(0)
            .left(hot ? 2 : 3)
            .right(hot ? 2 : 3)
            .bottom(hot ? 1 : 0)
            .rounded_b(8)
            .bg(C.ink)
            .border(1)
            .border_color(C.ink),
        ),
      )
      .child(
        v_flex()
          .id(`deck-f-${s.id}`)
          .absolute()
          .top(0)
          .left(0)
          .right(0)
          .bottom(sh)
          .rounded_b(8)
          .overflow_hidden()
          .bg(C.ink)
          .border(1)
          .border_color(s.active ? C.yellow : C.ink)
          // Full-bleed Balatro deck artwork anchored cleanly at the bottom edge so the rounded
          // card rim and lower filigree/pattern show naturally like a hanging deck of cards.
          .child(image(back.img).absolute().bottom(0).left(0).w(w).h(imgH))
          .child(div().flex_1())
          // Crisp compact ink badge at the foot of the deck so suit, count & name stay 100% legible
          // over any Balatro deck art (Blue, Red, Checkered, Green, Nebula, Plasma).
          .child(
            v_flex()
              .relative()
              .flex_none()
              .mx(4)
              .mb(4)
              .px(4)
              .py(2)
              .rounded(4)
              .bg("#1b1638d8")
              .border(1)
              .border_color(s.active ? C.yellow : "#f6eed966")
              .items_center()
              .child(
                h_flex()
                  .flex_none()
                  .justify_center()
                  .items_center()
                  .gap(3)
                  .child(suitIcon(suit, 10, ink))
                  .child(div().font_weight(700).text_color(ink).child(String(tabs))),
              )
              .child(
                div()
                  .flex_none()
                  .w_full()
                  .h(13)
                  .truncate()
                  .text_center()
                  .text_color(ink)
                  .when(s.active, (el) => el.font_weight(700))
                  .child(s.name),
              ),
          ),
      )
      .on_hover((hovered, cx) => {
        const next = hovered ? s.id : this.hotDeck === s.id ? null : this.hotDeck;
        if (next === this.hotDeck) return;
        this.hotDeck = next;
        cx.notify();
      })
      .tooltip(`${s.name}${s.machine ? ` on ${s.machine}` : ""} · ${tabs} tab${tabs === 1 ? "" : "s"}${away ? ` · ${away} put away` : ""}${s.active ? "" : " · click to go there"}`)
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        if (s.active) menu(e);
        else run("space.select", { id: s.id });
      })
      .on_mouse_down("right", (e, cx) => {
        cx.stop_propagation();
        menu(e);
      });
  }

  /** One animated Balatro Joker card on the hand rail: hovers down on a spring, clicks to activate
   *  its thematic power; Blueprint and Brainstorm can be dragged beside any card to clone that agent. */
  jokerCard(j, busyCount, tableCount) {
    const hot = this.hotJoker === j.key;
    const pop = this.jokerPop.get(j.key);
    const isCopy = j.key === "blueprint" || j.key === "brainstorm";
    // Copy Joker in the air: leave a dashed cobalt/red slot in the Joker tray.
    if (isCopy && shared("vw.drag")?.joker === j.key) {
      return div()
        .id(`joker-${j.key}`)
        .relative()
        .flex_none()
        .w(JOKER_SIZE.w)
        .h(HAND_H - 2)
        .child(
          div()
            .absolute()
            .top(4)
            .left(0)
            .w(JOKER_SIZE.w)
            .h(JOKER_SIZE.h)
            .rounded(6)
            .border(2)
            .border_dashed()
            .border_color(j.key === "brainstorm" ? "#ff9890cc" : "#8fd8ffcc")
            .bg(j.key === "brainstorm" ? "#e2382c38" : "#1f44d644"),
        );
    }
    // Gros Michel's iconic 1-in-6 "EXTINCT!" vanish (returns automatically after 4s).
    if (j.key === "gros-michel" && this.extinct) {
      return div()
        .id(`joker-${j.key}`)
        .relative()
        .flex_none()
        .w(JOKER_SIZE.w)
        .h(HAND_H - 2)
        .child(
          v_flex()
            .absolute()
            .top(4)
            .left(0)
            .w(JOKER_SIZE.w)
            .h(JOKER_SIZE.h)
            .rounded(6)
            .border(2)
            .border_dashed()
            .border_color("#ffd21f80")
            .bg("#00000030")
            .items_center()
            .justify_center()
            .child(div().font_weight(700).text_size(9).text_color(C.yellow).child("EXTINCT!")),
        );
    }
    const moving = pref("motion");
    const reel = moving ? this.jokerReels.get(j.key) : null;
    if (reel) this.jokerShown.add(j.key);
    const y = pop?.hop ? 11 : hot ? 8 : 4;
    const sh = pop?.hop ? 5 : hot ? 4 : 3;
    const liveNote =
      j.key === "baron"
        ? ` (${busyCount} working)`
        : j.key === "hanging-chad"
          ? ` (${tableCount} on table)`
          : "";
    return div()
      .id(`joker-${j.key}`)
      .relative()
      .flex_none()
      .w(JOKER_SIZE.w)
      .h(HAND_H - 2)
      .cursor_pointer()
      .child(
        div()
          .id(`joker-card-${j.key}`)
          .absolute()
          .top(y)
          .left(0)
          .w(JOKER_SIZE.w)
          .h(JOKER_SIZE.h + sh)
          .spring("top", { response: 185, damping: 0.5 })
          // Hard card drop shadow that separates as the Joker pops forward.
          .child(div().absolute().top(sh).left(hot || pop?.hop ? 2 : 0).right(hot || pop?.hop ? -2 : 0).bottom(0).rounded(5).bg(C.shadow))
          .child(
            div()
              .absolute()
              .top(0)
              .left(0)
              .w(JOKER_SIZE.w)
              .h(JOKER_SIZE.h)
              .child(reel ?? image(j.img).w(JOKER_SIZE.w).h(JOKER_SIZE.h)),
          ),
      )
      // Balatro trigger pill ("+15 MULT", "COPY →", "RETRIGGER!", etc.) popping over the card's foot.
      .when(Boolean(pop?.badge), (el) =>
        el.child(
          div()
            .id(`joker-pop-${j.key}`)
            .absolute()
            .bottom(2)
            .left(-8)
            .right(-8)
            .flex()
            .justify_center()
            .child(
              div()
                .px(4)
                .py(1)
                .rounded(4)
                .bg(pop.bg ?? j.popBg)
                .border(1)
                .border_color(C.ink)
                .font_weight(700)
                .text_size(9)
                .line_height("10px")
                .whitespace_nowrap()
                .text_color(pop.fg ?? j.popFg)
                .child(pop.text ?? j.pop),
            ),
        ),
      )
      .on_hover((hovered, cx) => {
        const next = hovered ? j.key : this.hotJoker === j.key ? null : this.hotJoker;
        if (next === this.hotJoker) return;
        this.hotJoker = next;
        cx.notify();
      })
      .tooltip(`${j.name} — ${j.blurb}${liveNote} · right-click to cycle Jokers`)
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        if (isCopy) {
          this.press = {
            copyKind: j.key,
            joker: j,
            at: { x: e.position.x, y: e.position.y },
            bounds: e.bounds ?? null,
            go: () => this.activateJoker(j.key, cx),
          };
          return;
        }
        this.activateJoker(j.key, cx);
      })
      .on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        this.jokerOffset = (this.jokerOffset + 1) % JOKERS.length;
        cx.notify();
      });
  }

  /** The empty slot that deals a new tab. */
  plus() {
    return div()
      .id("hand-plus")
      .flex_none()
      .w(PLUS_W)
      .h(46)
      .rounded_b(8)
      .border(2)
      .border_dashed()
      .border_color("#f6eed9b0")
      .bg("#00000030")
      .flex()
      .items_center()
      .justify_center()
      .hover((x) => x.bg("#f6eed940"))
      .child(svg(GLYPH.plus).w(10).h(10).text_color(C.cream))
      .tooltip(`Deal a new tab ${shortcut("tab.new")}`.trim())
      .on_mouse_down("left", (_e, cx) => {
        cx.stop_propagation();
        run("tab.new", {});
      });
  }

  /** The sale sticker: how many agents need you. Click to go to the one that has waited longest. */
  sticker(n, word, color, ink, act, tip) {
    const hot = this.hotSticker;
    return div()
      .id(`hand-sticker-${word}`)
      .relative()
      .flex_none()
      .w(66)
      .h(72)
      .top(hot ? 4 : 0)
      .mt(3)
      .spring("top", { response: 200, damping: 0.52 })
      .cursor_pointer()
      .child(svg(ICON.burst).absolute().top(hot ? 5 : 3).left(1).w(64).h(64).text_color(C.shadow))
      .child(svg(ICON.burst).absolute().top(0).left(0).w(64).h(64).text_color(color))
      .child(
        v_flex()
          .absolute()
          .top(0)
          .left(0)
          .w(64)
          .h(64)
          .items_center()
          .justify_center()
          .child(signText(String(n), 21, { color: ink === C.ink ? C.ink : C.yellow, shadow: ink === C.ink ? "#ffffff80" : C.ink }))
          .children(word.split(" ").map((x) => div().font_weight(700).line_height("10px").text_color(ink).child(x))),
      )
      .on_hover((hovered, cx) => {
        if (hovered === this.hotSticker) return;
        this.hotSticker = hovered;
        cx.notify();
      })
      .tooltip(tip)
      .on_mouse_down("left", (_e, cx) => {
        cx.stop_propagation();
        perform(act);
      });
  }

  /** Plan usage as a loyalty card: what is left of every service's limits, one row a
   *  service and one column a kind of limit (5-hour, daily, weekly), so each number sits
   *  under its heading. A cell is a little gauge with the percent left written in it; it
   *  turns orange under 30% and pink under 15%. tight: no names, only icons, and narrower
   *  gauges. Returns { el, w, tight }, or null when no service answered. */
  points(u, tight) {
    let list = usageList(u).filter((s) => s.windows.length);
    if (!list.length) return null;
    // Room for five rows: the five nearest their limits, in their usual order.
    if (list.length > POINTS.rows) {
      const keep = new Set([...list].sort((a, b) => topPct(b) - topPct(a)).slice(0, POINTS.rows));
      list = list.filter((x) => keep.has(x));
    }
    const cols = KINDS.filter(([kind]) => list.some((x) => usedOf(x, kind) !== null));
    const icons = usageIcons();
    const M = tight ? POINTS.tight : POINTS;
    const name = M.name;
    const w = 14 + name + cols.length * (M.cell + M.gap);
    const cell = (used) => {
      if (used === null) return div().flex_none().w(M.cell).h(13);
      const left = leftOf(used);
      const low = used >= 85;
      const fill = Math.max(0, Math.min(M.cell - 2, Math.round(((M.cell - 2) * left) / 100)));
      return div()
        .relative()
        .flex_none()
        .w(M.cell)
        .h(13)
        .bg("#ffffff")
        .border(1)
        .border_color(low ? C.need : C.ink)
        .when(fill > 0, (el) =>
          el.child(
            div()
              .absolute()
              .top(0)
              .left(0)
              .w(fill)
              .h(11)
              .bg(low ? "#ffc4d8" : used >= 70 ? "#ffd49a" : "#c5d0f7"),
          ),
        )
        .child(
          h_flex()
            .absolute()
            .top(0)
            .left(0)
            .right(0)
            .bottom(0)
            .items_center()
            .justify_center()
            .pb(1)
            .line_height("11px")
            .when(low, (el) => el.font_weight(700))
            .text_color(low ? C.red : C.ink)
            .child(`${left}%`),
        );
    };
    const rows = list.map((x) =>
      h_flex()
        .id(`hand-points-${x.key}`)
        .flex_none()
        .h(13)
        .gap(M.gap)
        .items_center()
        .child(
          h_flex()
            .flex_none()
            .w(name)
            .gap(4)
            .items_center()
            .overflow_hidden()
            .child(icons[x.key] ? programIcon(icons[x.key], 11) : tight ? div().flex_none().text_color(C.ink).child(x.name.slice(0, 2)) : div().flex_none().w(11))
            .when(!tight, (el) => el.child(div().flex_1().min_w(0).overflow_hidden().whitespace_nowrap().text_ellipsis().text_color(C.ink).child(x.name))),
        )
        .children(cols.map(([kind]) => cell(usedOf(x, kind))))
        .tooltip(usageSentence(x)),
    );
    const el = div()
      .id("hand-points")
      .relative()
      .flex_none()
      .w(w)
      .h(22 + rows.length * 14 + 3)
      .child(div().absolute().top(3).left(0).right(0).bottom(0).rounded_b(7).bg(C.shadow))
      .child(
        v_flex()
          .id("hand-points-f")
          .absolute()
          .top(0)
          .left(0)
          .right(0)
          .bottom(3)
          .rounded_b(7)
          .bg(C.cream)
          .border(1)
          .border_color(C.ink)
          .hover((x) => x.bg(C.creamHi))
          .px(6)
          .pt(3)
          .gap(1)
          .child(
            h_flex()
              .id("hand-points-h")
              .flex_none()
              .h(13)
              .gap(M.gap)
              .items_center()
              .child(
                div()
                  .flex_none()
                  .w(name)
                  .overflow_hidden()
                  .whitespace_nowrap()
                  .font_weight(700)
                  .text_color(C.cobalt)
                  .child(tight ? "LEFT" : "POINTS LEFT"),
              )
              .children(cols.map(([, head]) => h_flex().flex_none().w(M.cell).justify_center().whitespace_nowrap().text_color(C.inkDim).child(head)))
              .tooltip("Plaza Points, your players' club card: the percent left of each plan's limits. Click for when each one resets."),
          )
          .children(rows),
      )
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        closeMenus();
        openMenu(usageItems(), e.bounds ? { below: e.bounds } : { x: e.position.x, y: e.position.y }, { owner: "usage" });
      });
    return { el, w, tight: Boolean(tight) };
  }

  render(cx) {
    // "Check Now" in the usage menu sets a stamp; the hand is the one that asks.
    const ask = shared("vw.usage.ask") ?? 0;
    if (ask !== this.asked) {
      this.asked = ask;
      refreshUsage(true);
    }
    const all = spaces();
    // Detect newly dealt tabs so they spring down into the hand like dealt cards,
    // and position Blueprint (right) / Brainstorm (left) cloned cards on the matching side.
    const liveIds = all.flatMap((s) => s.tabs.map((t) => t.id));
    if (this.seenTabs === null) {
      if (liveIds.length) this.seenTabs = new Set(liveIds);
    } else {
      const fresh = liveIds.filter((id) => !this.seenTabs.has(id));
      if (fresh.length) {
        const pending = shared("vw.pendingCopy");
        for (const id of fresh) {
          this.seenTabs.add(id);
          this.dealing.add(id);
          if (pending && Date.now() - pending.at < 4500) {
            const owner = all.find((s) => s.tabs.some((t) => t.id === id));
            if (owner?.id === pending.space) {
              setShared("vw.pendingCopy", null);
              const wantIdx = Math.max(1, Math.min(owner.tabs.length, pending.index));
              run("tab.move", { id, index: wantIdx });
              // If the copied card is already laid on the table, lay the clone beside it on its side too!
              const T = table();
              if (pending.targetTab && T.tabs.includes(pending.targetTab) && T.tabs.length < TABLE_MAX && T.cols.length < 3) {
                const cols = T.cols.map((c) => [...c]);
                const ci = cols.findIndex((c) => c.includes(pending.targetTab));
                if (ci >= 0) {
                  cols.splice(pending.side === "left" ? ci : ci + 1, 0, [id]);
                  cx.timer.after(180, () => layTab(id, { cols }));
                }
              }
            }
          }
        }
        cx.timer.after(20, (cx) => {
          for (const id of fresh) this.dealing.delete(id);
          cx.notify();
        });
      }
      for (const id of [...this.seenTabs]) if (!liveIds.includes(id)) this.seenTabs.delete(id);
    }
    this.T = this.syncTable(all);
    this.want = new Map();
    this.shown = new Set();
    this.jokerShown = new Set();
    const ags = agents();
    const listed = new Map(ags.map((a) => [a.address, a]));
    const terms = ags.length ? terminals() ?? [] : [];
    const ctx = contextLevels();
    const active = all.find((s) => s.active);
    for (const s of all) askKnown(s.machine ?? null);
    askKnown(active?.machine ?? null);
    const menuOpen = shared("vw.menu")?.owner === "start" && Boolean(shared("vw.menu")?.id);
    const still = menuOpen || !pref("motion");
    const need = withStatus("blocked").length;
    const done = withStatus("done").length;
    const u = pref("usage") ? shared("vw.usage") : null;
    const win = appWindow();

    // The Dock icon counts who needs you.
    const badge = pref("badge") && need ? String(need) : null;
    if (badge !== this.badge) {
      this.badge = badge;
      setBadge(badge);
    }

    const right = [];
    if (need > 0) right.push(this.sticker(need, need === 1 ? "NEEDS YOU" : "NEED YOU", C.tomato, "#ffffff", { goto: "blocked" }, "Go to the agent that has waited longest"));
    else if (done > 0) right.push(this.sticker(done, "DONE", C.mint, C.ink, { goto: "done" }, "Go to an agent that finished"));
    // The points card goes here: it is made below, once the hand knows how much room it can spare.
    const pointsAt = right.length;
    const W = this.size ? unzoom(this.size.width) : viewport() ? unzoom(viewport().width) : 1400;
    let points = u ? this.points(u, false) : null;
    right.push(
      div()
        .id("hand-clock")
        .relative()
        .flex_none()
        .w(74)
        .h(44 + 3)
        .child(div().absolute().top(3).left(0).right(0).bottom(0).rounded_b(7).bg(C.shadow))
        .child(
          v_flex()
            .absolute()
            .top(0)
            .left(0)
            .right(0)
            .bottom(3)
            .rounded_b(7)
            .bg(C.cream)
            .border(1)
            .border_color(C.ink)
            .px(4)
            .pb(4)
            .child(
              v_flex()
                .flex_1()
                .rounded_b(4)
                .bg("#0d2a22")
                .border(1)
                .border_color(C.ink)
                .items_center()
                .justify_center()
                .child(div().font_family("Menlo").font_weight(700).text_size(15).line_height("17px").text_color("#7dffb5").child(clock(this.now)))
                .child(div().line_height("11px").text_color("#7dffb5b0").child(pref("kana") ? "営業中 25H" : "OPEN 25H")),
            ),
        )
        .tooltip(this.now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })),
      h_flex()
        .flex_none()
        .pt(5)
        .gap(3)
        .child(capButton("wc-min", GLYPH.min, () => run("window.minimize"), "Minimize"))
        .child(capButton("wc-max", win?.maximized ? GLYPH.restore : GLYPH.max, () => run("window.maximize"), win?.maximized ? "Restore" : "Maximize"))
        .child(capButton("wc-x", GLYPH.x, () => run("window.close"), "Close the window (agents keep running)")),
    );
    const rightW = () => (need > 0 || done > 0 ? 66 + 8 : 0) + (points ? points.w + 8 : 0) + 74 + 8 + 60;

    // What fits. Every space fanned out if there's room; else only the shown one, and
    // from the others just the cards that want you.
    let room = Math.max(200, W - 10 - 62 - 8 - rightW() - 8 - 8);
    const groups = all.map((s) => {
      const tabs = s.tabs.filter((t) => !t.settled || (s.active && t.active));
      return { s, tabs: tabs.map((t) => ({ t, f: this.facts(s, t, ags, listed, terms) })), away: s.tabs.length - tabs.length };
    });
    // A card keeps its width. When the hand is short of room, in this order:
    //   1. decks give up their names' width;
    //   2. the cards of a space close up like a held hand, each lying over the one before
    //      it by the same amount, down to CARD.strip showing;
    //   3. a deck lies over the last card of the space before it too;
    //   4. the other spaces fold into their decks (below), and what is left closes up
    //      as far as CARD.floor;
    //   5. the card that is showing and any that needs you (open) are lain over as well.
    const deckWant = new Map(groups.map((g) => [g.s.id, deckW(g.s)]));
    const FULL = CARD.w + CARD.gap;
    const open = (g, x) => (g.s.active && x.t.active) || x.f.status === "blocked";
    // Nothing lies over the last card in the hand, nor over the one the + key follows.
    const whole = (gi, j) => j === groups[gi].tabs.length - 1 && (groups[gi].s.active || gi === groups.length - 1);
    const fit = () => {
      let n = 0;
      let inner = 0; // cards with a card of their own space after them
      let tails = 0; // the last card of a space, with a deck (or the + key) after it
      let opens = 0; // open cards with something after them
      groups.forEach((g, gi) =>
        g.tabs.forEach((x, j) => {
          n += 1;
          if (whole(gi, j)) return;
          if (open(g, x)) opens += 1;
          else if (j === g.tabs.length - 1) tails += 1;
          else inner += 1;
        }),
      );
      const base = groups.length * (DECK_MIN + CARD.gap) + Math.max(0, groups.length - 1) * (2 + CARD.gap) + PLUS_W + CARD.gap + n * FULL;
      const extra = groups.reduce((sum, g) => sum + deckWant.get(g.s.id) - DECK_MIN, 0);
      const k = extra > 0 ? Math.max(0, Math.min(1, (room - base) / extra)) : 0;
      // short: how much the cards have to give up between them. step: how far along the next
      // piece starts after a card that is lain over (FULL: side by side); tail: after a last card.
      const short = base + Math.round(extra * k) - room;
      if (short <= 0) return { step: FULL, tail: FULL, k, short: 0, under: 0, opens };
      const a = inner ? FULL - Math.ceil(short / inner) : -1;
      if (a >= CARD.strip) return { step: a, tail: FULL, k, short, under: inner, opens };
      const under = inner + tails;
      const b = under ? FULL - Math.ceil(short / under) : -1;
      return { step: b, tail: b, k, short, under, opens };
    };
    let { step, tail, k } = fit();
    // The points card gives up its names before any space has to fold away.
    if (points && step < CARD.strip) {
      points = this.points(u, true);
      room = Math.max(200, W - 10 - 62 - 8 - rightW() - 8 - 8);
      ({ step, tail, k } = fit());
    }
    if (points) right.splice(pointsAt, 0, points.el);
    // Not enough room: other spaces fold into their decks one at a time, the quiet ones
    // first, then from the right. A card that needs you, or has finished, stays dealt.
    const wants = (x) => x.f.status === "blocked" || x.f.status === "done" || this.T.tabs.includes(x.t.id);
    const busy = (g) => g.tabs.some((x) => x.f.status === "working");
    const folded = new Set();
    const order = groups.filter((g) => !g.s.active).sort((p, q) => Number(busy(p)) - Number(busy(q)) || q.s.index - p.s.index);
    const dealt = new Map();
    for (const g of order) {
      if (step >= CARD.strip) break;
      if (!g.tabs.some((x) => !wants(x))) continue;
      dealt.set(g, g.tabs);
      g.tabs = g.tabs.filter(wants);
      folded.add(g.s.id);
      ({ step, tail, k } = fit());
    }
    // Folding a big space can leave room a smaller one could use: deal back what still fits.
    for (const [g, tabs] of [...dealt].reverse()) {
      const kept = g.tabs;
      g.tabs = tabs;
      const f = fit();
      if (f.step >= CARD.strip) {
        folded.delete(g.s.id);
        ({ step, tail, k } = f);
      } else g.tabs = kept;
    }
    // Still too many with every card down to its floor: the open cards give way too, evenly.
    let openStep = FULL;
    if (step < CARD.floor) {
      const f = fit();
      const over = f.short - f.under * (FULL - CARD.floor);
      if (f.opens && over > 0) openStep = Math.max(CARD.open, FULL - Math.ceil(over / f.opens));
      step = CARD.floor;
      tail = CARD.floor;
    }
    const dw = (s) => DECK_MIN + Math.round((deckWant.get(s.id) - DECK_MIN) * k);

    // Every piece gets its place along the hand. Later pieces lie on top of earlier ones.
    // w: how far along the next piece starts; h: how far this one hangs down.
    const items = [];
    groups.forEach((g, gi) => {
      items.push({ deck: g, lead: gi > 0 ? 2 + CARD.gap : 0, w: dw(g.s) + CARD.gap, h: 53 });
      g.tabs.forEach((c, j) => items.push({ g, c, w: whole(gi, j) ? FULL : open(g, c) ? openStep : j === g.tabs.length - 1 ? tail : step, h: this.drop(c.f, c.t.id) }));
      if (g.s.active) items.push({ plus: true, w: PLUS_W + CARD.gap, h: 46 });
    });
    if (!active && !all.length) items.push({ plus: true, w: PLUS_W + CARD.gap, h: 46 });
    const fan = [];
    const cardSlots = [];
    const allPanes = panes();
    let at = 0;
    const placed = items.map((it, i) => {
      at += it.lead ?? 0;
      const prev = items[i - 1];
      const next = items[i + 1];
      // Parting the fan: when hovering an overlapped card, gently nudge the next piece right.
      const parted = prev?.c && prev.w < FULL && this.hot === prev.c.t.id ? Math.min(18, FULL - prev.w) : 0;
      const x = at + parted;
      at += it.w;
      // Lying over the card before it: a thin shadow falls on that card.
      const lap = prev?.c && prev.w < FULL ? Math.min(prev.h, it.h) : 0;
      if (it.deck) return { key: `deck-${it.deck.s.id}`, x, lap, el: this.deck(it.deck.s, it.w - CARD.gap, folded.has(it.deck.s.id), it.deck.away) };
      if (it.plus) return { key: "plus", x, lap, el: this.plus() };
      const id = it.c.t.id;
      fan.push(id);
      const b = brandOf(it.c.f.program, it.c.f.app);
      const paneCwd = allPanes.find((p) => p.tab === id && p.cwd)?.cwd ?? it.g.s.folder ?? null;
      const agentLabel = b.key === "shell" ? "shell" : it.c.f.program?.name ?? it.c.f.app ?? b.key;
      // Hand layout starts at left = 10 (pl) + 62 (chip) + 8 (gap) = 80 design px.
      cardSlots.push({
        tab: id,
        index: it.c.t.index,
        space: it.g.s.id,
        spaceName: it.g.s.name,
        suit: suitOf(it.g.s),
        machine: it.g.s.machine ?? null,
        folder: paneCwd,
        label: tabLabel(it.g.s.id, it.c.t),
        agentName: agentLabel,
        brandKey: b.key,
        argv: resolveAgentArgv(it.g.s.machine ?? null, it.c.f.program, it.c.f.app, b.key),
        x: 80 + x,
        w: Math.min(CARD.w, it.w),
        fullW: CARD.w,
        h: it.h,
      });
      // cover: how far the piece lying over this card hangs. Raised, the card hangs as low, to hide it.
      const cover = it.w < FULL && next ? next.h : 0;
      return { key: `card-${id}`, x, lap, hot: this.hot === id, el: this.card(it.g.s, it.c.t, CARD.w, it.c.f, ctx, cover) };
    });
    this.order = fan;
    this.cardSlots = cardSlots;
    // The card under the pointer is drawn last, so all of it shows.
    placed.sort((p, q) => Number(Boolean(p.hot)) - Number(Boolean(q.hot)));
    const pieces = placed.map((p) =>
      div()
        .id(`at-${p.key}`)
        .absolute()
        .top(0)
        .left(p.x)
        .spring("left", { response: 230, damping: 0.68 })
        .when(p.lap > 0, (el) => el.child(div().absolute().top(0).left(-3).w(3).h(p.lap).bg("#00000040")))
        .child(p.el),
    );

    // Animated Balatro Joker tray on the open felt rail: fills spare horizontal space,
    // gracefully yielding to tabs before anything ever has to overlap or fold.
    const JOKER_GAP = 6;
    const slack = pref("jokers") && step === FULL ? room - at - 4 : 0;
    const jokerCount = slack >= JOKER_SIZE.w + 4 ? Math.min(JOKERS.length, Math.floor((slack + JOKER_GAP) / (JOKER_SIZE.w + JOKER_GAP))) : 0;
    const busyCount = ags.filter((a) => a.status === "working").length;
    const jokerList = Array.from({ length: jokerCount }, (_, i) => JOKERS[(this.jokerOffset + i) % JOKERS.length]);
    const jokerTray =
      jokerCount > 0
        ? h_flex()
            .id("hand-jokers")
            .flex_none()
            .h_full()
            .items_start()
            .gap(JOKER_GAP)
            .px(2)
            .children(jokerList.map((j) => this.jokerCard(j, busyCount, this.T.tabs.length)))
        : null;

    return h_flex()
      .id("vw-hand")
      .size_full()
      .items_start()
      .pl(10)
      .pr(8)
      .gap(8)
      .font_family(PX)
      .text_size(11)
      .line_height("13px")
      .on_size_change((size, cx) => {
        if (this.size?.width !== size.width) {
          this.size = size;
          cx.notify();
        }
      })
      .on_window_mouse_move((e, cx) => this.dragMove(e, cx))
      .on_window_mouse_up("left", (e, cx) => this.dragUp(e, cx))
      .child(
        div()
          .id("hand-chip")
          .relative()
          .flex_none()
          .w(62)
          .h(64)
          .top(this.hotChip && !menuOpen ? -2 : 0)
          .spring("top", { response: 180, damping: 0.55 })
          .cursor_pointer()
          // Jimbo looks up, laughs, and flips the Plaza chip once in a while (chip-jimbo-flip.png).
          // Its shadow is drawn into the reel, so it narrows as it turns. Pressed (the menu is open),
          // or with moving pictures off, it is the still Jimbo chip on a plain shadow.
          .when(still, (el) => el.child(div().absolute().top(menuOpen ? 10 : 11).left(6).w(50).h(50).rounded(25).bg(C.shadow)))
          .child(
            still
              ? image(ICON.chip)
                  .absolute()
                  .top(menuOpen ? 9 : 7)
                  .left(6)
                  .w(50)
                  .h(50)
              : div()
                  .absolute()
                  .top(7 - CHIP_FLIP.hop)
                  .left(6)
                  .child(this.chip),
          )
          .on_hover((hovered, cx) => {
            if (hovered === this.hotChip) return;
            this.hotChip = hovered;
            cx.notify();
          })
          .tooltip(`Vapor Plaza menu: new tabs and spaces, wallpaper, decks, colours ${shortcut("vaporwave.start")}`.trim())
          .on_mouse_down("left", (e, cx) => {
            cx.stop_propagation();
            this.toggleMenu(e.bounds ?? null);
          }),
      )
      .child(div().relative().flex_1().min_w(0).h_full().overflow_hidden().children(pieces))
      .when(Boolean(jokerTray), (el) => el.child(jokerTray))
      .child(h_flex().flex_none().h_full().items_start().gap(8).children(right));
  }
}

export { HAND_H };
