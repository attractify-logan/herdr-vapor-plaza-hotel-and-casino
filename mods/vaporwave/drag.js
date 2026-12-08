// A card in the air: what you hold while dragging a card out of the hand.
//
// The hand opens this over the whole window when a press on a card starts to
// move, with props { tab, card: { label, index, suit, brand, w }, from (the
// card's corner), grab (where on the card the pointer is), pt (the pointer) },
// all in window px. It follows the pointer, shows where the card would lie on
// the table, and on release lays it there (table.js) or flies it back. Where
// it lies goes by the card under the pointer: over its left or right part,
// beside it; over its top or bottom part, above or below it.

import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { props, closeOverlay } from "herdr";
import { C, PX, HAND_H, unzoom, zoom, viewport, suitIcon, signText } from "./kit.js";
import { table, activeTab, layTab, layBase, dropPlace, TABLE_MAX, TABLE_GAP, TABLE_PAD } from "./table.js";

const ART = { w: 124, h: 48 };
const CARD_H = 74;

export default class Drag {
  init(p, _cx) {
    this.p = p ?? props() ?? {};
    this.pt = this.p.pt ?? { x: 0, y: 0 };
    this.end = null; // { x, y } window px: where the card is flying to, once let go
  }

  /** Where the card would lie if let go now: { cols, rect } | { full, tight } | { alone } | null (back to the hand). */
  zone() {
    const v = viewport();
    if (!v) return null;
    const z = zoom();
    if (this.pt.y < HAND_H * z) return null;
    const area = { x: TABLE_PAD[1] * z, y: (HAND_H + TABLE_PAD[0]) * z, width: v.width - 2 * TABLE_PAD[1] * z, height: v.height - (HAND_H + 2 * TABLE_PAD[0]) * z };
    const T = table();
    const cur = activeTab();
    const me = this.p.tab;
    // Among the cards on the table when they are showing, else beside the one card that is.
    const base = T.tabs.includes(cur) || (cur && cur !== me) ? layBase(me, true) : [];
    // The one card that is showing: there is nothing to lay it beside.
    if (!base.length) return { alone: true };
    if (base.flat().length >= TABLE_MAX) return { full: true };
    const place = dropPlace(this.pt, base, me, area, TABLE_GAP * z);
    // Three columns already, and three cards in this one.
    return place ?? { full: true, tight: true };
  }

  finish(cx) {
    if (this.end) return;
    const zn = this.zone();
    const id = this.p.overlay ?? props()?.overlay;
    if (zn?.rect && layTab(this.p.tab, { cols: zn.cols })) {
      this.end = { x: zn.rect.x + 10 * zoom(), y: zn.rect.y + 6 * zoom(), gone: true };
    } else this.end = { x: this.p.from?.x ?? this.pt.x, y: this.p.from?.y ?? 0 };
    cx.notify();
    cx.timer.after(this.end.gone ? 190 : 240, () => closeOverlay(id));
  }

