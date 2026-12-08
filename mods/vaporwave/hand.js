// The hand: every tab on every machine as one card, hanging from the top edge
// of the window. It is the only bar this layout has.
//
//   chip      the one menu: new things, agents, wallpaper, colours, view
//   decks     a deck per space, in Herdr's order; its suit marks its cards
//   cards     a card per tab: its number and suit, its name, what its agent
//             is doing and for how long, and its program's brand
//             - hangs LOWEST, glowing pink, when its agent needs you
//             - hangs a little low, with a green tick, when it has finished
//             - is yellow when it is the one showing
//             - has a yellow foot when it is laid on the table beside others
//             click to show it; right-click for its menu; drag it down onto
//             the table to lay it beside what is showing (table.js)
//   +         deals a new tab into the shown space
//   right     a sale sticker counting who needs you (click: go to the next
//             one), Claude's and Codex's plan usage as Plaza Points, the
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
  programIcon, tabLabel, leadProgram, agentName, withStatus, openMenu, closeMenus, shortcut, pref, spaceItems, newSpaceItems, perform, openSheet, askCloseTab,
} from "./kit.js";
import { refreshUsage, usageIcons, usageItems, topPct } from "./usage.js";
import { table, tableFromLayout, tableSig, setTable, showTable, layTab, pickUp, clearTable, tabTerminals, tabOfTerminal, selectTab, TABLE_MAX } from "./table.js";

// How far a card hangs down, by what its agent wants.
const DROP = { blocked: 84, done: 68, rest: 58 };
// A card laid on the table hangs this much lower, on a yellow foot.
const FOOT = 5;
// How far a press on a card moves before it is a drag (design px).
const DRAG_START = 6;
// A card's width: as wide as max when there's room, never under tight; under min the
// other spaces fold into their decks. good: the width decks give way for.
const CARD = { min: 84, tight: 64, good: 112, urgent: 108, max: 134, gap: 6 };
const DECK_MIN = 58;
/** A deck is as wide as its space's name needs, within reason. */
const deckW = (s) => Math.max(DECK_MIN, Math.min(108, 22 + Math.round(String(s.name ?? "").length * 6.6)));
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

