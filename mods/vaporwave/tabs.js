// The tab strip: the shown space's tabs as Windows 95 property-sheet tabs on
// the bare wallpaper, the shown one taller with the gradient along its top.
// Each tab: its status light, its name, a close key (always on the shown tab,
// on hover for the rest). Then + for a new tab, and at the far right the
// window's own buttons, since this layout has no system title bar. The empty
// part of the strip drags the window. Tabs that don't fit wait in a » menu.

import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, run, window as appWindow } from "herdr";
import { C, PX, GLYPH, STATUS_WORD, unzoom, brand, button, capButton, statusMark, tabLabel, leadProgram, openMenu, closeMenus, shortcut, askCloseTab, openSheet } from "./kit.js";

const MIN = 76;
const MAX = 190;
// What the strip keeps free of tabs: +, the window's buttons, and room to drag by.
const KEEP = 30 + 78 + 70;

export default class Tabs {
  init() {
    this.hover = null;
    this.size = null;
  }

  menu(s, t, e) {
    closeMenus();
    openMenu(
      [
        { label: "Rename Tab…", shortcut: t.active ? shortcut("vaporwave.renametab") : "", act: { sheet: ["rename", { what: "tab", id: t.id }] } },
        { label: "Move Left", disabled: t.index <= 1, act: { run: ["tab.move", { id: t.id, index: t.index - 1 }] } },
        { label: "Move Right", disabled: t.index >= s.tabs.length, act: { run: ["tab.move", { id: t.id, index: t.index + 1 }] } },
        { sep: true },
        { label: "New Tab", shortcut: shortcut("tab.new"), act: { run: ["tab.new", { space: s.id }] } },
        { sep: true },
        { label: "Close Tab", act: { closeTab: t.id } },
      ],
      { x: e.position.x, y: e.position.y },
      { owner: `tab-${t.id}` },
    );
  }

