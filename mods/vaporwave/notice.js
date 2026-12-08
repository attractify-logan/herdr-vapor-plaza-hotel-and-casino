// Herdr's notifications, drawn as a small Vapor 95 window. Herdr posts one
// when an agent needs you, or finishes, while you aren't looking at it, and
// the layout names this mod as its toast ("toast": "vaporwave"), so props are
// the notification: { title, body, level, icon, action, timeout, overlay }.
//
// Herdr puts its toast in the bottom right corner, in a frame of its own:
// right where the taskbar's tray is. So the copy Herdr opens only passes the
// notification on: it opens the same notice as a frameless window of ours,
// just above the tray, and closes itself. Click a notice to do what it's
// about (go to that agent); the x just closes it. Several stack upward.

import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { props, closeOverlay, openOverlay, run, agents, shared, setShared } from "herdr";
import { C, UI, GLYPH, ICON, TASKBAR_H, bevel, capButton, caption, programIcon, viewport, scaled } from "./kit.js";

const SECONDS = 8;
const W = 320;
const H = 74;
const GAP = 6;
// The room left between a notice and the taskbar, and the window's right edge.
const BAR = TASKBAR_H;
const EDGE = 8;
const MOST = 4;

/** Opens a notice over the tray. n: { title, body, icon, action, timeout (ms) }. */
export function showNotice(n) {
  const now = Date.now();
  const timeout = n.timeout ?? SECONDS * 1000;
  // One slot per notice on screen, so a second one comes up above the first.
  const slots = [...(shared("vw.notices") ?? [])];
  let slot = slots.findIndex((until) => !until || until < now);
  if (slot < 0) slot = slots.length < MOST ? slots.length : 0;
  slots[slot] = now + timeout;
  setShared("vw.notices", slots);
  const v = viewport();
  return openOverlay({
    mod: "vaporwave",
    // A window, not a popup: it doesn't take the keyboard from the terminal you're typing in.
    kind: "window",
    frame: "none",
    width: W,
    height: H,
    // Sizes scale with the app's zoom; a spot in the window is in its own px.
    ...(v ? { at: { x: Math.round(v.width - scaled(W + EDGE)), y: Math.round(v.height - scaled(BAR + EDGE + (slot + 1) * H + slot * GAP)) } } : {}),
    props: { role: "notice", ours: true, title: n.title, body: n.body, icon: n.icon, action: n.action, timeout, slot },
  });
}

export default class Notice {
  init(_p, cx) {
    const p = props() ?? {};
    this.passed = !p.ours;
    if (this.passed) {
      // Herdr's own copy, in the corner: pass it on and go.
      showNotice(p);
      closeOverlay(p.overlay);
      return;
    }
    cx.timer.after(p.timeout ?? SECONDS * 1000, () => this.dismiss());
  }

  dismiss() {
    const p = props() ?? {};
    const slots = [...(shared("vw.notices") ?? [])];
    if (Number.isInteger(p.slot) && slots[p.slot]) {
      slots[p.slot] = 0;
      setShared("vw.notices", slots);
    }
    closeOverlay(p.overlay);
  }

  render(_cx) {
    if (this.passed) return div();
    const p = props() ?? {};
    // A notice about an agent goes to its terminal: show that agent's program.
    const agent = p.action?.name === "agent.focus" ? agents().find((a) => a.address === p.action.args?.terminal) : null;
    const go = Boolean(p.action?.name);
    const click = () => {
      if (go) run(p.action.name, p.action.args ?? {});
      this.dismiss();
    };
    const body = h_flex()
      .flex_1()
      .min_h(0)
      .px(10)
      .gap(10)
      .items_center()
      .child(agent ? programIcon(agent.program, 24) : p.icon ? image(p.icon).flex_none().w(24).h(24) : image(ICON.logo).flex_none().w(24).h(24))
      .child(
        v_flex()
          .flex_1()
          .min_w(0)
          .gap(2)
          .when(Boolean(p.body), (el) => el.child(div().truncate().text_color(C.ink).child(p.body ?? "")))
          .when(go, (el) => el.child(div().text_size(11).text_color(C.teal95).underline().child("Click to go there"))),
      );
    const inside = v_flex()
      .flex_1()
      .min_h(0)
      .child(caption({ id: "nt-cap", title: p.title ?? "Herdr", right: [capButton("nt-x", GLYPH.x, () => this.dismiss(), "Dismiss")] }))
      .child(body);
    return div()
      .id("vw-notice")
      .flex()
      .flex_col()
      .size_full()
      .font_family(UI)
      .text_size(12)
      .cursor_pointer()
      .child(bevel("window", inside, { pad: 1, bg: C.sand }).flex_1().min_h(0))
      // A press here must not drag the notice; the click goes where it says.
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click(click);
  }
}
