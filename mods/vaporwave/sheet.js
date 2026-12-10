// Dialogs, as signs: a yellow band with the title, the question in plain
// words, the answer that does it as the yellow button. Return presses
// that button, Escape cancels. props { kind, ... }:
//   confirm     { title, detail, yes, command: { name, args } }
//   closetab    { tab }    asks, then tab.close { confirmed }
//   closespace  { space }  asks, then space.close { confirmed }
//   rename      { what: "tab" | "space", id }: a name field; empty gives Herdr's name back
//   about       About Vapor Plaza

import { div, image } from "gpui-kit";
import { h_flex, v_flex, InputState, Input } from "gpui-base";
import { props, closeOverlay, run, spaces, agents, updates } from "herdr";
import { A, C, UI, ICON, GLYPH, JOKERS, bevel, button, capButton, caption, etch, signText, tabLabel, perform, pref } from "./kit.js";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default class Sheet {
  init(_p, cx) {
    this.focus = cx.focus_handle();
    this.focus.focus();
    this.entered = false;
    cx.timer.after(16, (cx) => {
      this.entered = true;
      cx.notify();
    });
    const p = props() ?? {};
    if (p.kind !== "rename") return;
    const s = spaces().find((x) => (p.what === "space" ? x.id === p.id : x.tabs.some((t) => t.id === p.id)));
    const t = s?.tabs.find((x) => x.id === p.id);
    const named = p.what === "space" ? s?.named : t?.named;
    const start = named ? (p.what === "space" ? s.name : t.name) : "";
    // What it's called when the field is left empty: Herdr's own name for it.
    this.hint = p.what === "space" ? s?.name ?? "" : tabLabel(s?.id, t);
    this.input = InputState.new({ value: start });
    this.input.on("submit", () => this.doRename());
    this.input.on("change", (_e, cx) => cx.notify());
    const focus = () => {
      this.input.focus();
      // The old name opens selected, so typing replaces it.
      if (start) this.input.set_selected_range({ start: 0, end: start.length });
    };
    focus();
    // The keyboard isn't always the field's on the first frame.
    cx.timer.after(300, focus);
  }

  close() {
    closeOverlay(props()?.overlay);
  }

  doRename() {
    const p = props() ?? {};
    const name = this.input.value().trim();
    this.close();
    run(p.what === "space" ? "space.rename" : "tab.rename", { id: p.id, name });
  }

  // What the dialog asks and does, by kind: { caption, title, detail, yes, act }.
  alert(p) {
    if (p.kind === "confirm")
      return { caption: p.caption ?? "Herdr", title: p.title, detail: p.detail, yes: p.yes ?? "OK", act: () => (p.command ? run(p.command.name, p.command.args ?? {}) : perform(p.act)) };
    if (p.kind === "closetab") {
      const s = spaces().find((x) => x.tabs.some((t) => t.id === p.tab));
      const t = s?.tabs.find((x) => x.id === p.tab);
      if (!t) return { caption: "Close Tab", title: "That tab is already gone.", detail: "", yes: "OK", act: () => {} };
      const ags = agents().filter((a) => a.tab === t.id);
      const busy = ags.filter((a) => a.status === "working").length;
      const last = s.tabs.length === 1;
      return {
        caption: "Close Tab",
        title: `Close “${tabLabel(s.id, t)}”?`,
        detail: `${ags.length ? `${plural(ags.length, "agent")}${busy ? ` (${busy} still working)` : ""} and every terminal in it will be ended.` : "Every terminal in it will be ended."}${last ? ` It's the last tab, so the space “${s.name}” closes too.` : ""}`,
        yes: "Close Tab",
        act: () => run("tab.close", { id: t.id, confirmed: true }),
      };
    }
    if (p.kind === "closespace") {
      const s = spaces().find((x) => x.id === p.space);
      if (!s) return { caption: "Close Space", title: "That space is already gone.", detail: "", yes: "OK", act: () => {} };
      const ags = agents().filter((a) => a.space === s.id).length;
      return {
        caption: "Close Space",
        title: `Close the space “${s.name}”?`,
        detail: `Its ${plural(s.tabs.length, "tab")}${ags ? `, ${plural(ags, "agent")}` : ""} and every terminal in it will be ended. This can't be undone.`,
        yes: "Close Space",
        act: () => run("space.close", { id: s.id, confirmed: true }),
      };
    }
    return { caption: "Herdr", title: `Unknown dialog “${p.kind}”`, detail: "", yes: "OK", act: () => {} };
  }

  /** The window around every dialog: caption with a close key, the body, the keys. */
  frame(title, body, ok) {
    const inside = v_flex()
      .flex_1()
      .min_h(0)
      .child(caption({ id: "sh-cap", title, right: [capButton("sh-x", GLYPH.x, () => this.close(), "Cancel")] }))
      .child(div().flex().flex_col().flex_1().min_h(0).child(body));
    return div()
      .id("vw-sheet")
      .relative()
      .top(this.entered ? 0 : -10)
      .opacity(this.entered ? 1 : 0.25)
      .spring("top", { response: 200, damping: 0.66 })
      .transition("opacity", { duration: 110, easing: "ease-out" })
      .track_focus(this.focus)
      .on_key_down((e, cx) => {
        if (e.key === "enter") ok?.();
        else if (e.key === "escape") this.close();
        else return;
        cx.stop_propagation();
      })
      .flex()
      .flex_col()
      .size_full()
      .font_family(UI)
      .text_size(12)
      .text_color(C.ink)
      .child(bevel("window", inside).flex_1().min_h(0));
  }

  buttons(list) {
    return h_flex()
      .flex_none()
      .justify_end()
      .gap(8)
      .children(list.filter(Boolean));
  }

  rename(p) {
    const ok = () => this.doRename();
    const body = v_flex()
      .flex_1()
      .p(14)
      .gap(8)
      .child(div().child(p.what === "space" ? "Name this space:" : "Name this tab:"))
      .child(
        bevel(
          "field",
          h_flex()
            .relative()
            .flex_1()
            .items_center()
            .when(this.input.value() === "", (el) => el.child(div().absolute().top(0).left(0).h_full().flex().items_center().text_color(C.moonOff).child(this.hint ?? "")))
            .child(Input.new(this.input).flex_1().h(19).text_size(12).text_color(C.moon)),
          { bg: C.field, pad: [0, 5] },
        )
          .flex_none()
          .h(24),
      )
      .child(div().text_size(11).text_color(C.inkDim).child(p.what === "space" ? "Leave it empty to name the space after its folder again." : "Leave it empty to name the tab after its program again."))
      .child(div().flex_1())
      .child(this.buttons([button("rn-ok", "Rename", ok, { minW: 75, primary: true }), button("rn-cancel", "Cancel", () => this.close(), { minW: 75 })]));
    return this.frame(p.what === "space" ? "Rename Space" : "Rename Tab", body, ok);
  }

  about() {
    const u = updates();
    const ok = () => this.close();
    const line = (text, dim = false) => div().text_color(dim ? C.inkDim : C.ink).child(text);
    const jimbo = JOKERS.find((j) => j.key === "jimbo");
    const body = v_flex()
      .flex_1()
      .p(14)
      .gap(12)
      .child(
        h_flex()
          .gap(14)
          .items_start()
          .child(
            div()
              .relative()
              .flex_none()
              .w(144)
              .h(98)
              .child(bevel("field", image(`${A}/img/wall/felt-thumb.jpg`).w(144).h(90), {}).flex_none())
              .when(Boolean(jimbo), (el) =>
                el.child(image(jimbo.img).absolute().top(6).right(8).w(62).h(83)),
              ),
          )
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .gap(3)
              .child(
                h_flex()
                  .gap(8)
                  .items_center()
                  .child(signText("Vapor Plaza", 22)),
              )
              .child(div().whitespace_nowrap().font_weight(700).text_color(C.cobalt).child("HOTEL & CASINO"))
              .child(line(pref("kana") ? "Open 25 hours. 年中無休" : "Open 25 hours."))
              .child(line("A layout for Herdr.", true))
              .child(div().h(4))
              .child(line(`Herdr ${u?.app?.version ?? "?"}`, true))
              .child(line(`herdr-core ${u?.core?.version ?? "not found"}`, true)),
          ),
      )
      .child(etch())
      .child(line("Cream card is something you can click. Dark water is something you read. Yellow is where you are. A card that hangs low and pink needs you."))
      .child(div().flex_1())
      .child(
        this.buttons([
          button(
            "ab-new",
            "What's New in Herdr",
            () => {
              this.close();
              run("app.whats_new");
            },
            {},
          ),
          button("ab-ok", "OK", ok, { minW: 75, primary: true }),
        ]),
      );
    return this.frame("About Vapor Plaza", body, ok);
  }

  render(_cx) {
    const p = props() ?? {};
    if (p.kind === "rename") return this.rename(p);
    if (p.kind === "about") return this.about();
    const a = this.alert(p);
    const ok = () => {
      this.close();
      a.act();
    };
    const body = v_flex()
      .flex_1()
      .p(14)
      .gap(10)
      .child(
        h_flex()
          .gap(12)
          .items_start()
          .child(image(ICON.chip).flex_none().w(34).h(34))
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .gap(5)
              .child(div().font_weight(700).child(a.title ?? ""))
              .when(Boolean(a.detail), (el) => el.child(div().line_height("16px").text_color(C.inkDim).child(a.detail))),
          ),
      )
      .child(div().flex_1())
      .child(this.buttons([button("sh-ok", a.yes, ok, { minW: 75, primary: true }), a.yes !== "OK" ? button("sh-cancel", "Cancel", () => this.close(), { minW: 75 }) : null]));
    return this.frame(a.caption, body, ok);
  }
}
