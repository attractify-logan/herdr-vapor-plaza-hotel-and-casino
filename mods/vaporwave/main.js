// Vapor 95: a Herdr layout in roles. The layout and overlays give each copy
// props { role }:
//   taskbar  Start, a button per space, the tray (who needs you, usage, clock)
//   sidebar  agents by urgency, then every machine's spaces and tabs
//   tabs     the shown space's tabs, and the window's own buttons
//   pane     a pane's caption bar (the layout's pane header)
//   menu     a menu, the Start menu too (an overlay)
//   sheet    dialogs: close, rename, About (an overlay)
//   notice   Herdr's notifications, drawn as a small window (the layout's toast)

import { View, div } from "gpui-kit";
import { props } from "herdr";
import Taskbar from "./taskbar.js";
import Sidebar from "./sidebar.js";
import Tabs from "./tabs.js";
import PaneCaption from "./pane.js";
import Menu from "./menu.js";
import Sheet from "./sheet.js";
import Notice from "./notice.js";

const ROLES = { taskbar: Taskbar, sidebar: Sidebar, tabs: Tabs, pane: PaneCaption, menu: Menu, sheet: Sheet, notice: Notice };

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
