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
import { props, closeOverlay, run, setShared } from "herdr";
import { C, PX, HAND_H, unzoom, scaled, zoom, viewport, suitIcon, signText, slab, caption, pref } from "./kit.js";
import { table, activeTab, layTab, layBase, dropPlace, TABLE_MAX, TABLE_GAP, TABLE_PAD } from "./table.js";

const ART = { w: 124, h: 48 };
const CARD_H = 74;
// Canonical Balatro Joker card dimensions in the air (71x95).
const BP_W = 71;
const BP_H = 95;

export default class Drag {
  init(p, _cx) {
    this.p = p ?? props() ?? {};
    this.pt = this.p.pt ?? { x: 0, y: 0 };
    this.vel = { x: 0, y: 0 };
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

  /** Which tab card in the hand a copy Joker (Blueprint or Brainstorm) is hovering beside/over, or null. */
  copyTarget() {
    const slots = this.p.slots ?? [];
    if (!slots.length) return null;
    const px = unzoom(this.pt.x);
    const py = unzoom(this.pt.y);
    if (py > HAND_H + 64) return null;
    const direct = slots.find((s) => px >= s.x && px <= s.x + s.w);
    if (direct) return direct;
    const isBrainstorm = this.p.kind === "brainstorm";
    const toRight = () =>
      slots
        .filter((s) => s.x >= px - 8 && s.x - px <= 68)
        .sort((a, b) => a.x - b.x)[0];
    const toLeft = () =>
      slots
        .filter((s) => px >= s.x + s.w && px - (s.x + s.w) <= 68)
        .sort((a, b) => (px - (a.x + a.w)) - (px - (b.x + b.w)))[0];
    // Blueprint glances right (prefers card to its right); Brainstorm glances left (prefers card to its left).
    return (isBrainstorm ? toLeft() ?? toRight() : toRight() ?? toLeft()) ?? null;
  }

  finish(cx) {
    if (this.end) return;
    const id = this.p.overlay ?? props()?.overlay;
    if (this.p.kind === "blueprint" || this.p.kind === "brainstorm") {
      const isBrainstorm = this.p.kind === "brainstorm";
      const target = this.copyTarget();
      if (target) {
        const args = { space: target.space };
        if (target.folder) args.folder = target.folder;
        if (target.argv?.length) args.argv = target.argv;
        // Hand watches vw.pendingCopy and moves the freshly dealt tab to the right (Blueprint)
        // or left (Brainstorm) of the copied card — and lays it on that side if target is on the table.
        setShared("vw.pendingCopy", {
          space: target.space,
          targetTab: target.tab,
          index: isBrainstorm ? Math.max(1, target.index ?? 1) : (target.index ?? 1) + 1,
          side: isBrainstorm ? "left" : "right",
          at: Date.now(),
        });
        run("tab.new", args);
        setShared("vw.drag", { joker: this.p.kind, copied: true });
      }
      this.end = { x: this.p.from?.x ?? this.pt.x, y: this.p.from?.y ?? 4, copied: Boolean(target) };
      cx.notify();
      cx.timer.after(220, () => closeOverlay(id));
      return;
    }
    const zn = this.zone();
    if (zn?.rect && layTab(this.p.tab, { cols: zn.cols })) {
      this.end = { x: zn.rect.x + 10 * zoom(), y: zn.rect.y + 6 * zoom(), gone: true };
    } else this.end = { x: this.p.from?.x ?? this.pt.x, y: this.p.from?.y ?? 0 };
    cx.notify();
    cx.timer.after(this.end.gone ? 190 : 240, () => closeOverlay(id));
  }

  renderCopyJoker() {
    const isBrainstorm = this.p.kind === "brainstorm";
    const j = this.p.joker ?? {};
    const target = this.end ? null : this.copyTarget();
    const grab = this.p.grab ?? { dx: scaled(BP_W / 2), dy: scaled(BP_H / 2) };
    const at = this.end ?? { x: this.pt.x - grab.dx, y: this.pt.y - grab.dy };
    const shX = this.end ? 2 : Math.max(-2, Math.min(16, Math.round(7 - this.vel.x * 0.45)));
    const shY = this.end ? 3 : Math.max(5, Math.min(16, Math.round(9 - this.vel.y * 0.25)));
    const v = viewport();
    const winW = v ? unzoom(v.width) : 1400;

    const card = div()
      .id(`vw-${this.p.kind}-drag-card`)
      .absolute()
      .left(unzoom(at.x))
      .top(unzoom(at.y))
      .w(BP_W)
      .h(BP_H + 10)
      .spring("left", { response: this.end ? 200 : 58, damping: this.end ? 0.66 : 0.76 })
      .spring("top", { response: this.end ? 200 : 58, damping: this.end ? 0.66 : 0.76 })
      .child(
        div()
          .id(`vw-${this.p.kind}-drag-shadow`)
          .absolute()
          .top(shY)
          .left(shX)
          .w(BP_W)
          .h(BP_H)
          .rounded(6)
          .bg(C.shadow)
          .spring("left", { response: 140, damping: 0.75 })
          .spring("top", { response: 140, damping: 0.75 }),
      )
      .child(image(j.img).absolute().top(0).left(0).w(BP_W).h(BP_H))
      // Arrow badge on the edge matching each Joker's Balatro gaze (Blueprint → right, Brainstorm ← left).
      .when(Boolean(target), (el) =>
        el.child(
          div()
            .absolute()
            .top(34)
            .when(isBrainstorm, (x) => x.left(-14))
            .when(!isBrainstorm, (x) => x.right(-14))
            .px(5)
            .py(2)
            .rounded(5)
            .bg(isBrainstorm ? C.tomato : C.yellow)
            .border(1)
            .border_color(C.ink)
            .font_weight(700)
            .text_size(12)
            .text_color(isBrainstorm ? "#ffffff" : C.ink)
            .child(isBrainstorm ? "←" : "→"),
        ),
      );

    const pillW = 252;
    const pillX = target ? Math.max(10, Math.min(winW - pillW - 10, Math.round(target.x + target.fullW / 2 - pillW / 2))) : 0;
    const targetName = target ? String(target.agentName ?? "Agent") : "";
    const capTitle = isBrainstorm
      ? pref("kana")
        ? "BRAINSTORM  コピー"
        : "BRAINSTORM COPY"
      : pref("kana")
        ? "BLUEPRINT  コピー"
        : "BLUEPRINT COPY";
    const infoCol = v_flex()
      .flex_1()
      .min_w(0)
      .gap(2)
      .child(div().truncate().font_weight(700).text_size(12).text_color(C.ink).child(`New ${targetName}`))
      .child(
        h_flex()
          .gap(4)
          .items_center()
          .when(Boolean(target?.suit), (x) => x.child(suitIcon(target.suit, 9)))
          .child(
            div()
              .flex_1()
              .min_w(0)
              .truncate()
              .text_color(C.inkDim)
              .child(`Deal ${isBrainstorm ? "left" : "right"} in ${target?.spaceName ?? ""}`),
          ),
      );
    const thumb = image(j.img).flex_none().w(24).h(32);
    const arrow = div()
      .flex_none()
      .font_weight(700)
      .text_size(13)
      .text_color(isBrainstorm ? C.tomato : C.cobalt)
      .child(isBrainstorm ? "←" : "→");

    return div()
      .id("vw-drag")
      .relative()
      .size_full()
      .font_family(PX)
      .text_size(11)
      .line_height("13px")
      .on_window_mouse_move((e, cx) => {
        if (this.end) return;
        const prev = this.pt;
        this.pt = e.position;
        this.vel = {
          x: this.vel.x * 0.55 + (e.position.x - prev.x) * 0.45,
          y: this.vel.y * 0.55 + (e.position.y - prev.y) * 0.45,
        };
        if (e.pressed_button !== "left") return this.finish(cx);
        cx.notify();
      })
      .on_window_mouse_up("left", (e, cx) => {
        if (!this.end && e.position) this.pt = e.position;
        this.finish(cx);
      })
      .when(Boolean(target), (el) =>
        el
          .child(
            div()
              .id("vw-bp-target")
              .absolute()
              .left(target.x - 3)
              .top(0)
              .w(target.fullW + 6)
              .h(target.h + 6)
              .rounded_b(11)
              .border(3)
              .border_dashed()
              .border_color(C.yellow)
              .bg("#ffd21f2c")
              .loop("opacity", { from: 0.75, to: 1, period: 780 }),
          )
          .child(
            div()
              .id("vw-bp-banner")
              .absolute()
              .left(pillX)
              .top(HAND_H + 8)
              .w(pillW)
              .child(
                slab(
                  v_flex()
                    .flex_1()
                    .min_w(0)
                    .child(caption({ id: "vw-bp-cap", h: 21, r: 7, title: capTitle }))
                    .child(
                      h_flex()
                        .px(9)
                        .py(7)
                        .gap(8)
                        .items_center()
                        .children(isBrainstorm ? [infoCol, arrow, thumb] : [thumb, arrow, infoCol]),
                    ),
                  { bg: C.cream, r: 8, sh: 4, pad: 0 },
                ),
              ),
          ),
      )
      .child(card)
      .when(!target && !this.end, (el) =>
        el.child(
          div()
            .absolute()
            .left(Math.max(8, unzoom(at.x) - 50))
            .top(unzoom(at.y) + BP_H + 12)
            .child(
              slab(
                div()
                  .whitespace_nowrap()
                  .font_weight(700)
                  .text_color(C.ink)
                  .child(isBrainstorm ? "Hold beside a card to copy left" : "Hold beside a card to copy right"),
                { bg: C.cream, r: 6, sh: 3, pad: [4, 8] },
              ),
            ),
        ),
      );
  }

  render(_cx) {
    if (this.p.kind === "blueprint" || this.p.kind === "brainstorm") return this.renderCopyJoker();
    const c = this.p.card ?? {};
    const w = c.w ?? 112;
    const inner = w - 10;
    const artH = Math.round((inner * ART.h) / ART.w);
    const zn = this.end ? null : this.zone();
    const grab = this.p.grab ?? { dx: w / 2, dy: 20 };
    const at = this.end ?? { x: this.pt.x - grab.dx, y: this.pt.y - grab.dy };
    const r = zn?.rect;
    const note = zn?.tight ? "No room just here: try beside another card" : zn?.full ? "The table is full (six cards)" : zn?.alone ? "Already showing. Drag another card down to lay it beside this one." : null;

    // Velocity-reactive drop shadow: sweeping the card right swings its shadow slightly left,
    // giving the held card real Balatro-style physical weight in the air.
    const shX = this.end ? 2 : Math.max(-2, Math.min(16, Math.round(7 - this.vel.x * 0.45)));
    const shY = this.end ? 3 : Math.max(5, Math.min(16, Math.round(9 - this.vel.y * 0.25)));

    const card = div()
      .id("vw-drag-card")
      .absolute()
      .left(unzoom(at.x))
      .top(unzoom(at.y))
      .w(w)
      .h(CARD_H + 10)
      // Snappy under-damped follow while dragging; brisk card-slap spring when dropped or snapped home.
      .spring("left", { response: this.end ? (this.end.gone ? 175 : 220) : 60, damping: this.end ? (this.end.gone ? 0.62 : 0.68) : 0.78 })
      .spring("top", { response: this.end ? (this.end.gone ? 175 : 220) : 60, damping: this.end ? (this.end.gone ? 0.62 : 0.68) : 0.78 })
      .when(Boolean(this.end?.gone), (el) => el.opacity(0).transition("opacity", { duration: 165, easing: "ease-in" }))
      // Lifted: its shadow shifts dynamically as you move the card through the air.
      .child(
        div()
          .id("vw-drag-shadow")
          .absolute()
          .top(shY)
          .left(shX)
          .w(w)
          .h(CARD_H)
          .rounded(8)
          .bg(C.shadow)
          .spring("left", { response: 140, damping: 0.75 })
          .spring("top", { response: 140, damping: 0.75 }),
      )
      .child(
        v_flex()
          .absolute()
          .top(0)
          .left(0)
          .right(0)
          .bottom(10)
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
          const prev = this.pt;
          this.pt = e.position;
          this.vel = {
            x: this.vel.x * 0.55 + (e.position.x - prev.x) * 0.45,
            y: this.vel.y * 0.55 + (e.position.y - prev.y) * 0.45,
          };
          // Let go outside the window: no release reaches us.
          if (e.pressed_button !== "left") return this.finish(cx);
          cx.notify();
        })
        .on_window_mouse_up("left", (e, cx) => {
          if (!this.end && e.position) this.pt = e.position;
          this.finish(cx);
        })
        // The place it would take: the table's own dashed outline, in sign yellow, breathing gently.
        .when(Boolean(r), (el) =>
          el.child(
            div()
              .id("vw-drag-zone")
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
              .loop("opacity", { from: 0.72, to: 1, period: 900 })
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
