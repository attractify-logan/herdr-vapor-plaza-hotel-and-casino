// The top edge of a card on the table: every pane is a card you have played.
// Its tab's number and suit, then "program — folder (branch)", how full the
// agent's context is, its status light, and four keys: split right, split
// down, zoom, close. In a split, the card with the keyboard turns sign yellow
// (the layout turns its frame the same yellow).

import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, spaces, props, run, home, window as appWindow } from "herdr";
import { C, PX, GLYPH, STATUS_WORD, capButton, statusMark, contextLevels, gauge, base, suitOf, suitIcon } from "./kit.js";

export function paneTitle(p) {
  if (!p) return "";
  if (p.mod) return p.title || p.mod;
  const prog = p.program;
  const who = prog && !prog.shell ? prog.name : prog?.name ?? "shell";
  const where = base(p.cwd, home());
  return `${who}${where ? ` — ${where}` : ""}${p.branch ? ` (${p.branch})` : ""}`;
}

export default class PaneCaption {
  render(_cx) {
    const id = props()?.pane;
    const p = panes().find((x) => x.pane === id);
    const s = spaces().find((x) => x.tabs.some((t) => t.id === p?.tab));
    const t = s?.tabs.find((x) => x.id === p?.tab);
    // Yellow only says something in a split: a card alone on the table has the keyboard anyway.
    const split = (t?.panes ?? 1) > 1 && !p?.zoomed;
    const win = appWindow();
    const lone = (t?.panes ?? 1) <= 1 && !p?.zoomed;
    const on = split && Boolean(p?.focused) && win?.active !== false;
    const suit = s ? suitOf(s) : null;
    const ctx = p?.terminal ? contextLevels().get(p.terminal) : undefined;
    const right = [];
    if (ctx !== undefined) right.push(div().id(`pc-ctx-${id}`).child(gauge(ctx, 34, 8)).tooltip(`Context ${Math.round(ctx)}% full`));
    if (p?.status && p.status !== "idle") right.push(div().id(`pc-st-${id}`).child(statusMark(p.status)).tooltip(STATUS_WORD[p.status] ?? ""));
    right.push(
      capButton(`pc-r-${id}`, GLYPH.right, () => run("pane.split", { pane: id, direction: "right" }), "Split right"),
      capButton(`pc-d-${id}`, GLYPH.down, () => run("pane.split", { pane: id, direction: "down" }), "Split down"),
      // Alone in its tab there is nothing to fill, so the key grows the whole window instead.
      lone
        ? capButton(`pc-z-${id}`, win?.maximized ? GLYPH.restore : GLYPH.max, () => run("window.maximize"), win?.maximized ? "Back to the window's size" : "Maximize the window")
        : capButton(`pc-z-${id}`, p?.zoomed ? GLYPH.restore : GLYPH.max, () => run("pane.zoom", { pane: id }), p?.zoomed ? "Back to the split" : "Fill the tab"),
      capButton(`pc-x-${id}`, GLYPH.x, () => run("pane.close", { pane: id }), "Close this pane"),
    );
    return h_flex()
      .id(`pc-${id}`)
      .size_full()
      .bg(on ? C.yellow : C.cream)
      .pl(6)
      .pr(3)
      .pb(3)
      .gap(6)
      .items_center()
      .font_family(PX)
      .text_size(11)
      .line_height("13px")
      .when(Boolean(suit && t), (el) =>
        el.child(
          h_flex()
            .flex_none()
            .gap(1)
            .items_center()
            .child(div().font_weight(700).text_color(suit.color).child(String(t.index)))
            .child(suitIcon(suit, 10)),
        ),
      )
      .child(div().flex_1().min_w(0).truncate().font_weight(700).text_color(C.ink).child(paneTitle(p)))
      .children(right.map((el) => div().flex_none().child(el)))
      .on_click((e) => {
        if (e.click_count >= 2) run(lone ? "window.maximize" : "pane.zoom", lone ? {} : { pane: id });
        else run("pane.focus", { pane: id });
      });
  }
}
