// ADAM context menus, opened as popups by the ADAM sidebar.
// props: { kind: "space" | "conversation" | "agent", target }
//   space         target { id }:           Rename, worktrees, Close, then New Conversation
//   conversation  target { id }:           only the New Conversation entries (the space row's +)
//   agent         target { tab, address }: Rename (the tab)
// ↑/↓ move, Enter runs, Esc closes.
import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, SliderState, Slider, SliderTrack, SliderIndicator, SliderThumb } from "gpui-base";
import { run, props, closeOverlay, openOverlay, theme, spaces, panes, exec, knownAgents, terminals, appHome, shared, setShared, agents, hc } from "herdr";

// The agents offered under New Conversation: Terminal plus these program keys.
const AGENTS = [
  { key: "claude", name: "Claude Code" },
  { key: "cursor", name: "Cursor" },
  { key: "antigravity", name: "Antigravity" },
];

// Emojis offered by Edit logo.
const LOGOS = ["🚀","💻","🧠","⚡","🔥","⭐","🎯","🛠️","📦","🧪","🎨","📝","🌐","🔒","🤖","🐛","📊","🏠","🎮","🎵","📚","💡","🌱","🐍","☕","🦀","🐳","🍎","🌙","☀️","💎","🧩","📱","🔧","❤️","🎬","📷","🎧","🧬","🔭","🛰️","✈️","🚗","🏢","🏦","🛒","💼","📈","📉","💰","🧾","📧","📅","⏰","🔔","🔑","🧰","⚙️","🧱","🌍","🌊","🌈","⛰️","🌳","🌸","🍀","🐱","🐶","🦊","🐼","🦄","🐙","🦉","🍕","🍔","🍜","🍰","⚽","🏀","🎲","👾","👻","💀","👑","🏆","🎁","🚧","✅","❓","💬","🎤","🎹","🎸","🥁","📺","📻","🖥️","⌨️","🖱️","🔋","🔌","💾","📡","🔬","⚗️","🧲","🪐","🌟","✨","💫","🌋","🏝️","🏔️","🌵","🍄","🌻","🌹","🍉","🍇","🍓","🥑","🌶️","🧀","🍩","🍪","🥤","🍺","🥇","🎳","🏐","🎾","🥋","⛵","🚲","🏍️","🚁","🚂","🛡️","⚔️","🏹","🪄","🔮","🧿","📌","📎","✂️","🖊️","📐","🗂️","🗃️","🧭","⏳","🏷️","🔖"];

// Where a space is now: its first terminal's live folder, else where it was made.
function place(s) {
  const tabs = new Set((s.tabs ?? []).map((c) => c.id));
  return panes().find((p) => tabs.has(p.tab) && p.cwd)?.cwd || s.folder;
}

// Is the folder inside a git repository?
async function isGit(folder, on) {
  const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: folder, on });
  return top.code === 0;
}

// Our own rename dialog: no "empty = its number" hint.
// title: what the dialog says ("Rename Space").
export function renameDialog(command, id, value, title = "Rename") {
  openOverlay({ mod: "adam-prompt", kind: "dialog", width: 420, height: 190, props: { title, value, command: { name: command, args: { id } } } });
}
const tabName = (id) => spaces().flatMap((s) => s.tabs ?? []).find((x) => x.id === id)?.name ?? "";

const icon = (name, size = 14) => svg(`mods/adam-menu/icons/${name}.svg`).size(size).flex_none();

export default class AdamMenu extends View {
  init(_props, cx) {
    // The slider states are made here, never in render: red, green, blue (0-255).
    const own = shared("adam.space-bgs")?.[(_props ?? props())?.target?.id];
    const start = /^#[0-9a-f]{6}$/i.test(own ?? "") ? [1, 3, 5].map((i) => parseInt(own.slice(i, i + 2), 16)) : [91, 141, 239];
    this.rgb = start.map((v) => {
      const st = SliderState.new({ min: 0, max: 255, step: 1, value: v });
      st.on("change", () => this.setBg(this.rgbColor(), true));
      return st;
    });
    this.at = 0;
    this.git = false;
    this.known = [];
    this.open = ["conversation", "new-tab"].includes(props()?.kind); // New Conversation list expanded
    this.handle = cx.focus_handle();
    this.handle.focus();
    const p = props() ?? {};
    const space = p.kind === "new-tab" ? spaces().find((s) => s.active) : spaces().find((s) => s.id === (p.target?.id ?? p.target?.space));
    if (p.kind === "space" && space) {
      const folder = place(space);
      if (folder)
        cx.spawn(async (cx) => {
          this.git = await isGit(folder, space.machine).catch(() => false);
          cx.notify();
        });
    }
    if (!["agent", "tab", "session", "notes-send", "space-logo"].includes(p.kind) && p.tab !== "pane")
      cx.spawn(async (cx) => {
        this.known = await knownAgents({ on: space?.machine }).catch(() => []);
        cx.notify();
      });
  }

