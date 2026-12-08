// The sidebar: who needs what. A sand frame around a pane of night glass.
//   top       Find a command (opens Herdr's command palette)
//   NEEDS YOU agents waiting on you, the longest wait first
//   DONE      agents that finished while you were elsewhere
//   WORKING   agents that are busy, with the threads they started
//   machines  This Mac, then each other machine: its spaces, and their tabs
// Idle agents aren't news, so they show only as tabs under their space.
// Click anything to go there. Right-click a space, a tab or a thread for
// what else you can do with it; hover a tab for its close key.

import { div, svg, image } from "gpui-kit";
import { h_flex, v_flex, Scrollbar } from "gpui-base";
import { spaces, agents, machines, panes, terminals, run, setAgentOrder } from "herdr";
import {
  C, PX, UI, GLYPH, ICON, STATUS_WORD, bevel, capButton, selected, statusMark, programIcon, gauge, contextLevels, tabLabel, leadProgram, agentName,
  openMenu, closeMenus, shortcut, spaceItems, askCloseTab, pref,
} from "./kit.js";

const ROW = 24;
const RANK = { blocked: 0, done: 1, working: 2, idle: 3 };
// A thread reports to its agent, so its finishing isn't news (the agent's is); an error is.
const threadStatus = (k, listed) => {
  const s = listed.get(k.address)?.status ?? k.status;
  return s === "error" ? "blocked" : s === "done" ? "idle" : s;
};

const GROUPS = [
  [0, "needs", "Needs you", "ヘルプ"],
  [1, "done", "Done", "フィニッシュ"],
  [2, "working", "Working", "ワーキング"],
];

export default class Sidebar {
  init() {
    this.fold = {};
    this.open = {}; // space id > its tabs shown (a choice made with the triangle)
    this.last = {}; // machine > its space shown last, which stays open
    this.hoverRow = null;
  }

  /** A section's heading: fold it with a click. o: { kana, alert, add: [tooltip, fn] }. */
  heading(id, label, o = {}) {
    const open = !this.fold[id];
    return h_flex()
      .id(`hd-${id}`)
      .flex_none()
      .h(26)
      .pt(6)
      .pl(8)
      .pr(6)
      .gap(5)
      .items_center()
      .font_family(PX)
      .text_size(11)
      .child(
        div()
          .flex_none()
          .w(8)
          .flex()
          .justify_center()
          .child(
            svg(open ? GLYPH.triDown : GLYPH.tri)
              .w(open ? 7 : 4)
              .h(open ? 4 : 7)
              .text_color(C.rose),
          ),
      )
      .child(div().flex_none().font_weight(700).text_color(C.rose).child(label.toUpperCase()))
      .when(!open && Boolean(o.alert), (el) => el.child(statusMark("blocked", { size: 10 })))
      .child(div().flex_1().min_w(0))
      .when(Boolean(o.kana) && pref("kana"), (el) => el.child(div().flex_none().font_family(UI).text_size(9).text_color("#37e3e8a0").child(o.kana)))
      .when(Boolean(o.add), (el) => el.child(capButton(`hd-add-${id}`, GLYPH.plus, o.add[1], o.add[0], { gw: 8, gh: 8, w: 18, h: 16 })))
      .on_click((_e, cx) => {
        this.fold[id] = open;
        cx.notify();
      });
  }

