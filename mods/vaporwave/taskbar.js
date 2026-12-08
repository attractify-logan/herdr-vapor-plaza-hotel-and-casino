// The taskbar: where you are, and who needs you.
//   Start     everything the layout can do, in one menu
//   spaces    a button per space, in Herdr's fixed order, grouped by machine;
//             the shown one stays pressed in, one where an agent needs you
//             glows pink; click to go, right-click for its tabs
//   tray      "1 needs you" (click: go there), Claude's and Codex's plan usage,
//             the clock
// It also takes the layout's key commands ("vaporwave.<command>" in keys.json).

import { div, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, agents, run, shared, setShared, nextCommand, knownAgents, layouts, layout, settings } from "herdr";
import {
  C, PX, ICON, STATUS_WORD, scaled, viewport, bevel, button, etch, statusMark, gauge, programIcon, agentName, withStatus, openMenu, closeMenus, menuSize,
  shortcut, pref, shown, spaceItems, newSpaceItems, perform, openSheet, askCloseTab,
} from "./kit.js";
import { refreshUsage, usageIcons, usageItems, topPct } from "./usage.js";

const H = 38;

/** The terminal profiles: a theme file each (themes/<name>.json). */
export const PROFILES = [
  ["vaporwave", "Warm Sand"],
  ["vaporwave-shroud", "Shroud"],
  ["vaporwave-mornings", "One Hundred Mornings"],
  ["vaporwave-aero", "Aero"],
  // This one brings its own type: the VGA text-mode font, at the size it was drawn for.
  ["vaporwave-dos", "MS-DOS Prompt", { font: "PxPlus IBM VGA 8x16", font_size: 16 }],
];

/**
 * What picking a profile sets. One with a font of its own remembers the font
 * you had (pref "font"), and the next profile without one puts it back.
 */
function profileAct(name, own) {
  const l = layout() ?? {};
  const kept = pref("font");
  const look = { theme: name };
  if (own) return { look: { ...look, ...own }, ...(kept ? {} : { pref: ["font", { font: l.font ?? "Menlo", font_size: l.font_size ?? 13 }] }) };
  if (kept) return { look: { ...look, font: kept.font, font_size: kept.font_size }, pref: ["font", null] };
  return { look };
}

// How much of the wallpaper shows through a terminal: the layout's terminal_opacity.
const GLASS = [
  ["Solid", 1],
  ["Smoked Glass", 0.86],
  ["Clear Glass", 0.7],
];

const LAYOUT_NAMES = { main: "Herdr", terminals: "Terminals", win98: "Herdr 98", snowleopard: "Snow Leopard", vaporwave: "Vapor 95" };
const layoutName = (n) => LAYOUT_NAMES[n] ?? n.charAt(0).toUpperCase() + n.slice(1);

// The agents each machine can start, asked once per machine and kept.
const KNOWN = (globalThis.__vaporwaveKnown ??= {});

function askKnown(machine) {
  const k = machine ?? "";
  if (KNOWN[k]) return;
  KNOWN[k] = { list: [] };
  knownAgents(machine ? { on: machine } : {})
    .then((list) => {
      KNOWN[k] = { list: (list ?? []).filter((a) => a.installed && a.run) };
    })
    .catch(() => {
      delete KNOWN[k];
    });
}

function clock(d) {
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const pm = h >= 12;
  h = h % 12 || 12;
  return `${h}:${m} ${pm ? "PM" : "AM"}`;
}

/** Every agent, the ones waiting on you first, for Start > Go to Agent. */
function agentItems() {
  const list = agents();
  if (!list.length) return [{ label: "No agents running", disabled: true }];
  const sp = spaces();
  const rank = { blocked: 0, done: 1, working: 2, idle: 3 };
  const rows = [...list].sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9) || a.seq - b.seq);
  const waiting = withStatus("blocked");
  return [
    { label: "Next One That Needs You", shortcut: shortcut("vaporwave.next"), disabled: !waiting.length, act: { goto: "blocked" } },
    { sep: true },
    ...rows.map((a) => {
      const machine = sp.find((s) => s.id === a.space)?.machine;
      return {
        label: agentName(a),
        detail: `${STATUS_WORD[a.status] ?? ""} · ${a.space_name}${machine ? ` on ${machine}` : ""}`,
        status: a.status,
        program: a.program,
        checked: a.focused,
        act: { run: ["agent.focus", { terminal: a.address }] },
      };
    }),
  ];
}

