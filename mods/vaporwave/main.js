// Vapor Plaza (Hotel & Casino): a Herdr layout in roles. The layout and overlays give each copy
// props { role }:
//   hand    every tab as a card along the top edge, the menu chip, who needs
//           you, plan usage and the clock
//   pane    the top edge of a card on the table (the layout's pane header)
//   slot    the top edge of a card laid beside others (table.js)
//   drag    a card in the air, while you drag it out of the hand (an overlay)
//   menu    a menu (an overlay)
//   sheet   dialogs: close, rename, About (an overlay)
//   notice  Herdr's notifications, drawn as a coupon (the layout's toast)

import { View, div } from "gpui-kit";
import { props } from "herdr";
import Hand from "./hand.js";
import PaneCaption from "./pane.js";
import SlotCaption from "./slot.js";
import Drag from "./drag.js";
import Menu from "./menu.js";
import Sheet from "./sheet.js";
import Notice from "./notice.js";

const ROLES = { hand: Hand, pane: PaneCaption, slot: SlotCaption, drag: Drag, menu: Menu, sheet: Sheet, notice: Notice };

export default class Vaporwave extends View {
  init(p, cx) {
    const pr = props() ?? p ?? {};
    // A notification with no role: Herdr opened this mod as the layout's toast.
    const R = ROLES[pr.role] ?? (typeof pr.title === "string" && pr.overlay ? Notice : null);
    this.role = R ? new R() : null;
    this.role?.init?.(pr, cx);
  }

  render(cx) {
    if (!this.role) return div().child(`vaporwave: no role "${props()?.role}"`);
    return this.role.render(cx);
  }

  async close(cx) {
    await this.role?.close?.(cx);
  }
}