  /** o: { indent, selected, disclose (true | false | null: none), onDisclose, icon, label, sub, mark, onClick, onRight, onClose, dim }. */
  row(id, o) {
    const sel = Boolean(o.selected);
    const hov = this.hoverRow === id;
    return h_flex()
      .id(id)
      .relative()
      .flex_none()
      .h(ROW)
      .w_full()
      .pl(o.indent ?? 10)
      .pr(8)
      .gap(6)
      .items_center()
      .when(sel, (el) => el.child(selected()))
      .when(!sel && hov, (el) => el.bg("#ffffff16"))
      .when(o.disclose !== undefined, (el) =>
        el.child(
          div()
            .id(`${id}-dis`)
            .relative()
            .flex_none()
            .w(12)
            .h(ROW)
            .flex()
            .items_center()
            .justify_center()
            .when(o.disclose !== null, (d) =>
              d.child(
                svg(o.disclose ? GLYPH.triDown : GLYPH.tri)
                  .w(o.disclose ? 7 : 4)
                  .h(o.disclose ? 4 : 7)
                  .text_color(sel ? "#ffffff" : C.moonDim),
              ),
            )
            .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
            .on_click((_e, cx) => {
              cx.stop_propagation();
              if (o.disclose !== null) o.onDisclose?.();
              cx.notify();
            }),
        ),
      )
      .child(div().relative().flex_none().when(Boolean(o.dim), (el) => el.opacity(0.55)).child(o.icon))
      .child(
        h_flex()
          .relative()
          .flex_1()
          .min_w(0)
          .overflow_hidden()
          .gap(6)
          .items_baseline()
          .child(
            div()
              .min_w(0)
              // With a gray sub-label, the name keeps its room and the sub-label gives way.
              .when(Boolean(o.sub), (el) => el.flex_shrink(0).max_w(120))
              .truncate()
              .text_size(12)
              .text_color(sel ? "#ffffff" : o.dim ? C.moonDim : C.moon)
              .when(sel, (el) => el.font_weight(700))
              .child(o.label),
          )
          .when(Boolean(o.sub), (el) => el.child(div().flex_1().min_w(0).truncate().text_size(11).text_color(sel ? "#ffffffd8" : C.moonOff).child(o.sub))),
      )
      .when(Boolean(o.mark) && !(o.onClose && hov), (el) => el.child(div().relative().flex_none().child(o.mark)))
      .when(Boolean(o.onClose) && hov, (el) => el.child(div().relative().flex_none().child(capButton(`${id}-x`, GLYPH.x, () => o.onClose(), "Close this tab"))))
      .on_hover((over, cx) => {
        this.hoverRow = over ? id : this.hoverRow === id ? null : this.hoverRow;
        cx.notify();
      })
      .on_click((e, cx) => o.onClick?.(e, cx))
      .when(Boolean(o.onRight), (el) =>
        el.on_mouse_down("right", (e, cx) => {
          cx.stop_propagation();
          o.onRight(e, cx);
        }),
      );
  }

  tabMenu(t, e) {
    closeMenus();
    openMenu(
      [
        { label: "Rename Tab…", act: { sheet: ["rename", { what: "tab", id: t.id }] } },
        { label: "Close Tab", act: { closeTab: t.id } },
      ],
      { x: e.position.x, y: e.position.y },
      { owner: `tb-${t.id}` },
    );
  }

  threadMenu(k, name, parent, kept, e) {
    closeMenus();
    const t = k.address;
    openMenu(
      [
        ...(kept ? [] : [{ label: "Peek", act: { run: ["terminal.peek", { terminal: t }] } }]),
        { label: "Open Beside Its Agent", act: { keepBy: [t, parent, "right"] } },
        { label: "Open Below Its Agent", act: { keepBy: [t, parent, "down"] } },
        { label: "Open in a New Tab", act: { run: ["terminal.keep", { terminal: t, place: "tab" }] } },
        ...(kept ? [{ label: "Put Away", act: { run: ["terminal.park", { terminal: t }] } }] : []),
        { sep: true },
        {
          label: "End Thread…",
          act: {
            sheet: ["confirm", { title: `End “${name}”?`, detail: "It stops, and so do the threads it started.", yes: "End Thread", command: { name: "terminal.kill", args: { terminal: t } } }],
          },
        },
      ],
      { x: e.position.x, y: e.position.y },
      { owner: `th-${t}` },
    );
  }