/** The wallpapers: a picture each (img/<name>.jpg). */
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

  /** A press on a card has moved: past DRAG_START it becomes a card in the air (drag.js). */
  dragMove(e, cx) {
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
      setShared("vw.drag", null);
      cx.notify?.();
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
      { label: "Wallpaper", sub: WALLPAPERS.map(([name, label]) => ({ label, checked: paper.endsWith(`/${name}.jpg`), act: { look: { background: { image: `${A}/img/${name}.jpg`, fit: "cover" } } } })) },
      { label: "Terminal Colours", sub: PROFILES.map(([name, label, own]) => ({ label, checked: theme === name, act: profileAct(name, own) })) },
      {
        label: "View",
        sub: [
          { label: "Full Screen", act: { fullscreen: true } },
          { sep: true },
          ...GLASS.map(([label, v]) => ({ label, checked: Math.abs(glass - v) < 0.04, act: { look: { terminal_opacity: v } } })),
          { sep: true },
          { label: "Japanese on the Signs", checked: pref("kana"), act: { pref: ["kana", !pref("kana")] } },
          { label: "Plaza Points (Plan Usage)", checked: pref("usage"), act: { pref: ["usage", !pref("usage")] } },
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
  card(s, t, w, f, ctx) {
    const here = s.active && t.active;
    const suit = suitOf(s);
    const label = tabLabel(s.id, t);
    const st = f.status;
    const laid = this.T.tabs.includes(t.id);
    const h = (DROP[st] ?? DROP.rest) + (laid ? FOOT : 0);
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
    const inner = w - 10;
    // The picture is as wide as the card; its bottom strip (the wordmark) is what a resting card shows.
    const artH = Math.round((inner * ART.h) / ART.w);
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
        image(brand.img)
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
      .when(Boolean(st) && st !== "idle", (el) => el.child(statusMark(st, { size: 11, still: true })));
    const line = div()
      .flex_none()
      .h(13)
      .truncate()
      .text_color(st === "blocked" ? "#c8104f" : st === "done" ? "#0d7f63" : C.inkDim)
      .when(st === "blocked" || st === "done", (el) => el.font_weight(700))
      .child(sub);
    const face = v_flex()
      .id(`card-f-${t.id}`)
      .absolute()
      .top(0)
      .left(0)
      .right(0)
      .bottom(3)
      .rounded_b(8)
      .bg(here ? C.yellow : C.cream)
      .border(1)
      .border_color(C.ink)
      .px(4)
      .pb(laid ? 2 + FOOT : 2)
      .hover((x) => x.bg(here ? C.yellowHi : C.creamHi))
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
    return (
      div()
        .id(`card-${t.id}`)
        .relative()
        .flex_none()
        .w(w)
        .h(h + 3)
        // A card drops, and goes back up, on a spring.
        .spring("height", { response: 340, damping: 0.6 })
        .child(
          glow
            ? div().absolute().top(0).left(-3).right(-3).bottom(0).rounded_b(11).bg(C.need).loop("opacity", { from: 0.3, to: 1, period: 1200 })
            : div().absolute().top(3).left(0).right(0).bottom(0).rounded_b(8).bg(C.shadow),
        )
        .child(face)
        .tooltip(
          `${label} — ${f.program?.name ?? "shell"} in ${where}${st ? ` · ${STATUS_WORD[st]}` : ""}${f.stuck ? " (a helper is stuck)" : ""}${level !== undefined ? ` · context ${Math.round(level)}% full` : ""}${laid ? " · on the table" : " · drag it down to lay it beside what's showing"}`,
        )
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

  /** A space's deck: its suit and name on a card back. Click to go there; its menu holds every tab. */
  deck(s, w, folded, away) {
    const suit = suitOf(s);
    const ink = s.active ? C.yellow : C.cream;
    const tabs = s.tabs.length;
    const menu = (e) => {
      closeMenus();
      openMenu(spaceItems(s), e.bounds ? { below: e.bounds } : { x: e.position.x, y: e.position.y }, { owner: `deck-${s.id}` });
    };
    return div()
      .id(`deck-${s.id}`)
      .relative()
      .flex_none()
      .w(w)
      .h(50 + 3)
      .child(div().absolute().top(3).left(0).right(0).bottom(0).rounded_b(8).bg(C.shadow))
      // A second card back peeks out below: a deck, not a card.
      .when(folded || away > 0, (el) => el.child(div().absolute().top(0).left(3).right(3).bottom(0).rounded_b(8).bg(C.cobaltLo).border(1).border_color(C.ink)))
      .child(
        v_flex()
          .id(`deck-f-${s.id}`)
          .absolute()
          .top(0)
          .left(0)
          .right(0)
          .bottom(3)
          .rounded_b(8)
          .bg(C.cobalt)
          .border(1)
          .border_color(C.ink)
          .hover((x) => x.bg("#2c55f0"))
          .child(div().absolute().top(0).left(3).right(3).bottom(3).rounded_b(5).border_l(1).border_r(1).border_b(1).border_color(s.active ? C.yellow : "#f6eed970"))
          .child(div().flex_1())
          .child(
            h_flex()
              .flex_none()
              .justify_center()
              .items_center()
              .gap(3)
              .child(suitIcon(suit, 11, ink))
              .child(div().font_weight(700).text_color(ink).child(String(tabs))),
          )
          .child(div().flex_none().h(15).px(6).truncate().text_center().text_color(ink).when(s.active, (el) => el.font_weight(700)).child(s.name))
          .child(div().h(5)),
      )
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
    return div()
      .id(`hand-sticker-${word}`)
      .relative()
      .flex_none()
      .w(66)
      .h(68)
      .mt(3)
      .cursor_pointer()
      .child(svg(ICON.burst).absolute().top(3).left(1).w(64).h(64).text_color(C.shadow))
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
      .tooltip(tip)
      .on_mouse_down("left", (_e, cx) => {
        cx.stop_propagation();
        perform(act);
      });
  }

  /** Plan usage as a loyalty card: what's left of each service's tightest limit. */
  points(u) {
    const rows = [
      ["claude", u?.claude],
      ["codex", u?.codex],
    ]
      .map(([key, s]) => {
        const used = topPct(s);
        if (used === null) return null;
        const left = Math.max(0, Math.round(100 - used));
        const icon = usageIcons()[key];
        return h_flex()
          .flex_none()
          .h(13)
          .gap(4)
          .items_center()
          .child(icon ? programIcon(icon, 11) : div().w(11))
          .child(gauge(left, 44, 7, { left: true }))
          .child(div().text_color(C.ink).child(`${left}%`));
      })
      .filter(Boolean);
    if (!rows.length) return null;
    return div()
      .id("hand-points")
      .relative()
      .flex_none()
      .w(112)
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
          .px(7)
          .pt(3)
          .gap(1)
          .child(div().flex_none().whitespace_nowrap().font_weight(700).text_color(C.cobalt).child("PLAZA POINTS"))
          .children(rows),
      )
      .tooltip("What is left of your Claude and Codex plan limits. Click for details.")
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        closeMenus();
        openMenu(usageItems(), e.bounds ? { below: e.bounds } : { x: e.position.x, y: e.position.y }, { owner: "usage" });
      });
  }

  render(_cx) {
    // "Check Now" in the usage menu sets a stamp; the hand is the one that asks.
    const ask = shared("vw.usage.ask") ?? 0;
    if (ask !== this.asked) {
      this.asked = ask;
      refreshUsage(true);
    }
    const all = spaces();
    this.T = this.syncTable(all);
    const ags = agents();
    const listed = new Map(ags.map((a) => [a.address, a]));
    const terms = ags.length ? terminals() ?? [] : [];
    const ctx = contextLevels();
    const active = all.find((s) => s.active);
    askKnown(active?.machine ?? null);
    const menuOpen = shared("vw.menu")?.owner === "start" && Boolean(shared("vw.menu")?.id);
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
    const points = u ? this.points(u) : null;
    if (points) right.push(points);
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
    const rightW = (need > 0 || done > 0 ? 66 + 8 : 0) + (points ? 112 + 8 : 0) + 74 + 8 + 60;

    // What fits. Every space fanned out if there's room; else only the shown one, and
    // from the others just the cards that want you.
    const W = this.size ? unzoom(this.size.width) : viewport() ? unzoom(viewport().width) : 1400;
    const room = Math.max(200, W - 10 - 62 - 8 - rightW - 8 - 8);
    const groups = all.map((s) => {
      const tabs = s.tabs.filter((t) => !t.settled || (s.active && t.active));
      return { s, tabs: tabs.map((t) => ({ t, f: this.facts(s, t, ags, listed, terms) })), away: s.tabs.length - tabs.length };
    });
    // Cards come first: decks give up their names' width before a card gets narrow, and a
    // card that needs you always keeps room for its line.
    const want = new Map(groups.map((g) => [g.s.id, deckW(g.s)]));
    const count = () => groups.reduce((sum, g) => sum + g.tabs.length, 0);
    const urgent = () => groups.reduce((sum, g) => sum + g.tabs.filter((x) => x.f.status === "blocked").length, 0);
    const fit = () => {
      const n = count();
      const nb = urgent();
      const other = groups.length * CARD.gap + Math.max(0, groups.length - 1) * 8 + PLUS_W + CARD.gap + n * CARD.gap;
      const extra = groups.reduce((sum, g) => sum + want.get(g.s.id) - DECK_MIN, 0);
      const spare = room - other - groups.length * DECK_MIN - n * CARD.good;
      const k = extra > 0 ? Math.max(0, Math.min(1, spare / extra)) : 0;
      const left = room - other - groups.length * DECK_MIN - Math.round(extra * k);
      let cw = n ? Math.floor(left / n) : CARD.max;
      // Too tight for everyone: the ones that need you keep CARD.urgent, the rest share what's left.
      if (cw < CARD.urgent && nb && n > nb) cw = Math.floor((left - nb * CARD.urgent) / (n - nb));
      return { cw, k };
    };
    let { cw, k } = fit();
    // Not enough room: other spaces fold into their decks one at a time, the quiet ones
    // first, then from the right. A card that needs you, or has finished, stays dealt.
    const wants = (x) => x.f.status === "blocked" || x.f.status === "done" || this.T.tabs.includes(x.t.id);
    const busy = (g) => g.tabs.some((x) => x.f.status === "working");
    const folded = new Set();
    const order = groups.filter((g) => !g.s.active).sort((p, q) => Number(busy(p)) - Number(busy(q)) || q.s.index - p.s.index);
    const dealt = new Map();
    for (const g of order) {
      if (cw >= CARD.min) break;
      if (!g.tabs.some((x) => !wants(x))) continue;
      dealt.set(g, g.tabs);
      g.tabs = g.tabs.filter(wants);
      folded.add(g.s.id);
      ({ cw, k } = fit());
    }
    // Folding a big space can leave room a smaller one could use: deal back what still fits.
    for (const [g, tabs] of [...dealt].reverse()) {
      const kept = g.tabs;
      g.tabs = tabs;
      const f = fit();
      if (f.cw >= CARD.min) {
        folded.delete(g.s.id);
        ({ cw, k } = f);
      } else g.tabs = kept;
    }
    cw = Math.max(CARD.tight, Math.min(CARD.max, cw));
    const dw = (s) => DECK_MIN + Math.round((want.get(s.id) - DECK_MIN) * k);

    const pieces = [];
    groups.forEach((g, i) => {
      if (i > 0) pieces.push(div().flex_none().w(2));
      pieces.push(this.deck(g.s, dw(g.s), folded.has(g.s.id), g.away));
      for (const x of g.tabs) pieces.push(this.card(g.s, x.t, x.f.status === "blocked" ? Math.max(cw, CARD.urgent) : cw, x.f, ctx));
      if (g.s.active) pieces.push(this.plus());
    });
    if (!active && !all.length) pieces.push(this.plus());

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
          .h(60)
          .cursor_pointer()
          .child(div().absolute().top(9).left(6).w(50).h(50).rounded(25).bg(C.shadow))
          .child(
            image(ICON.chip)
              .absolute()
              .top(menuOpen ? 8 : 5)
              .left(6)
              .w(50)
              .h(50),
          )
          .tooltip(`The menu: new tabs and spaces, wallpaper, colours ${shortcut("vaporwave.start")}`.trim())
          .on_mouse_down("left", (e, cx) => {
            cx.stop_propagation();
            this.toggleMenu(e.bounds ?? null);
          }),
      )
      .child(h_flex().flex_1().min_w(0).h_full().items_start().gap(CARD.gap).overflow_hidden().children(pieces))
      .child(h_flex().flex_none().h_full().items_start().gap(8).children(right));
  }
}

export { HAND_H };