  // The rows on show, each { id, label, icon, hint?, enabled, divider?, act }.
  rows() {
    const p = props() ?? {};
    const tg = p.target ?? {};
    // new-tab (the + in the tab bar) starts a conversation in the shown space.
    const space = p.kind === "new-tab" ? spaces().find((s) => s.active) : spaces().find((s) => s.id === (tg.id ?? tg.space));
    const out = [];
    // The terminal's right-click menu (the layout's "terminal_menu"): Herdr's own without "Send
    // right-clicks to pane", and with Zoom only where it can work (a tab of one pane doesn't zoom).
    if (p.tab === "pane") {
      const pane = panes().find((x) => x.pane === tg.pane);
      const siblings = pane ? panes().filter((x) => x.tab === pane.tab).length : 0;
      const all = terminals();
      const term = all.find((x) => x.address === tg.terminal);
      const parent = term?.parent && all.find((x) => x.address === term.parent);
      if (pane) {
        out.push({ id: "rename", label: "Rename", icon: icon("square-pen"), act: () => run("pane.rename", { pane: tg.pane }) });
        out.push({ id: "split-right", label: "Split right", icon: icon("panel-right"), act: () => run("pane.split", { direction: "right", pane: tg.pane }) });
        out.push({ id: "split-down", label: "Split down", icon: icon("panel-bottom"), act: () => run("pane.split", { direction: "down", pane: tg.pane }) });
        if (siblings > 1 || pane.zoomed)
          out.push({ id: "zoom", label: pane.zoomed ? "Unzoom" : "Zoom", icon: icon(pane.zoomed ? "minimize" : "maximize"), act: () => run("pane.zoom", { pane: tg.pane }) });
      }
      if (parent) out.push({ id: "park", label: `Send back to ${parent.name || parent.address}`, icon: icon("undo"), act: () => run("terminal.park", { terminal: term.address }) });
      if (pane) out.push({ id: "close", divider: true, label: "Close pane", icon: icon("x"), act: () => run("pane.close", { pane: tg.pane }) });
      return out;
    }
    if (p.kind === "agent") {
      out.push({ id: "rename", label: "Rename", icon: icon("square-pen"), act: () => renameDialog("tab.rename", tg.tab, tabName(tg.tab)) });
      return out;
    }
    // Notes' right-click: "Send to an agent", which opens the agents of that space, by icon and title.
    // What goes in the agent's input is the selection from the note, copied; with no selection, a
    // reference to the note's file (@path). It is pasted, never sent: the person reads it and presses Enter.
    if (p.kind === "notes-send") {
      const what = tg.selection || (tg.has ? `@${tg.path} ` : "");
      out.push({
        id: "send",
        label: "Send to an agent",
        icon: icon("message-square-plus"),
        hint: tg.selection ? "selection" : tg.has ? "file" : "",
        chevron: this.open ? "down" : "right",
        keep: true,
        act: () => { this.open = !this.open; },
      });
      if (this.open) {
        const sessions = shared("adam.sessions") ?? {};
        const here = agents().filter((a) => a.space === tg.space);
        for (const a of here) {
          const info = sessions[a.address];
          const prog = a.program;
          const pic = prog?.icon ? (prog.tint ? svg(prog.icon).size(16).flex_none() : image(prog.icon).size(16).flex_none()) : icon("terminal", 16);
          out.push({
            id: `send-${a.address}`,
            label: info?.name || info?.title || a.tab_name || prog?.name || a.address,
            icon: pic,
            indent: true,
            enabled: Boolean(what),
            // The popup closes at once, so it leaves the request for Notes, which is still there to
            // copy the text, focus the agent's pane and paste (terminal.paste takes no terminal: it
            // pastes into the focused one).
            act: () => setShared("adam-notes.paste", { at: Date.now(), pane: a.pane, text: what }),
          });
        }
        if (!here.length) out.push({ id: "none", label: "No agent in this space", icon: icon("terminal", 16), indent: true, enabled: false });
        else if (!what) out.push({ id: "empty", label: "The note is empty", icon: icon("square-pen"), indent: true, enabled: false });
      }
      return out;
    }
    // A session in the Sessions panel (see mods/adam-sessions). The panel asks for the new name in the
    // row itself, so this leaves it the request.
    if (p.kind === "session") {
      out.push({
        id: "rename",
        label: "Rename",
        icon: icon("square-pen"),
        act: () => setShared(tg.sidebar ? "adam-sidebar.rename" : "adam-sessions.rename", { at: Date.now(), program: tg.program, id: tg.id, title: tg.title ?? "" }),
      });
      return out;
    }
    if (p.kind === "tab") {
      out.push({ id: "rename", label: "Rename", icon: icon("square-pen"), act: () => renameDialog("tab.rename", tg.id, tabName(tg.id)) });
      out.push({ id: "close", label: "Close", icon: icon("x"), act: () => run("tab.close", { id: tg.id }) });
      return out;
    }
    if (p.kind === "space") {
      out.push({ id: "rename", label: "Rename", icon: icon("square-pen"), act: () => renameDialog("space.rename", tg.id, space?.name ?? "", "Rename Space") });
      out.push({ id: "logo", label: "Edit logo", icon: icon("smile"), act: () => openOverlay({ mod: "adam-menu", kind: "dialog", width: 252, height: 520, props: { kind: "space-logo", target: { id: tg.id } } }) });
      if (this.git) {
        const dialog = (action, width, height) => () =>
          openOverlay({ mod: "worktree", kind: "dialog", width, height, props: { space: tg.id, action } });
        out.push({ id: "wt-new", label: "New worktree", icon: icon("git-branch"), act: dialog("new", 440, 260) });
        out.push({ id: "wt-open", label: "Open worktree", icon: icon("git-branch"), act: dialog("open", 560, 480) });
      }
      out.push({ id: "close", label: "Close", icon: icon("x"), act: () => run("space.close", { id: tg.id }) });
      out.push({
        id: "conv",
        divider: true,
        label: "New Conversation",
        icon: icon("message-square-plus"),
        chevron: this.open ? "down" : "right",
        keep: true,
        act: () => { this.open = !this.open; },
      });
    }
    if (this.open) {
      const sid = space?.id ?? tg.id;
      out.push({ id: "c-term", label: "Terminal", icon: icon("terminal"), indent: true, act: () => run("tab.new", { space: sid }) });
      for (const a of AGENTS) {
        const prog = this.known.find((k) => k.key === a.key);
        const pic = prog?.icon ? (prog.tint ? svg(prog.icon).size(14).flex_none() : image(prog.icon).size(14).flex_none()) : svg(`icons/${a.key}.svg`).size(14).flex_none();
        out.push({
          id: `c-${a.key}`,
          label: a.name,
          icon: pic,
          indent: true,
          tint: true,
          enabled: Boolean(prog?.installed),
          hint: prog?.installed ? "" : this.known.length ? "not installed" : "",
          act: () => run("tab.new", { name: a.name, space: sid, argv: prog.run }),
        });
      }
    }
    return out;
  }