  /** A thread under its agent: click to peek (or go to its pane). */
  threadRow(s, parent, listed) {
    const k = s.k;
    const a = listed.get(k.address);
    const st = threadStatus(k, listed);
    const name = k.name || k.template || k.program?.name || k.address;
    return this.row(`th-${k.address}`, {
      indent: 30 + s.depth * 12,
      selected: Boolean(a?.focused),
      icon: programIcon(k.program, 14),
      label: name,
      sub: "thread",
      mark: statusMark(st),
      onClick: () => run(a ? "pane.focus" : "terminal.peek", { terminal: k.address }),
      onRight: (e) => this.threadMenu(k, name, parent, Boolean(a), e),
    }).tooltip(a ? `${name}: a thread, in a pane` : `${name}: a thread. Click to peek; right-click for more`);
  }

  render(_cx) {
    const all = spaces();
    const ags = agents();
    const ctx = contextLevels();
    const listed = new Map(ags.map((a) => [a.address, a]));
    const terms = terminals() ?? [];
    // An agent's live threads, depth first.
    const threads = (addr, depth = 0) => (depth > 4 ? [] : terms.filter((k) => k.parent === addr && k.state === "live").flatMap((k) => [{ k, depth }, ...threads(k.address, depth + 1)]));
    // A thread kept in a pane is an agent too; it stays under its agent, not beside it.
    const nested = new Set(ags.flatMap((a) => threads(a.address).map((s) => s.k.address)));
    // An agent ranks as its most urgent thread.
    const attn = ags
      .filter((a) => !nested.has(a.address))
      .map((a) => ({ a, subs: threads(a.address) }))
      .map((x) => ({ ...x, r: Math.min(RANK[x.a.status] ?? 3, ...x.subs.map((s) => RANK[threadStatus(s.k, listed)] ?? 3)) }))
      .filter((x) => x.r < 3);
    // The longest wait first among those that need you; the newest first among the finished.
    const inGroup = (r) => attn.filter((x) => x.r === r).sort((x, y) => (r === 0 ? x.a.seq - y.a.seq : r === 1 ? y.a.seq - x.a.seq : 0));
    const order = [];
    const sections = [];
    for (const [r, id, label, kana] of GROUPS) {
      const list = inGroup(r);
      if (!list.length) continue;
      sections.push(this.heading(id, label, { kana, alert: r === 0 }));
      for (const { a, subs } of list) {
        order.push(a.address, ...subs.map((s) => s.k.address).filter((t) => listed.has(t)));
        if (this.fold[id]) continue;
        const sp = all.find((s) => s.id === a.space);
        const level = ctx.get(a.address);
        sections.push(
          this.row(`ag-${a.address}`, {
            selected: a.focused,
            icon: programIcon(a.program, 16),
            label: agentName(a),
            sub: `${a.space_name}${sp?.machine ? ` · ${sp.machine}` : ""}`,
            mark:
              level !== undefined
                ? h_flex().gap(6).items_center().child(gauge(level, 30, 7)).child(statusMark(a.status))
                : statusMark(a.status),
            onClick: () => run("agent.focus", { terminal: a.address }),
          }).tooltip(
            `${a.program?.name ?? "Agent"} in ${a.space_name}${sp?.machine ? ` on ${sp.machine}` : ""} — ${STATUS_WORD[a.status] ?? ""}${level !== undefined ? ` · context ${Math.round(level)}% full` : ""}`,
          ),
          ...subs.map((s) => this.threadRow(s, a.address, listed)),
        );
      }
    }
    setAgentOrder(order.concat(ags.map((a) => a.address).filter((t) => !order.includes(t))));

    const allPanes = panes();
    for (const m of machines()) {
      const name = m.name ?? null;
      const id = `m-${name ?? "local"}`;
      const list = all.filter((s) => (s.machine ?? null) === name);
      sections.push(
        this.heading(id, name ?? "This Mac", {
          kana: name ? "リモート" : "ローカル",
          alert: list.some((s) => s.status === "blocked"),
          add: m.layout === "unavailable" ? null : [`New space on ${name ?? "this Mac"}`, () => run("space.new", { machine: name ?? "" })],
        }),
      );
      if (this.fold[id]) continue;
      if (!list.length) {
        sections.push(
          h_flex()
            .flex_none()
            .h(ROW)
            .pl(22)
            .text_size(11)
            .italic()
            .text_color(C.moonOff)
            .child(m.layout === "loading" ? "Connecting…" : m.layout === "unavailable" ? "Can't reach it right now" : "No spaces yet. Press + to make one."),
        );
        continue;
      }
      const mk = name ?? "";
      const shownSpace = list.find((s) => s.active);
      if (shownSpace) this.last[mk] = shownSpace.id;
      for (const s of list) {
        const tabs = s.tabs.filter((t) => !t.settled || t.active);
        // A space's tabs show when it's the shown space (or its machine's last shown one) or
        // something there needs you, unless its triangle was clicked: that choice wins.
        const open = this.open[s.id] ?? (s.active || this.last[mk] === s.id || s.status === "blocked" || s.status === "done");
        const urgent = s.status === "blocked" || s.status === "done" || s.status === "working";
        const sel = s.active && !open;
        sections.push(
          this.row(`sp-${s.id}`, {
            indent: 6,
            disclose: tabs.length ? open : null,
            onDisclose: () => (this.open[s.id] = !open),
            selected: sel,
            icon: image(s.machine ? ICON.net : ICON.folder).w(16).h(16),
            label: s.name,
            mark: urgent && !open ? statusMark(s.status) : tabs.length > 1 && !open ? div().text_size(11).text_color(sel ? "#ffffffd8" : C.moonOff).child(String(tabs.length)) : null,
            onClick: () => run("space.select", { id: s.id }),
            onRight: (e) => {
              closeMenus();
              openMenu(spaceItems(s), { x: e.position.x, y: e.position.y }, { owner: `space-${s.id}` });
            },
          }).tooltip(`${s.name}${s.branch ? ` (${s.branch})` : ""} · ${tabs.length} tab${tabs.length === 1 ? "" : "s"}`),
        );
        if (!open) continue;
        for (const t of tabs) {
          const on = s.active && t.active;
          const lead = allPanes.find((p) => p.tab === t.id && p.terminal);
          sections.push(
            this.row(`tb-${t.id}`, {
              indent: 34,
              selected: on,
              icon: programIcon(leadProgram(s.id, t.id) ?? lead?.program, 14),
              label: tabLabel(s.id, t),
              mark: t.status && t.status !== "idle" ? statusMark(t.status) : null,
              onClick: () => {
                run("space.select", { id: s.id });
                run("tab.select", { id: t.id });
              },
              onClose: () => askCloseTab(t.id),
              onRight: (e) => this.tabMenu(t, e),
            }),
          );
        }
      }
    }

    const find = bevel(
      "field",
      h_flex()
        .flex_1()
        .gap(6)
        .items_center()
        .child(svg(GLYPH.find).flex_none().w(10).h(10).text_color(C.moonDim))
        .child(div().flex_1().min_w(0).truncate().text_color(C.moonDim).child("Find a command…"))
        .child(div().flex_none().text_color(C.moonOff).child(shortcut("app.palette"))),
      { bg: C.field, pad: [0, 5] },
    )
      .id("vw-find")
      .flex_1()
      .h(21)
      .tooltip("Search everything Herdr can do")
      .on_click(() => run("app.palette"));

    const well = div()
      .relative()
      .flex_1()
      .min_h(0)
      .bg(C.glass)
      .font_family(UI)
      .child(v_flex().id("vw-list").size_full().pb(8).overflow_y_scroll().children(sections))
      .child(Scrollbar.vertical("vw-list").absolute().inset_0());

    const inside = v_flex()
      .flex_1()
      .min_h(0)
      .child(h_flex().flex_none().h(27).px(3).pb(1).items_center().bg(C.sand).font_family(PX).text_size(11).line_height("13px").child(find))
      // The sand of the frame is only a border here, so the glass shows the wallpaper, not sand.
      .child(
        div()
          .flex()
          .flex_col()
          .flex_1()
          .min_h(0)
          .border_l(3)
          .border_r(3)
          .border_b(3)
          .border_color(C.sand)
          .child(bevel("field", well, {}).flex_1().min_h(0)),
      );

    return bevel("window", inside, {}).id("vw-sidebar").size_full();
  }
}
