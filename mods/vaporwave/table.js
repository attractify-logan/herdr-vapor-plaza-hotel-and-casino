// The table: cards laid side by side.
//
// A tab shows alone, as it arranges its own panes, unless its card is one of
// those laid on the table. Laid cards show together, each in its own frame
// with its own top edge, and each stays its own tab: its card stays in the
// hand, and picking it up changes nothing else about it.
//
// The layout holds the table, so it is still there after a restart. Its
// "table" node is a stack of two:
//   main    the shown tab (one card)
//   spread  a frame per laid card: the tabs' own terminals, shown outside
//           their tabs (a slot is "slot-<tab id>", its tab in its top edge's props)
// shared("vw.table") = { tabs: [tab ids, in reading order], zoom: tab id | null,
// show: is the spread the one showing, sig, at: when we last wrote it } is the
// same thing for redraws.
//
// One rule decides which shows: the spread, whenever the active tab is one of
// its cards. The hand keeps that true (Hand.syncTable), whatever changed the tab.

import { layout, run, spaces, panes, shared, setShared } from "herdr";
import { C, TABLE_ACTS } from "./kit.js";

export const TABLE_MAX = 6;
/** Between cards on the table, and around them (design px; the layout's own numbers). */
export const TABLE_GAP = 12;
export const TABLE_PAD = [10, 12];
/** The height of a laid card's top edge; the terminal's own frame carries on below it. */
export const SLOT_HEAD = 26;

const find = (n, id) => (!n || typeof n !== "object" ? null : n.id === id ? n : (n.children ?? []).map((c) => find(c, id)).find(Boolean) ?? null);

/** How n cards lie: how many in each row. */
export function rowsFor(n) {
  if (n <= 3) return [Math.max(1, n)];
  if (n === 4) return [2, 2];
  if (n === 5) return [3, 2];
  return [3, 3];
}

/** Where card i of n lies in an area { x, y, width, height }: the sums the layout does. */
export function cellRect(i, n, area, gap) {
  const rows = rowsFor(n);
  let r = 0;
  let c = i;
  while (r < rows.length - 1 && c >= rows[r]) {
    c -= rows[r];
    r += 1;
  }
  const h = (area.height - gap * (rows.length - 1)) / rows.length;
  const w = (area.width - gap * (rows[r] - 1)) / rows[r];
  return { x: area.x + c * (w + gap), y: area.y + r * (h + gap), width: w, height: h };
}

/** Which of n places a point is over. */
export function cellAt(pt, n, area) {
  const rows = rowsFor(n);
  const r = Math.max(0, Math.min(rows.length - 1, Math.floor(((pt.y - area.y) / area.height) * rows.length)));
  const c = Math.max(0, Math.min(rows[r] - 1, Math.floor(((pt.x - area.x) / area.width) * rows[r])));
  return rows.slice(0, r).reduce((a, b) => a + b, 0) + c;
}

/** A tab's terminals, in its own order. */
export function tabTerminals(tabId) {
  return panes()
    .filter((p) => p.tab === tabId && p.terminal)
    .map((p) => p.terminal);
}

/** The tab a terminal belongs to, or null. */
export function tabOfTerminal(terminal) {
  return terminal ? panes().find((p) => p.terminal === terminal)?.tab ?? null : null;
}

export function activeTab() {
  return (
    spaces()
      .find((s) => s.active)
      ?.tabs.find((t) => t.active)?.id ?? null
  );
}

export function selectTab(id) {
  const s = spaces().find((x) => x.tabs.some((t) => t.id === id));
  if (!s) return;
  if (!s.active) run("space.select", { id: s.id });
  run("tab.select", { id });
}

/** What the terminals of the laid tabs are now: a slot is rebuilt when this changes. */
export function tableSig(tabs) {
  return tabs.map((id) => `${id}:${tabTerminals(id).join(",")}`).join("|");
}

/** The table as the layout has it. */
export function tableFromLayout() {
  const l = layout();
  const tabs = [];
  const open = [];
  const terms = [];
  const walk = (n) => {
    if (!n || typeof n !== "object") return;
    if (typeof n.id === "string" && n.id.startsWith("slot-")) {
      // The tab's own id is in its top edge's props: a node id can't carry a remote id's slash.
      const id = n.children?.[0]?.content?.props?.tab ?? n.id.slice(5);
      tabs.push(id);
      if (!n.hidden) open.push(id);
      terms.push(`${id}:${(n.children ?? []).map((c) => c?.content?.terminal).filter(Boolean).join(",")}`);
    } else (n.children ?? []).forEach(walk);
  };
  walk(find(l, "spread"));
  return { tabs, zoom: tabs.length > 1 && open.length === 1 ? open[0] : null, show: tabs.length > 0 && find(l, "table")?.active === "spread", sig: terms.join("|") };
}

/** The table: { tabs, zoom, show, sig }. */
export function table() {
  const t = shared("vw.table");
  return t && Array.isArray(t.tabs) ? t : tableFromLayout();
}