  // Sets (or with null, clears back to the name's first letter) the emoji of the space.
  setLogo(emoji) {
    const id = props()?.target?.id;
    const map = { ...(shared("adam.space-logos") ?? {}) };
    if (emoji) map[id] = emoji;
    else delete map[id];
    setShared("adam.space-logos", map);
    closeOverlay(props()?.overlay);
  }

  // color: set it and close; live: set it and keep the popup open (while sliding).
  setBg(color, live = false) {
    const id = props()?.target?.id;
    const map = { ...(shared("adam.space-bgs") ?? {}) };
    if (color) map[id] = color;
    else delete map[id];
    setShared("adam.space-bgs", map);
    if (!live) closeOverlay(props()?.overlay);
  }

  rgbColor() {
    return `#${this.rgb.map((st) => Math.round(Number(st.value())).toString(16).padStart(2, "0")).join("")}`;
  }

  logoGrid(t) {
    const title = (text) => div().flex_none().px(8).pt(8).pb(4).text_size(11).font_semibold().text_color(t.dim).child(text);
    const now = this.rgbColor();
    const bar = (st, name, tone) =>
      h_flex().flex_none().px(8).gap(6).items_center()
        .child(div().w(10).text_size(11).font_semibold().text_color(tone).child(name))
        .child(Slider.new(st).child(
          SliderTrack.new(st).flex().items_center().h(18).w(150).cursor_pointer().child(
            SliderIndicator.new(st).relative().w_full().h(5).rounded(2.5).bg(t.raised)
              .range_style((fill) => fill.rounded(2.5).bg(tone))
              .child(SliderThumb.new(st).size(14).rounded(7).bg(tone).border_1().border_color(t.foreground).ml(-7).mt(-4.5)))))
        .child(div().w(24).text_size(10.5).text_color(t.dim).child(String(Math.round(Number(st.value())))));
    const slider = v_flex().flex_none().gap(2).py(2)
      .child(bar(this.rgb[0], "R", "#e5484d")).child(bar(this.rgb[1], "G", "#3fae6a")).child(bar(this.rgb[2], "B", "#5b8def"))
      .child(h_flex().flex_none().px(8).pt(4).gap(8).items_center()
        .child(div().size(24).flex_none().rounded(6).bg(now).border_1().border_color(t.border))
        .child(div().flex_1().text_size(11).text_color(t.dim).child(now.toUpperCase()))
        .child(div().id("adam-bg-auto").flex_none().h(22).px(8).flex().items_center().rounded(5).text_size(11).text_color(t.muted).cursor_pointer()
          .hover((s) => s.bg(t.hover)).tooltip("Back to the automatic color").on_click(() => this.setBg(null)).child("Auto")));
    const cell = (id, child, tip, emoji) =>
      div().id(`adam-logo-${id}`).size(28).flex_none().flex().items_center().justify_center().rounded(6).text_size(15).cursor_pointer()
        .tooltip(tip).hover((s) => s.bg(t.hover)).on_click(() => this.setLogo(emoji)).child(child);
    const emojis = h_flex().id("adam-emojis").w_full().flex_1().min_h(0).flex_wrap().content_start().overflow_y_scrollbar().px(4).pb(4).gap(2)
      .child(cell("reset", div().text_size(11).text_color(t.dim).child("Aa"), "First letter of the name", null))
      .children(LOGOS.map((e, i) => cell(i, e, e, e)));
    return v_flex().w_full().flex_1().min_h(0).child(title("Background")).child(slider).child(title("Icon")).child(emojis);
  }

