// The table: cards laid side by side, and one above another.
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
//           their tabs (a slot is "slot-<tab id>"; its tab and its column are
//           in its top edge's props). It is a row of columns: a column is one
//           card, or up to three one above another.
// shared("vw.table") = { cols: [[tab ids, top to bottom], ...left to right],
// tabs: the same ids in one list, zoom: tab id | null, show: is the spread the
// one showing, sig, at: when we last wrote it } is the same thing for redraws.
//
// Where a card goes is the user's choice: dropped on the left or right part of
// a card it becomes a column beside it; on the top or bottom part it goes
// above or below it (dropPlace). Laid from a menu it takes a new column, or
// goes under the shortest one once there are three.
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

/** The most columns side by side, and the most cards in one. */
export const COLS_MAX = 3;
export const STACK_MAX = 3;

/** How cards lie when nobody placed them: three across, then a second row from the left. */
export function colsFor(tabs) {
  const cols = [];
  for (const id of tabs) addTo(cols, id);
  return cols;
}

/** Puts a card where the menu's "Lay on the Table" does: a new column on the right
 *  while there is room for one, else under the shortest column (the leftmost of them),
 *  so a fourth card starts a second row from the left. */
function addTo(cols, id) {
  if (cols.length < COLS_MAX) return void cols.push([id]);
  let best = 0;
  cols.forEach((c, i) => {
    if (c.length < cols[best].length) best = i;
  });
  cols[best].push(id);
}

/** Where each card lies in an area { x, y, width, height }: the sums the layout does. */
export function tableRects(cols, area, gap) {
  const w = (area.width - gap * (cols.length - 1)) / Math.max(1, cols.length);
  return cols.flatMap((c, ci) => {
    const h = (area.height - gap * (c.length - 1)) / Math.max(1, c.length);
    return c.map((id, ri) => ({ id, col: ci, row: ri, rect: { x: area.x + ci * (w + gap), y: area.y + ri * (h + gap), width: w, height: h } }));
  });
}

/**
 * Where a card let go at pt would lie among these cards: { cols (with it in), rect },
 * or null when there is no room there. The nearest edge of the card under the pointer
 * decides: left or right makes a column beside that card's column, top or bottom puts
 * it above or below that card.
 */