// A slot: the card's top edge, then its tab's terminals, each in the frame a pane has.
// Herdr turns a terminal block's own border to its focus colour when it has the
// keyboard, so the frame is on the terminals and the top edge is the same colour.
const safe = (id) => String(id).replace(/[^A-Za-z0-9]/g, "_");

function slot(tabId, hidden) {
  return {
    id: `slot-${safe(tabId)}`,
    type: "column",
    radius: 9,
    ...(hidden ? { hidden: true } : {}),
    children: [
      { id: `sloth-${safe(tabId)}`, type: "block", size: { px: SLOT_HEAD }, content: { mod: "vaporwave", props: { role: "slot", tab: tabId } } },
      ...tabTerminals(tabId).map((term) => ({
        id: `slott-${safe(term)}`,
        type: "block",
        border: { width: 5, color: C.cream },
        focus: { border: { width: 5, color: C.yellow } },
        content: { terminal: term },
      })),
    ],
  };
}

function spread(tabs, zoom) {
  const slots = tabs.map((id) => slot(id, Boolean(zoom) && id !== zoom));
  // Filling the table with one card: the others stay in the row, hidden.
  const rows = zoom ? [tabs.length] : rowsFor(tabs.length);
  if (rows.length <= 1) return { id: "spread", type: "row", gap: TABLE_GAP, children: slots };
  let i = 0;
  return { id: "spread", type: "column", gap: TABLE_GAP, children: rows.map((n, r) => ({ id: `spread-r${r}`, type: "row", gap: TABLE_GAP, children: slots.slice(i, (i += n)) })) };
}

/**
 * Lays these tabs on the table (fewer than two: clears it). o: { show, zoom }.
 * It rewrites the layout's table node and nothing else of the layout.
 */
export function setTable(list, o = {}) {
  const l = layout();
  if (!l || typeof l !== "object") return;
  let tabs = [...new Set(list)].filter((id) => tabTerminals(id).length).slice(0, TABLE_MAX);
  if (tabs.length < 2) tabs = [];
  const zoom = o.zoom && tabs.includes(o.zoom) ? o.zoom : null;
  const show = tabs.length > 0 && Boolean(o.show);
  const old = find(l, "table");
  const main = find(l, "main");
  if (!main) return;
  // A layout from before the table has only "main", with the padding on it.
  const { padding, ...solo } = main;
  const stack = {
    id: "table",
    type: "stack",
    active: show ? "spread" : "main",
    padding: old?.padding ?? padding ?? TABLE_PAD,
    children: [old ? main : solo, spread(tabs, zoom)],
  };
  const swap = (n) => (!n || typeof n !== "object" ? n : n.id === (old ? "table" : "main") ? stack : n.children ? { ...n, children: n.children.map(swap) } : n);
  run("layout.set", { layout: swap(l) });
  run("layout.select", { stack: "table", child: stack.active });
  setShared("vw.table", { tabs, zoom, show, sig: tableSig(tabs), at: Date.now() });
}

/** Shows the spread, or the one card. */
export function showTable(show) {
  const t = table();
  if (!t.tabs.length && show) return;
  if (!find(layout(), "table")) return;
  run("layout.select", { stack: "table", child: show ? "spread" : "main" });
  setShared("vw.table", { ...t, show });
}

/**
 * Lays a card on the table. o: { at: its place among them (default: last),
 * beside: lay it next to the card that is showing, even when that one isn't
 * on the table (what dropping it there means) }. False when there is nothing
 * to lay it beside, or the table is full.
 */
export function layTab(id, o = {}) {
  const t = table();
  const cur = activeTab();
  let base = t.tabs;
  if (cur && cur !== id && !base.includes(cur) && (o.beside || !base.length)) base = [cur];
  base = base.filter((x) => x !== id);
  if (!base.length || base.length >= TABLE_MAX) return false;
  const at = o.at == null ? base.length : Math.max(0, Math.min(base.length, o.at));
  base.splice(at, 0, id);
  setTable(base, { show: true });
  selectTab(id);
  return true;
}

/** Takes a card off the table. What stays on the table stays on screen. */
export function pickUp(id) {
  const t = table();
  const i = t.tabs.indexOf(id);
  if (i < 0) return;
  const rest = t.tabs.filter((x) => x !== id);
  if (activeTab() === id && rest.length) selectTab(rest[Math.min(i, rest.length - 1)]);
  setTable(rest, { show: t.show, zoom: t.zoom === id ? null : t.zoom });
}

/** Fills the table with one of its cards, or shows them all again. */
export function zoomTab(id) {
  const t = table();
  if (!t.tabs.includes(id)) return;
  setTable(t.tabs, { show: true, zoom: t.zoom === id ? null : id });
  selectTab(id);
}

export function clearTable() {
  setTable([]);
}

// What a menu item does to the table (kit.js perform: { table: "clear" | ["lay" | "pick", tab id] }).
TABLE_ACTS.run = (a) => {
  if (a === "clear") return clearTable();
  if (a?.[0] === "lay") return layTab(a[1]);
  if (a?.[0] === "pick") return pickUp(a[1]);
};
