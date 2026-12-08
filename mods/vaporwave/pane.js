// A pane's caption: every pane is a little window. Its program's icon, then
// "program — folder (branch)", how full the agent's context is, its status
// light, and four keys: split right, split down, zoom, close. The pane with
// the keyboard wears the gradient; the others go dusty mauve.

import { div } from "gpui-kit";
import { panes, props, run, home, window as appWindow } from "herdr";
import { C, GLYPH, STATUS_WORD, caption, capButton, programIcon, statusMark, contextLevels, gauge, base } from "./kit.js";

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
    const on = Boolean(p?.focused) && appWindow()?.active !== false;
    const ctx = p?.terminal ? contextLevels().get(p.terminal) : undefined;
    const right = [];
    if (ctx !== undefined) right.push(div().id(`pc-ctx-${id}`).child(gauge(ctx, 34, 8)).tooltip(`Context ${Math.round(ctx)}% full`));
    if (p?.status && p.status !== "idle") right.push(div().id(`pc-st-${id}`).child(statusMark(p.status)).tooltip(STATUS_WORD[p.status] ?? ""));
    right.push(
      capButton(`pc-r-${id}`, GLYPH.right, () => run("pane.split", { pane: id, direction: "right" }), "Split right"),
      capButton(`pc-d-${id}`, GLYPH.down, () => run("pane.split", { pane: id, direction: "down" }), "Split down"),
      capButton(`pc-z-${id}`, p?.zoomed ? GLYPH.restore : GLYPH.max, () => run("pane.zoom", { pane: id }), p?.zoomed ? "Back to the split" : "Fill the tab"),
      div().pl(2).child(capButton(`pc-x-${id}`, GLYPH.x, () => run("pane.close", { pane: id }), "Close this pane")),
    );
    return div()
      .id(`pc-${id}`)
      .flex()
      .flex_col()
      .size_full()
      .bg(C.sand)
      .child(
        caption({
          id: `pc-cap-${id}`,
          on,
          icon: programIcon(p?.program, 14),
          title: paneTitle(p),
          right,
        }),
      )
      .on_click((e) => {
        if (e.click_count >= 2) run("pane.zoom", { pane: id });
        else run("pane.focus", { pane: id });
      });
  }
}