  choose(i, cx) {
    const it = this.rows()[i];
    if (!it || it.enabled === false) return;
    if (!it.keep) closeOverlay(props()?.overlay);
    it.act(cx);
    cx.notify();
  }

  render() {
    const t = theme();
    // Edit logo: its own small dialog, so its height never depends on the menu's.
    if (props()?.kind === "space-logo")
      return v_flex().id("adam-logo").size_full().min_h(0).p(5).bg(t.popover).text_color(t.foreground).text_size(12.8)
        .on_key_down((e) => { if (e.key === "escape") closeOverlay(props().overlay); })
        .child(div().px(8).pt(6).pb(2).text_size(14).font_semibold().child("Edit logo"))
        .child(this.logoGrid(t));
    const list = this.rows();
    return v_flex()
      .id("adam-menu")
      .track_focus(this.handle)
      .w_full()
      .min_h(0)
      .p(5)
      .bg(t.popover)
      .text_size(12.8)
      .on_key_down((e, cx) => {
        if (e.key === "down") this.at = (this.at + 1) % list.length;
        else if (e.key === "up") this.at = (this.at + list.length - 1) % list.length;
        else if (e.key === "enter") this.choose(this.at, cx);
        else if (e.key === "escape") closeOverlay(props().overlay);
        else return;
        cx.notify();
      })
      .children(
        list.map((it, i) =>
          v_flex()
            .flex_none()
            .when(it.divider, (el) => el.child(div().mx(7).my(4).h(1).bg(t.border)))
            .child(
              h_flex()
                .id(`adam-mi-${it.id}`)
                .h(31)
                .px(8)
                .when(it.indent, (el) => el.pl(14))
                .gap(9)
                .rounded(7)
                .items_center()
                .text_color(it.enabled === false ? t.dim : t.foreground)
                .when(i === this.at, (el) => el.bg(t.selected))
                .when(it.enabled !== false, (el) => el.hover((s) => s.bg(t.hover)).cursor_pointer())
                .on_click((_e, cx) => this.choose(i, cx))
                .child(it.icon)
                .child(div().flex_1().child(it.label))
                .when(Boolean(it.hint), (el) => el.child(div().text_size(11).text_color(t.dim).child(it.hint)))
                .when(Boolean(it.chevron), (el) => el.child(icon(`chevron-${it.chevron}`, 12))),
            )
            ,
        ),
      );
  }
}