export default class Taskbar {
  init(_p, cx) {
    this.now = new Date();
    this.asked = shared("vw.usage.ask") ?? 0;
    const tick = (cx) => {
      this.now = new Date();
      if (pref("usage")) refreshUsage();
      cx.notify();
    };
    cx.timer.after(60000 - (Date.now() % 60000) + 50, (cx) => {
      tick(cx);
      cx.timer.every(60000, tick);
    });
    if (pref("usage")) refreshUsage();
    askKnown(null);
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        try {
          this.command(c);
        } catch (e) {
          console.log(`vaporwave: ${c} failed: ${e}`);
        }
        cx.notify();
      }
    });
  }

  command(c) {
    const s = spaces().find((x) => x.active);
    const t = s?.tabs.find((x) => x.active);
    switch (c) {
      case "start":
        return this.toggleStart(null);
      case "next":
        return perform({ goto: withStatus("blocked").length ? "blocked" : "done" });
      case "renametab":
        return t && openSheet("rename", { what: "tab", id: t.id });
      case "renamespace":
        return s && openSheet("rename", { what: "space", id: s.id });
      case "closetab":
        return t && askCloseTab(t.id);
      case "about":
        return openSheet("about");
      case "usage":
        return refreshUsage(true);
    }
  }

  startItems() {
    const s = spaces().find((x) => x.active);
    const known = KNOWN[s?.machine ?? ""]?.list ?? [];
    const look = settings()?.theme;
    const theme = typeof look === "string" ? look : null;
    const glass = Number(layout()?.terminal_opacity ?? 1);
    const sc = shortcut;
    return [
      { label: "New Tab", icon: ICON.dos, shortcut: sc("tab.new"), act: { run: ["tab.new", {}] } },
      {
        label: "New Tab with Agent",
        sub: known.length
          ? known.map((a) => ({ label: a.name, program: a, act: { run: ["tab.new", { argv: a.run }] } }))
          : [{ label: s?.machine ? `No agents found on ${s.machine}` : "No agents found on this Mac", disabled: true }],
      },
      { label: "New Space", icon: ICON.folder, sub: newSpaceItems() },
      { sep: true },
      { label: "Go to Agent", sub: agentItems() },
      { sep: true },
      { label: "Terminal Profile", sub: PROFILES.map(([name, label, own]) => ({ label, checked: theme === name, act: profileAct(name, own) })) },
      {
        label: "View",
        sub: [
          { label: "Sidebar", checked: shown("sidebar"), shortcut: sc("layout.toggle:sidebar"), act: { toggle: "sidebar" } },
          { label: "Full Screen", act: { fullscreen: true } },
          { sep: true },
          ...GLASS.map(([label, v]) => ({ label, checked: Math.abs(glass - v) < 0.04, act: { look: { terminal_opacity: v } } })),
          { sep: true },
          { label: "Katakana Captions", checked: pref("kana"), act: { pref: ["kana", !pref("kana")] } },
          { label: "Usage in the Tray", checked: pref("usage"), act: { pref: ["usage", !pref("usage")] } },
          { label: "Glow When an Agent Needs You", checked: pref("flash"), act: { pref: ["flash", !pref("flash")] } },
          { sep: true },
          { label: "Bigger", shortcut: sc("app.zoom_in"), act: { run: ["app.zoom_in"] } },
          { label: "Smaller", shortcut: sc("app.zoom_out"), act: { run: ["app.zoom_out"] } },
          { label: "Actual Size", shortcut: sc("app.zoom_reset"), act: { run: ["app.zoom_reset"] } },
        ],
      },
      { label: "Layout", sub: layouts().map((n) => ({ label: layoutName(n), checked: n === shared("layout"), act: { run: ["layout.switch", { name: n }] } })) },
      { sep: true },
      { label: "Find a Command…", shortcut: sc("app.palette"), act: { run: ["app.palette"] } },
      { label: "Settings…", shortcut: sc("app.settings"), act: { run: ["app.settings"] } },
      {
        label: "Help",
        sub: [
          { label: "Herdr Help", shortcut: sc("app.help"), act: { run: ["app.help"] } },
          { label: "What's New", act: { run: ["app.whats_new"] } },
          { label: "Send Feedback…", act: { run: ["app.feedback"] } },
          { sep: true },
          { label: "About Vapor 95", act: { sheet: ["about", {}] } },
        ],
      },
      { sep: true },
      {
        label: "Shut Down…",
        act: {
          sheet: [
            "confirm",
            {
              title: "Shut down Herdr?",
              detail: "The window closes. Your agents and terminals keep running, and are here when you open Herdr again.",
              yes: "Shut Down",
              command: { name: "app.quit", args: {} },
            },
          ],
        },
      },
    ];
  }

  /** Opens the Start menu on top of its button, or closes it. */
  toggleStart(bounds) {
    const m = shared("vw.menu");
    if (m?.owner === "start" && m.id) return closeMenus();
    // The click that just closed it (a press outside the menu) was on Start itself.
    if (bounds && m?.closed === "start" && Date.now() - (m.at ?? 0) < 300) return;
    closeMenus();
    // From the button's own spot when it was pressed; from a key, where the button sits
    // at this zoom (never a remembered spot: the zoom or the window may have changed).
    const v = viewport();
    const at = bounds ? { x: bounds.x, y: bounds.y } : v ? { x: scaled(4), y: v.height - scaled(H - 5) } : null;
    openMenu(this.startItems(), at ? { above: at } : null, { start: true, owner: "start" });
  }

  spaceButton(s) {
    const mark = s.status === "blocked" || s.status === "done" || s.status === "working";
    const glow = s.status === "blocked" && !s.active && pref("flash");
    const tabs = s.tabs.filter((t) => !t.settled).length;
    const content = h_flex()
      .relative()
      .flex_1()
      .min_w(0)
      .gap(6)
      .items_center()
      .child(mark ? div().flex_none().w(16).flex().justify_center().child(statusMark(s.status, { on: "sand" })) : image(s.machine ? ICON.net : ICON.folder).flex_none().w(16).h(16))
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_color(C.ink)
          .when(s.active || s.status === "blocked", (el) => el.font_weight(700))
          .child(s.name),
      );
    return button(`sp-${s.id}`, content, () => run("space.select", { id: s.id }), {
      h: 30,
      pad: [0, 7],
      grow: true,
      minW: 36,
      maxW: 172,
      toggled: s.active,
      under: glow ? div().absolute().top(0).left(0).size_full().bg("#ff6aa6").loop("opacity", { from: 0.1, to: 0.95, period: 1100 }) : null,
      tooltip: `${s.name}${s.machine ? ` on ${s.machine}` : ""} · ${tabs} tab${tabs === 1 ? "" : "s"}${s.status && s.status !== "idle" ? ` · ${STATUS_WORD[s.status]}` : ""}`,
      onRight: (e) => {
        closeMenus();
        const items = spaceItems(s);
        openMenu(items, e.bounds ? { above: e.bounds } : { x: e.position.x, y: e.position.y - scaled(menuSize(items).h) }, { owner: `sp-${s.id}` });
      },
    });
  }

  usage(key, s) {
    const used = topPct(s);
    if (used === null) return null;
    const left = Math.max(0, Math.round(100 - used));
    const icon = usageIcons()[key];
    return h_flex()
      .id(`tray-${key}`)
      .flex_none()
      .gap(4)
      .items_center()
      .child(icon ? programIcon(icon, 14) : div().text_color(C.inkDim).child(s.name))
      .child(gauge(left, 30, 8, { left: true, on: "sand" }))
      .child(div().text_color(C.ink).child(`${left}%`))
      .tooltip(`${s.name}: ${left}% of your plan's tightest limit is left. Click for details.`)
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        closeMenus();
        const items = usageItems();
        openMenu(items, e.bounds ? { above: e.bounds } : { x: e.position.x, y: e.position.y - scaled(menuSize(items).h) }, { owner: "usage" });
      });
  }

  render(_cx) {
    // "Check Now" in the usage menu sets a stamp; the bar is the one that asks.
    const ask = shared("vw.usage.ask") ?? 0;
    if (ask !== this.asked) {
      this.asked = ask;
      refreshUsage(true);
    }
    const all = spaces();
    const active = all.find((s) => s.active);
    askKnown(active?.machine ?? null);
    const startOpen = shared("vw.menu")?.owner === "start" && Boolean(shared("vw.menu")?.id);
    const need = withStatus("blocked").length;
    const done = withStatus("done").length;
    const u = pref("usage") ? shared("vw.usage") : null;

    // One button per space; a groove where the machine changes.
    const buttons = [];
    let last;
    for (const s of all) {
      const m = s.machine ?? null;
      if (last !== undefined && m !== last) buttons.push(div().flex_none().h(24).px(2).flex().child(etch(true)));
      last = m;
      buttons.push(this.spaceButton(s));
    }

    const tray = h_flex()
      .flex_1()
      .gap(10)
      .px(8)
      .items_center()
      .when(need > 0, (el) =>
        el.child(
          button("tray-need", div().font_weight(700).text_color("#ffffff").child(need === 1 ? "1 needs you" : `${need} need you`), () => perform({ goto: "blocked" }), {
            h: 20,
            bg: C.need,
            pad: [0, 7],
            tooltip: "Go to the agent that has waited longest",
          }),
        ),
      )
      .when(need === 0 && done > 0, (el) =>
        el.child(
          button("tray-done", div().font_weight(700).text_color(C.ink).child(`${done} done`), () => perform({ goto: "done" }), {
            h: 20,
            bg: C.done,
            pad: [0, 7],
            tooltip: "Go to an agent that finished",
          }),
        ),
      )
      .children([u?.claude ? this.usage("claude", u.claude) : null, u?.codex ? this.usage("codex", u.codex) : null].filter(Boolean))
      .child(
        div()
          .id("tray-clock")
          .flex_none()
          .text_color(C.ink)
          .child(clock(this.now))
          .tooltip(this.now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })),
      );

    return div()
      .id("vw-taskbar")
      .relative()
      .size_full()
      .bg(C.sand)
      .font_family(PX)
      .text_size(11)
      .line_height("13px")
      .child(div().absolute().top(0).left(0).w_full().h(1).bg(C.plum))
      .child(div().absolute().top(1).left(0).w_full().h(1).bg(C.sandHi))
      .child(div().absolute().top(2).left(0).w_full().h(1).bg(C.sandLite))
      .child(
        h_flex()
          .relative()
          .size_full()
          .pt(5)
          .pb(3)
          .px(4)
          .gap(4)
          .items_center()
          .child(
            button(
              "start",
              h_flex()
                .gap(6)
                .items_center()
                .child(image(ICON.logo).flex_none().w(20).h(20))
                .child(div().font_weight(700).text_color(C.ink).child("Start")),
              null,
              { h: 30, pad: [0, 7], toggled: startOpen, tooltip: `Everything this layout can do ${shortcut("vaporwave.start")}`.trim(), onDown: (e) => this.toggleStart(e.bounds ?? null) },
            ),
          )
          .child(div().flex_none().h(24).px(2).flex().child(etch(true)))
          .child(h_flex().flex_1().min_w(0).h_full().gap(3).items_center().overflow_hidden().children(buttons))
          .child(bevel("well", tray, {}).flex_none().h(28)),
      );
  }
}
