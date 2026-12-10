// A menu: a piece of cream card with a strip of sign yellow on the row under
// the pointer, ticks on the left, shortcuts on the right. Rows with a ▸ open
// a submenu beside them. The chip's menu (start: true) has the banner down
// its left side. props { items, start, owner, parents }.

import { div, svg, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { props, closeOverlay, shared, setShared } from "herdr";
import { C, PX, UI, MENU, GLYPH, ICON, zoom, slab, etch, selected, statusMark, programIcon, perform, openMenu, menuSize } from "./kit.js";

function openMenus() {
  return shared("vw.menus") ?? [];
}

/** Closes a submenu and every submenu opened from it. */
function closeTree(id) {
  const all = openMenus();
  const doomed = all.filter((m) => m.id === id || m.parents.includes(id)).map((m) => m.id);
  if (!doomed.includes(id)) doomed.push(id);
  for (const d of doomed.reverse()) closeOverlay(d);
  setShared(
    "vw.menus",
    all.filter((m) => !doomed.includes(m.id)),
  );
}

export default class Menu {
  init(_p, cx) {
    this.at = -1;
    this.sub = null; // { id, index }
    this.gone = false;
    this.entered = false;
    this.openedAt = Date.now();
    this.focus = cx.focus_handle();
    this.focus.focus();
    cx.timer.after(16, (cx) => {
      this.entered = true;
      cx.notify();
    });
    // Every open submenu and its parents, so closing one closes what hangs off it.
    // A top menu starts the list over (menus closed by a click outside leave stale ids).
    const p = props() ?? {};
    setShared("vw.menus", (p.parents ?? []).length ? [...openMenus(), { id: p.overlay, parents: p.parents }] : []);
    // Opened with the keyboard: start on the first item.
    if (p.first) this.move(1);
    // A submenu that closed itself (←) hands the keyboard back to this menu.
    cx.timer.every(200, (cx) => {
      if (!this.sub || this.subOpen()) return;
      this.sub = null;
      this.focus.focus();
      cx.notify();
    });
    // Escape is the app's (it closes the overlay before a key handler sees it):
    // a binding of our own, deeper in, comes first and closes the whole chain.
    try {
      cx.bind_keys([{ keystroke: "escape", action: "vaporwave_menu_escape", context: "VaporwaveMenu" }]);
    } catch {}
  }

  items() {
    return props()?.items ?? [];
  }

  pickable(it) {
    return Boolean(it) && !it.sep && !it.header && !it.disabled;
  }

  /** Tells the layout the top menu is gone (its button lets go). */
  release() {
    const p = props() ?? {};
    const top = (p.parents ?? [])[0] ?? p.overlay;
    const m = shared("vw.menu");
    if (m?.id === top) setShared("vw.menu", { owner: null, id: null, closed: m.owner, at: Date.now() });
  }

  closeAll() {
    const p = props() ?? {};
    if (this.sub) closeTree(this.sub.id);
    this.sub = null;
    closeOverlay(p.overlay);
    for (const id of [...(p.parents ?? [])].reverse()) closeOverlay(id);
    this.release();
  }

  choose(it) {
    if (!this.pickable(it) || it.sub || this.gone) return;
    this.gone = true;
    this.closeAll();
    perform(it.act);
  }

  /** Is the submenu this menu opened still there? (It lists itself a moment after opening.) */
  subOpen() {
    return Boolean(this.sub) && (Date.now() - this.sub.at < 500 || openMenus().some((m) => m.id === this.sub.id));
  }

  /** Where row i is in the window (window px), worked out from where the menu opened. */
  rowBounds(i) {
    const p = props() ?? {};
    if (!p.origin) return null;
    const items = this.items();
    const start = Boolean(p.start);
    const z = zoom();
    const row = start ? MENU.startRow : MENU.row;
    let y = MENU.frame;
    for (let n = 0; n < i; n++) y += items[n].sep ? MENU.sep : row;
    const x = MENU.frame + (start ? MENU.banner + 4 : 0);
    const { w } = menuSize(items, start);
    return { x: p.origin.x + x * z, y: p.origin.y + y * z, width: (w - MENU.frame - x) * z, height: row * z };
  }

  openSub(i, bounds, first = false) {
    const it = this.items()[i];
    if (this.sub && this.sub.index === i && this.subOpen()) return;
    if (this.sub) {
      closeTree(this.sub.id);
      this.sub = null;
    }
    if (!it?.sub || it.disabled || !bounds) return;
    const p = props() ?? {};
    const z = zoom();
    // Beside the row, overlapping the frame a little; on the other side if there's no room.
    const at = { x: bounds.x + bounds.width - 3 * z, y: bounds.y - MENU.frame * z, flipX: bounds.x + 3 * z };
    this.sub = { id: openMenu(it.sub, at, { parents: [...(p.parents ?? []), p.overlay], first }), index: i, at: Date.now() };
  }

  move(d) {
    const items = this.items();
    let i = this.at;
    for (let n = 0; n < items.length; n++) {
      i = (i + d + items.length) % items.length;
      if (this.pickable(items[i])) break;
    }
    this.at = i;
  }

  key(e, cx) {
    const items = this.items();
    switch (e.key) {
      case "down":
        this.move(1);
        break;
      case "up":
        this.move(-1);
        break;
      case "left":
        // A submenu closes itself (and anything opened from it); its parent takes the keys back.
        if ((props()?.parents ?? []).length) closeTree(props().overlay);
        break;
      case "right":
        if (items[this.at]?.sub) this.openSub(this.at, this.rowBounds(this.at), true);
        break;
      case "enter":
      case "space":
        if (items[this.at]?.sub) this.openSub(this.at, this.rowBounds(this.at), true);
        else this.choose(items[this.at]);
        break;
      case "escape":
        this.closeAll();
        break;
      default: {
        // A letter jumps to the next item that starts with it.
        const ch = (e.key_char ?? e.key ?? "").toLowerCase();
        if (ch.length !== 1) return;
        for (let n = 1; n <= items.length; n++) {
          const i = (this.at + n + items.length) % items.length;
          if (this.pickable(items[i]) && (items[i].label ?? "").toLowerCase().startsWith(ch)) {
            this.at = i;
            break;
          }
        }
      }
    }
    cx.stop_propagation();
    cx.notify();
  }

  row(it, i, start) {
    if (it.sep) return div().flex_none().h(MENU.sep).px(4).flex().items_center().child(etch());
    const h = start ? MENU.startRow : MENU.row;
    if (it.header)
      return h_flex()
        .flex_none()
        .h(h)
        .pl(26)
        .items_center()
        .font_weight(700)
        .text_color(C.cobalt)
        .child(it.label ?? "");
    const on = i === this.at && !it.disabled;
    const fg = it.disabled ? C.inkOff : C.ink;
    // The lead column: a check, else the item's picture, else its status light.
    const lead = div()
      .relative()
      .flex_none()
      .w(26)
      .h_full()
      .flex()
      .items_center()
      .justify_center()
      .child(
        it.checked
          ? svg(GLYPH.check).w(8).h(6).text_color(fg)
          : it.program
            ? programIcon(it.program, 16)
            : it.icon
              ? image(it.icon).w(16).h(16)
              : div(),
      );
    return h_flex()
      .id(`mi-${i}`)
      .relative()
      .flex_none()
      .h(h)
      .w_full()
      .items_center()
      .text_color(fg)
      .when(on, (el) => el.child(selected()))
      .on_mouse_move((e, cx) => {
        if (this.at === i && (this.sub?.index === i || !it.sub)) return;
        this.at = i;
        this.openSub(i, it.sub ? e.bounds : null);
        cx.notify();
      })
      .on_click((e, cx) => {
        if (it.sub) {
          this.at = i;
          this.openSub(i, e.bounds);
          cx.notify();
        } else this.choose(it);
      })
      // Press Start, drag up and let go on an item: choose it, unless the
      // release comes right after the menu opened (that was a plain click).
      .on_mouse_up("left", () => {
        if (!it.sub && Date.now() - this.openedAt > 350) this.choose(it);
      })
      .child(lead)
      .child(
        h_flex()
          .relative()
          .flex_1()
          .min_w(0)
          .gap(8)
          .items_center()
          .child(div().flex_none().whitespace_nowrap().child(it.label ?? ""))
          .when(Boolean(it.detail), (el) => el.child(div().min_w(0).truncate().font_family(UI).text_size(11).text_color(it.disabled ? C.inkOff : on ? C.ink : C.inkDim).child(it.detail))),
      )
      .when(Boolean(it.status) && it.status !== "idle", (el) => el.child(div().relative().flex_none().pl(8).child(statusMark(it.status, { still: true }))))
      .when(Boolean(it.shortcut), (el) => el.child(div().relative().flex_none().pl(16).whitespace_nowrap().text_color(it.disabled ? C.inkOff : on ? C.ink : C.inkDim).child(it.shortcut)))
      .child(
        div()
          .relative()
          .flex_none()
          .w(it.sub ? 18 : 10)
          .flex()
          .items_center()
          .justify_center()
          .when(Boolean(it.sub), (el) => el.child(svg(GLYPH.tri).w(4).h(7).text_color(fg))),
      );
  }

  render(_cx) {
    const p = props() ?? {};
    const items = this.items();
    const start = Boolean(p.start);
    const list = v_flex()
      .flex_1()
      .min_w(0)
      .children(items.map((it, i) => this.row(it, i, start)));
    const body = start
      ? h_flex()
          .flex_1()
          .min_h(0)
          .child(
            div()
              .relative()
              .flex_none()
              .w(MENU.banner)
              .h_full()
              .mr(4)
              .overflow_hidden()
              .rounded(4)
              .border(1)
              .border_color(C.ink)
              .bg("#1aa7b8")
              // The banner is drawn for 260 px; taller menus show pool blue above it.
              .child(image(ICON.banner).absolute().bottom(0).left(-1).w(MENU.banner).h(260)),
          )
          .child(list)
      : list;
    return div()
      .id("vw-menu")
      .relative()
      .top(this.entered ? 0 : -6)
      .opacity(this.entered ? 1 : 0.25)
      .spring("top", { response: 165, damping: 0.7 })
      .transition("opacity", { duration: 90, easing: "ease-out" })
      .key_context("VaporwaveMenu")
      .on_action("vaporwave_menu_escape", () => this.closeAll())
      .track_focus(this.focus)
      .on_key_down((e, cx) => this.key(e, cx))
      .on_mouse_down_out(() => {
        // A press outside closes the popup itself; a submenu's parents stay (the press may be on them).
        if (!(p.parents ?? []).length) this.release();
      })
      .flex()
      .flex_col()
      .size_full()
      .font_family(PX)
      .text_size(11)
      .line_height("13px")
      .text_color(C.ink)
      .child(slab(body, { r: 8, sh: MENU.shadow, pad: MENU.frame - 1 }).flex_1().min_h(0));
  }

  async close() {
    if (!(props()?.parents ?? []).length) this.release();
  }
}
