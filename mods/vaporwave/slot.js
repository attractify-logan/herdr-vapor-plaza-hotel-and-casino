// The top edge of a card laid on the table beside others (table.js). It says
// which card this is, the way its card in the hand does: its tab's number and
// suit, its name, what runs in it, how full the agent's context is, and its
// status light. Two keys: fill the table with it (or back), and pick it up.
// The one with the keyboard is sign yellow, as its frame is.

import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, spaces, props, window as appWindow } from "herdr";
import { C, PX, GLYPH, STATUS_WORD, capButton, statusMark, contextLevels, gauge, suitOf, suitIcon, tabLabel } from "./kit.js";
import { paneTitle } from "./pane.js";
import { table, pickUp, zoomTab, selectTab } from "./table.js";

export default class SlotCaption {
  render(_cx) {
    const id = props()?.tab;
    const s = spaces().find((x) => x.tabs.some((t) => t.id === id));
    const t = s?.tabs.find((x) => x.id === id);
    const mine = panes().filter((p) => p.tab === id && p.terminal);
    const lead = mine.find((p) => p.status && p.status !== "idle") ?? mine[0];
    const T = table();
    const zoomed = T.zoom === id;
    const on = Boolean(s?.active && t?.active) && appWindow()?.active !== false;
    const suit = s ? suitOf(s) : null;
    const ctx = lead?.terminal ? contextLevels().get(lead.terminal) : undefined;
    const st = t?.status ?? lead?.status ?? null;
    const right = [];
    if (ctx !== undefined) right.push(div().id(`sc-ctx-${id}`).child(gauge(ctx, 34, 8)).tooltip(`Context ${Math.round(ctx)}% full`));
    if (st && st !== "idle") right.push(div().id(`sc-st-${id}`).child(statusMark(st)).tooltip(STATUS_WORD[st] ?? ""));
    right.push(
      capButton(`sc-z-${id}`, zoomed ? GLYPH.restore : GLYPH.max, () => zoomTab(id), zoomed ? "Back to all the cards on the table" : "Fill the table with this card"),
      capButton(`sc-u-${id}`, GLYPH.up, () => pickUp(id), "Pick up: back to the hand (it keeps running)"),
    );
    return h_flex()
      .id(`sc-${id}`)
      .size_full()
      .rounded_t(9)
      .bg(on ? C.yellow : C.cream)
      .pl(8)
      .pr(6)
      // The frame below is 5 px of the same colour: sit a little low, to read as one edge.
      .pt(4)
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
      .child(div().flex_none().max_w(160).truncate().font_weight(700).text_color(C.ink).child(t && s ? tabLabel(s.id, t) : ""))
      .child(div().flex_1().min_w(0).truncate().text_color(C.inkDim).child(paneTitle(lead)))
      .children(right.map((el) => div().flex_none().child(el)))
      .on_click((e) => {
        if (e.click_count >= 2) zoomTab(id);
        else selectTab(id);
      });
  }
}