export function dropPlace(pt, cols, id, area, gap) {
  const cells = tableRects(cols, area, gap);
  if (!cells.length) return null;
  const mid = (r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  const inside = (r) => pt.x >= r.x && pt.x <= r.x + r.width && pt.y >= r.y && pt.y <= r.y + r.height;
  const far = (r) => (pt.x - mid(r).x) ** 2 + (pt.y - mid(r).y) ** 2;
  const over = cells.find((c) => inside(c.rect)) ?? cells.reduce((a, b) => (far(b.rect) < far(a.rect) ? b : a));
  const rx = (pt.x - over.rect.x) / over.rect.width - 0.5;
  const ry = (pt.y - over.rect.y) / over.rect.height - 0.5;
  const beside = rx < 0 ? "left" : "right";
  const stacked = ry < 0 ? "up" : "down";
  const canCol = cols.length < COLS_MAX;
  const canStack = cols[over.col].length < STACK_MAX;
  // No room the way the pointer says: the other way, if that has room.
  const how = Math.abs(rx) >= Math.abs(ry) ? (canCol ? beside : canStack ? stacked : null) : canStack ? stacked : canCol ? beside : null;
  if (!how) return null;
  const next = cols.map((c) => [...c]);
  if (how === "left") next.splice(over.col, 0, [id]);
  else if (how === "right") next.splice(over.col + 1, 0, [id]);
  else next[over.col].splice(over.row + (how === "down" ? 1 : 0), 0, id);
  return { cols: next, rect: tableRects(next, area, gap).find((c) => c.id === id).rect };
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
  const sp = find(l, "spread");
  const open = [];
  const terms = new Map();
  const colOf = new Map();
  const isSlot = (n) => n && typeof n === "object" && typeof n.id === "string" && n.id.startsWith("slot-");
  // The tab's own id is in its top edge's props: a node id can't carry a remote id's slash.
  const read = (n) => {
    const head = n.children?.[0]?.content?.props ?? {};
    const id = head.tab ?? n.id.slice(5);
    if (!n.hidden) open.push(id);
    const held = (c) => (c?.content?.terminal ? [c.content.terminal] : (c?.children ?? []).flatMap(held));
    terms.set(id, held(n).join(","));
    if (Number.isInteger(head.col)) colOf.set(id, head.col);
    return id;
  };
  const slots = (n) => (isSlot(n) ? [read(n)] : (n?.children ?? []).flatMap(slots));
  // How the cards lie, from the spread's own shape: a row of cards and columns of cards.
  // (A layout from before cards could be stacked is a column of rows: row r's card j is in column j.)
  let cols = [];
  if (sp?.type === "column") {
    const rows = (sp.children ?? []).map(slots);
    for (const r of rows) r.forEach((id, j) => (cols[j] ??= []).push(id));
  } else cols = (sp?.children ?? []).map(slots).filter((c) => c.length);
  // Each card's top edge says which column it is in; that still holds while one card
  // fills the table and the rest lie hidden in one row.
  const tabs = cols.flat();
  if (tabs.length && tabs.every((id) => colOf.has(id))) {
    const by = new Map();
    for (const id of tabs) by.set(colOf.get(id), [...(by.get(colOf.get(id)) ?? []), id]);
    cols = [...by.keys()].sort((a, b) => a - b).map((k) => by.get(k));
  }
  const list = cols.flat();
  return {
    tabs: list,
    cols,
    zoom: list.length > 1 && open.length === 1 ? open[0] : null,
    show: list.length > 0 && find(l, "table")?.active === "spread",
    sig: list.map((id) => `${id}:${terms.get(id) ?? ""}`).join("|"),
  };
}

/** The table: { tabs, cols, zoom, show, sig }. */
export function table() {
  const t = shared("vw.table");
  if (!t || !Array.isArray(t.tabs)) return tableFromLayout();
  if (Array.isArray(t.cols)) return t;
  // A note from before cards could be stacked: the layout knows how they lie.
  const L = tableFromLayout();
  return { ...t, cols: L.tabs.join() === t.tabs.join() ? L.cols : colsFor(t.tabs) };
}

// A slot: the card's top edge, then its tab's terminals, each in the frame a pane has.
// Herdr turns a terminal block's own border to its focus colour when it has the
// keyboard, so the frame is on the terminals and the top edge is the same colour.
const safe = (id) => String(id).replace(/[^A-Za-z0-9]/g, "_");

function slot(tabId, col, hidden, wide) {
  const terms = tabTerminals(tabId).map((term) => ({
    id: `slott-${safe(term)}`,
    type: "block",
    border: { width: 5, color: C.cream },
    focus: { border: { width: 5, color: C.yellow } },
    content: { terminal: term },
  }));
  return {
    id: `slot-${safe(tabId)}`,
    type: "column",
    radius: 9,
    ...(hidden ? { hidden: true } : {}),
    children: [
      { id: `sloth-${safe(tabId)}`, type: "block", size: { px: SLOT_HEAD }, content: { mod: "vaporwave", props: { role: "slot", tab: tabId, col } } },
      // A tab with several terminals: one above another, or side by side in a card that lies across the whole table.
      ...(wide && terms.length > 1 ? [{ id: `slotr-${safe(tabId)}`, type: "row", children: terms }] : terms),
    ],
  };
}

function spread(cols, zoom) {
  // One column of cards, one above another: each lies across the whole table.
  const wide = !zoom && cols.length === 1 && cols[0].length > 1;
  const one = (id, ci) => slot(id, ci, Boolean(zoom) && id !== zoom, wide);
  // Filling the table with one card: the others stay, hidden, in one row.
  if (zoom) return { id: "spread", type: "row", gap: TABLE_GAP, children: cols.flatMap((c, ci) => c.map((id) => one(id, ci))) };
  return {
    id: "spread",
    type: "row",
    gap: TABLE_GAP,
    children: cols.map((c, ci) => (c.length === 1 ? one(c[0], ci) : { id: `spread-c${ci}`, type: "column", gap: TABLE_GAP, children: c.map((id) => one(id, ci)) })),
  };
}

/** A list of cards as columns: as given when it is columns already; else the cards that
 *  are on the table stay where they lie and the new ones are added (addTo). */
function arrange(list) {
  if (list.some(Array.isArray)) return list.map((c) => [...c]);
  const want = new Set(list);
  const cols = table()
    .cols.map((c) => c.filter((id) => want.has(id)))
    .filter((c) => c.length);
  const have = new Set(cols.flat());
  for (const id of list)
    if (!have.has(id)) {
      addTo(cols, id);
      have.add(id);
    }
  return cols;
}

/**
 * Lays these tabs on the table (fewer than two: clears it). list: tab ids, or columns
 * of them ([[top to bottom], ...left to right]). o: { show, zoom }.
 * It rewrites the layout's table node and nothing else of the layout.
 */
export function setTable(list, o = {}) {
  const l = layout();
  if (!l || typeof l !== "object") return;
  // Each card once, only ones that have a terminal, no more than the table holds.
  const seen = new Set();
  let cols = arrange(list)
    .map((c) =>
      c.filter((id) => {
        if (seen.has(id) || seen.size >= TABLE_MAX || !tabTerminals(id).length) return false;
        seen.add(id);
        return true;
      }),
    )
    .filter((c) => c.length);
  if (seen.size < 2) cols = [];
  const tabs = cols.flat();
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
    children: [old ? main : solo, spread(cols, zoom)],
  };
  const swap = (n) => (!n || typeof n !== "object" ? n : n.id === (old ? "table" : "main") ? stack : n.children ? { ...n, children: n.children.map(swap) } : n);
  run("layout.set", { layout: swap(l) });
  run("layout.select", { stack: "table", child: stack.active });
  setShared("vw.table", { tabs, cols, zoom, show, sig: tableSig(tabs), at: Date.now() });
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
 * The cards a card would be laid among, as columns, without the card itself: the
 * table's, or just the card that is showing when that one isn't on the table and
 * beside is set (what dropping a card there means) or the table is empty.
 */
export function layBase(id, beside = false) {
  const t = table();
  const cur = activeTab();
  let base = t.cols;
  if (cur && cur !== id && !t.tabs.includes(cur) && (beside || !t.tabs.length)) base = [[cur]];
  return base.map((c) => c.filter((x) => x !== id)).filter((c) => c.length);
}

/**
 * Lays a card on the table. o: { cols: the whole arrangement with the card in it
 * (from dropPlace), beside: see layBase }. Without cols it goes where addTo puts it.
 * False when there is nothing to lay it beside, or the table is full.
 */
export function layTab(id, o = {}) {
  const base = layBase(id, Boolean(o.beside || o.cols));
  const n = base.flat().length;
  if (!n || n >= TABLE_MAX) return false;
  let cols = o.cols;
  if (!cols) {
    cols = base.map((c) => [...c]);
    addTo(cols, id);
  }
  if (!cols.flat().includes(id)) return false;
  setTable(cols, { show: true });
  selectTab(id);
  return true;
}

/** Takes a card off the table. What stays on the table stays on screen. */
export function pickUp(id) {
  const t = table();
  const i = t.tabs.indexOf(id);
  if (i < 0) return;
  const cols = t.cols.map((c) => c.filter((x) => x !== id)).filter((c) => c.length);
  const rest = cols.flat();
  if (activeTab() === id && rest.length) selectTab(rest[Math.min(i, rest.length - 1)]);
  setTable(cols, { show: t.show, zoom: t.zoom === id ? null : t.zoom });
}

/** Fills the table with one of its cards, or shows them all again. */
export function zoomTab(id) {
  const t = table();
  if (!t.tabs.includes(id)) return;
  setTable(t.cols, { show: true, zoom: t.zoom === id ? null : id });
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