  tab(s, t, w) {
    const on = t.active;
    const h = on ? 28 : 24;
    const hov = this.hover === t.id;
    const label = tabLabel(s.id, t);
    const mark = t.status === "working" || t.status === "blocked" || t.status === "done";
    const face = h_flex()
      .relative()
      .flex_1()
      .min_w(0)
      .pl(8)
      .pr(on || hov ? 4 : 8)
      .gap(5)
      .items_center()
      .bg(on ? C.sand : C.sandDeep)
      .when(on, (el) => el.child(div().absolute().top(0).left(0).w_full().h(3).child(brand())))
      .when(mark, (el) => el.child(div().relative().flex_none().child(statusMark(t.status, { on: "sand" }))))
      .child(
        div()
          .relative()
          .flex_1()
          .min_w(0)
          .truncate()
          .pt(on ? 2 : 0)
          .text_color(on ? C.ink : C.inkDim)
          .when(on, (el) => el.font_weight(700))
          .child(label),
      )
      .when(on || hov, (el) => el.child(div().relative().pt(on ? 2 : 0).child(capButton(`tx-${t.id}`, GLYPH.x, () => askCloseTab(t.id), "Close this tab"))));
    // The bevel of a tab: lit along the top and left, shaded down the right, open at the bottom.
    return div()
      .id(`tab-${t.id}`)
      .flex()
      .flex_none()
      .w(w)
      .h(h)
      .border_r(1)
      .border_color(C.plum)
      .child(
        div()
          .flex()
          .flex_1()
          .min_w(0)
          .border_t(1)
          .border_l(1)
          .border_color(C.sandHi)
          .child(
            div()
              .flex()
              .flex_1()
              .min_w(0)
              .border_r(1)
              .border_color(C.sandSh)
              .child(div().flex().flex_1().min_w(0).border_t(1).border_l(1).border_color(C.sandLite).child(face)),
          ),
      )
      .tooltip(`${label}${t.status ? ` — ${STATUS_WORD[t.status]}` : ""}`)
      .on_hover((over, cx) => {
        this.hover = over ? t.id : this.hover === t.id ? null : this.hover;
        cx.notify();
      })
      // Select on press; a double-click renames. Stopping the press keeps it from dragging the window.
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        if (e.click_count >= 2) return openSheet("rename", { what: "tab", id: t.id });
        if (!on) run("tab.select", { id: t.id });
      })
      .on_mouse_down("right", (e, cx) => {
        cx.stop_propagation();
        this.menu(s, t, e);
      });
  }

  render(_cx) {
    const s = spaces().find((x) => x.active);
    const tabs = (s?.tabs ?? []).filter((t) => !t.settled || t.active);
    const W = this.size ? unzoom(this.size.width) : 0;
    const room = W > 0 ? Math.max(120, W - KEEP) : 900;
    let shownTabs = tabs;
    let hidden = [];
    let fits = Math.max(1, Math.floor(room / MIN));
    if (tabs.length > fits) {
      fits = Math.max(1, Math.floor((room - 30) / MIN));
      shownTabs = tabs.slice(0, fits);
      const on = tabs.find((t) => t.active);
      if (on && !shownTabs.includes(on)) shownTabs[fits - 1] = on;
      hidden = tabs.filter((t) => !shownTabs.includes(t));
    }
    const each = Math.floor(Math.max(MIN, Math.min(MAX, (room - (hidden.length ? 30 : 0)) / Math.max(1, shownTabs.length) - 2)));
    const win = appWindow();
    return h_flex()
      .id("vw-tabs")
      .size_full()
      .items_end()
      .font_family(PX)
      .text_size(11)
      .line_height("13px")
      .on_size_change((size, cx) => {
        if (this.size?.width !== size.width) {
          this.size = size;
          cx.notify();
        }
      })
      .child(h_flex().flex_none().items_end().gap(2).pl(2).children(s ? shownTabs.map((t) => this.tab(s, t, each)) : []))
      .when(hidden.length > 0, (el) =>
        el.child(
          div()
            .pl(3)
            .pb(2)
            .child(
              button("tab-more", "»", null, {
                w: 24,
                h: 20,
                pad: [0, 0],
                bold: true,
                tooltip: `${hidden.length} more tab${hidden.length === 1 ? "" : "s"}`,
                onDown: (e) => {
                  closeMenus();
                  openMenu(
                    hidden.map((t) => ({
                      label: tabLabel(s.id, t),
                      detail: STATUS_WORD[t.status] ?? "",
                      status: t.status,
                      program: leadProgram(s.id, t.id) ?? { shell: true },
                      act: { run: ["tab.select", { id: t.id }] },
                    })),
                    e.bounds ? { below: e.bounds } : { x: e.position.x, y: e.position.y },
                    { owner: "tab-more" },
                  );
                },
              }),
            ),
        ),
      )
      .child(
        div()
          .pl(4)
          .pb(2)
          .child(button("tab-add", svg(GLYPH.plus).w(8).h(8).text_color(C.ink), () => run("tab.new", {}), { w: 24, h: 20, pad: [0, 0], tooltip: `New tab ${shortcut("tab.new")}`.trim() })),
      )
      // What's left of the strip is bare: it drags the window (the layout's window_drag).
      .child(div().flex_1().min_w(0).h_full())
      .child(
        h_flex()
          .flex_none()
          .h_full()
          .items_center()
          .gap(2)
          .pr(1)
          .child(capButton("wc-min", GLYPH.min, () => run("window.minimize"), "Minimize", { w: 22, h: 20 }))
          .child(capButton("wc-max", win?.maximized ? GLYPH.restore : GLYPH.max, () => run("window.maximize"), win?.maximized ? "Restore" : "Maximize", { w: 22, h: 20 }))
          .child(div().pl(2).child(capButton("wc-x", GLYPH.x, () => run("window.close"), "Close the window (agents keep running)", { w: 22, h: 20 }))),
      );
  }
}
