// ADAM context menus, opened as popups by the ADAM sidebar.
// props: { kind: "space" | "conversation" | "agent", target }
//   space         target { id }:           Rename, worktrees, Close, then New Conversation
//   conversation  target { id }:           only the New Conversation entries (the space row's +)
//   agent         target { tab, address }: Rename (the tab)
// ↑/↓ move, Enter runs, Esc closes.
import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { run, props, closeOverlay, openOverlay, theme, spaces, panes, exec, knownAgents, terminals, appHome, shared, setShared, agents, hc } from "herdr";

// The agents offered under New Conversation: Terminal plus these program keys.
const AGENTS = [
  { key: "claude", name: "Claude Code" },
  { key: "cursor", name: "Cursor" },
  { key: "antigravity", name: "Antigravity" },
];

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
    if (!["agent", "tab", "agent-note"].includes(p.kind) && p.tab !== "pane")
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
    // An agent's row: put its last prompt, or its last reply, in Notes as a note (see mods/adam-notes).
    if (p.kind === "agent-note") {
      const give = (text) => {
        const inbox = Array.isArray(shared("adam-notes.inbox")) ? shared("adam-notes.inbox") : [];
        setShared("adam-notes.inbox", [...inbox, { title: tg.name || "Agent", text, space: tg.space ?? null }]);
      };
      out.push({
        id: "note-prompt",
        label: "Add last prompt to Notes",
        icon: icon("square-pen"),
        enabled: Boolean(tg.prompt),
        hint: tg.prompt ? "" : "none",
        act: () => give(tg.prompt),
      });
      out.push({
        id: "note-reply",
        label: this.reading ? "Reading…" : "Add last reply to Notes",
        icon: icon("square-pen"),
        enabled: Boolean(tg.claude) && !this.reading,
        hint: tg.claude ? "" : "Claude only",
        keep: true,
        act: (cx) => {
          const overlay = props()?.overlay; // read now: a promise's callback no longer has the popup's props
          this.reading = true;
          cx.notify();
          const pid = terminals().find((x) => x.address === tg.address)?.foreground?.pid;
          exec("pwsh", ["-NoProfile", "-NonInteractive", "-File", `${appHome()}/mods/adam-sidebar/last-reply.ps1`, pid ? String(pid) : "", tg.cwd ?? ""], { timeout: 20000 })
            .then((r) => {
              try { const text = JSON.parse(r.stdout.trim().split("\n").pop()).text; if (text) give(text); } catch { /* nothing to add */ }
            })
            .catch(() => {})
            .finally(() => closeOverlay(overlay));
        },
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

  choose(i, cx) {
    const it = this.rows()[i];
    if (!it || it.enabled === false) return;
    if (!it.keep) closeOverlay(props()?.overlay);
    it.act(cx);
    cx.notify();
  }

  render() {
    const t = theme();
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
            ),
        ),
      );
  }
}