  render(_cx) {
    const c = this.p.card ?? {};
    const w = c.w ?? 112;
    const inner = w - 10;
    const artH = Math.round((inner * ART.h) / ART.w);
    const zn = this.end ? null : this.zone();
    const grab = this.p.grab ?? { dx: w / 2, dy: 20 };
    const at = this.end ?? { x: this.pt.x - grab.dx, y: this.pt.y - grab.dy };
    const r = zn?.rect;
    const note = zn?.tight ? "No room just here: try beside another card" : zn?.full ? "The table is full (six cards)" : zn?.alone ? "Already showing. Drag another card down to lay it beside this one." : null;

    const card = div()
      .id("vw-drag-card")
      .absolute()
      .left(unzoom(at.x))
      .top(unzoom(at.y))
      .w(w)
      .h(CARD_H + 7)
      // It trails the pointer a little, and flies when let go.
      .spring("left", { response: this.end ? 230 : 70, damping: this.end ? 0.72 : 1 })
      .spring("top", { response: this.end ? 230 : 70, damping: this.end ? 0.72 : 1 })
      .when(Boolean(this.end?.gone), (el) => el.opacity(0).transition("opacity", { duration: 170, easing: "ease-in" }))
      // Lifted: its shadow falls further away.
      .child(div().absolute().top(7).left(6).right(-6).bottom(0).rounded(8).bg(C.shadow))
      .child(
        v_flex()
          .absolute()
          .top(0)
          .left(0)
          .right(0)
          .bottom(7)
          .rounded(8)
          .bg(C.yellow)
          .border(1)
          .border_color(C.ink)
          .px(4)
          .pt(4)
          .pb(2)
          .child(
            div()
              .relative()
              .flex_1()
              .min_h(0)
              .overflow_hidden()
              .rounded(3)
              .border(1)
              .border_color(C.ink)
              .bg(c.brand?.top ?? C.cream)
              .when(Boolean(c.brand?.img), (el) => el.child(image(c.brand.img).absolute().bottom(0).left(0).w(inner).h(artH)))
              .when(Boolean(c.brand?.label), (el) =>
                el.child(div().absolute().bottom(3).left(0).right(0).px(3).truncate().text_center().text_size(11).line_height("12px").font_weight(700).text_color(C.ink).child(c.brand.label)),
              ),
          )
          .child(
            h_flex()
              .flex_none()
              .h(19)
              .gap(4)
              .items_center()
              .child(
                h_flex()
                  .flex_none()
                  .gap(1)
                  .items_center()
                  .child(div().font_weight(700).text_color(c.suit?.color ?? C.ink).child(String(c.index ?? "")))
                  .when(Boolean(c.suit), (el) => el.child(suitIcon(c.suit, 9))),
              )
              .child(div().flex_1().min_w(0).truncate().font_weight(700).text_color(C.ink).child(c.label ?? "")),
          ),
      );

    return (
      div()
        .id("vw-drag")
        .relative()
        .size_full()
        .font_family(PX)
        .text_size(11)
        .line_height("13px")
        .on_window_mouse_move((e, cx) => {
          if (this.end) return;
          this.pt = e.position;
          // Let go outside the window: no release reaches us.
          if (e.pressed_button !== "left") return this.finish(cx);
          cx.notify();
        })
        .on_window_mouse_up("left", (e, cx) => {
          if (!this.end && e.position) this.pt = e.position;
          this.finish(cx);
        })
        // The place it would take: the table's own dashed outline, in sign yellow.
        .when(Boolean(r), (el) =>
          el.child(
            div()
              .absolute()
              .left(unzoom(r.x))
              .top(unzoom(r.y))
              .w(unzoom(r.width))
              .h(unzoom(r.height))
              .rounded(9)
              .border(3)
              .border_dashed()
              .border_color(C.yellow)
              .bg("#ffd21f38")
              .flex()
              // Its sign sits at the top, clear of the card in your hand.
              .items_start()
              .justify_center()
              .pt(22)
              .child(
                v_flex()
                  .items_center()
                  .gap(4)
                  .px(14)
                  .py(8)
                  .rounded(8)
                  .bg("#1b1638d0")
                  .child(signText("LAY IT HERE", 17, { color: C.yellow, shadow: C.ink }))
                  .child(div().max_w(220).truncate().text_color(C.cream).child(`${c.label ?? "This card"} stays its own tab`)),
              ),
          ),
        )
        .child(card)
        .when(Boolean(note), (el) =>
          el.child(
            div()
              .absolute()
              .left(unzoom(at.x))
              .top(unzoom(at.y) + CARD_H + 12)
              .px(7)
              .py(3)
              .rounded(5)
              .bg(C.ink)
              .text_color(C.cream)
              .whitespace_nowrap()
              .child(note),
          ),
        )
    );
  }
}
