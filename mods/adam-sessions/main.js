// ADAM Sessions panel: the earlier Claude Code and Cursor sessions of the folder you are working in,
// newest first. Press one and it resumes in a new tab of the same space (`claude --resume <id>`, or
// `agent --resume <id>` for Cursor, the commands Herdr already knows for those programs).
//   The folder follows the focused terminal (the panel itself taking focus leaves it as it was).
//   list-sessions.ps1 reads the sessions (Claude: ~/.claude/projects, Cursor: ~/.cursor/chats); this
//   file polls, draws and resumes. Up to 20 of each program; refreshed every two minutes or with the
//   refresh button. Spaces on another machine show nothing.
//   Search filters the list by title. Right-click a session: Rename, which renames it for real, the way
//   each program does (rename-session.ps1: Claude Code's transcript gets its /rename lines, Cursor's
//   chat gets a new title). The menu is in mods/adam-menu; it leaves the request in
//   shared("adam-sessions.rename") for this panel, which asks for the new name in the row itself.
import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, Input, InputState } from "gpui-base";
import { theme, appHome, home, exec, run, focused, panes, spaces, knownAgents, layout, openOverlay, shared, setShared } from "herdr";
import { panelShown } from "./panel-shown.js";

const LIMIT = 20;
const TRACK_MS = 800;
const REFRESH_MS = 120000;
const NAMES = { claude: "Claude Code", cursor: "Cursor" };

const slash = (path) => String(path ?? "").split("\\").join("/");
const islands = () => (layout()?.children ?? []).some((c) => c.id === "sidebar" && c.gap === 12);
const icon = (name, size = 14) => svg(`mods/adam-sessions/icons/${name}.svg`).size(size).flex_none();
const same = (a, b) => slash(a).replace(/\/+$/, "").toLowerCase() === slash(b).replace(/\/+$/, "").toLowerCase();
const short = (folder) => {
  const h = slash(home()).replace(/\/+$/, "");
  const f = slash(folder);
  return f.toLowerCase() === h.toLowerCase() ? "~" : f.toLowerCase().startsWith(`${h.toLowerCase()}/`) ? `~${f.slice(h.length)}` : f;
};
const ago = (ms) => {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
};

export default class AdamSessions extends View {
  init(_props, cx) {
    this.folder = null; // the folder whose sessions are listed
    this.space = null; // the space it belongs to
    this.machine = null;
    this.items = null; // null: not read yet
    this.loading = false;
    this.problem = null;
    this.programs = []; // from knownAgents(): the icon and the command of claude and cursor
    this.notice = null;
    this.readAt = 0;
    this.renaming = null; // "program:id" of the row being renamed
    this.renameSeen = 0;
    this.search = InputState.new({ placeholder: "Search sessions" });
    this.search.on("change", (_e, cx) => cx.notify());
    this.name = InputState.new({ placeholder: "Session name" });
    this.name.on("submit", (_e, cx) => this.saveName(cx));
    cx.spawn(async (cx) => {
      this.programs = (await knownAgents().catch(() => [])).filter((p) => NAMES[p.key]);
      cx.notify();
    });
    this.track(cx);
    cx.timer.every(TRACK_MS, (cx) => { if (panelShown("adam-sessions")) this.track(cx); });
    cx.timer.every(250, (cx) => this.takeRename(cx));
  }

  // The folder of the focused terminal; the first terminal of the space in front until one is.
  track(cx) {
    const f = focused();
    const pane = f ? panes().find((p) => p.pane === f.pane) : null;
    let cwd = null;
    let space = null;
    if (pane?.cwd && !pane.mod) {
      cwd = pane.cwd;
      space = spaces().find((s) => (s.tabs ?? []).some((t) => t.id === pane.tab)) ?? null;
    } else if (!this.folder) {
      space = spaces().find((s) => s.active) ?? null;
      const tabs = new Set((space?.tabs ?? []).map((t) => t.id));
      cwd = panes().find((p) => tabs.has(p.tab) && p.cwd && !p.mod)?.cwd ?? space?.folder ?? null;
    }
    if (cwd && (!this.folder || !same(cwd, this.folder))) {
      this.folder = cwd;
      this.space = space?.id ?? null;
      this.machine = space?.machine ?? null;
      this.items = null;
      this.load(cx);
    } else if (space && space.id !== this.space) {
      this.space = space.id;
      this.machine = space.machine ?? null;
    }
    if (this.folder && Date.now() - this.readAt > REFRESH_MS) this.load(cx);
  }

  load(cx) {
    if (!this.folder || this.loading) return;
    if (this.machine) {
      this.items = [];
      return cx.notify();
    }
    const folder = this.folder;
    this.loading = true;
    this.readAt = Date.now();
    cx.notify();
    cx.spawn(async (cx) => {
      const script = `${slash(appHome())}/mods/adam-sessions/list-sessions.ps1`;
      const result = await exec("pwsh", ["-NoProfile", "-NonInteractive", "-File", script, "-Folder", folder, "-Limit", String(LIMIT)], { timeout: 30000 }).catch(() => null);
      this.loading = false;
      if (this.folder !== folder) return this.load(cx); // the folder changed while this ran
      try {
        const list = JSON.parse(String(result?.stdout ?? "").trim().split("\n").pop());
        this.items = Array.isArray(list) ? list : [];
        this.problem = null;
      } catch {
        this.problem = result ? "The sessions couldn't be read." : "The sessions couldn't be read. This needs pwsh (PowerShell 7) on your PATH.";
        this.items ??= [];
      }
      cx.notify();
    });
  }

  // The menu's Rename leaves { at, program, id, title }: that row turns into a field for the name.
  takeRename(cx) {
    const ask = shared("adam-sessions.rename");
    if (!ask || ask.at === this.renameSeen) return;
    this.renameSeen = ask.at;
    if (Date.now() - ask.at > 5000 || !this.items?.some((i) => i.program === ask.program && i.id === ask.id)) return;
    this.renaming = `${ask.program}:${ask.id}`;
    this.name.set_value(ask.title ?? "");
    cx.notify();
    this.name.focus();
  }

  cancelName(cx) {
    if (!this.renaming) return;
    this.renaming = null;
    cx.notify();
  }

  saveName(cx) {
    const key = this.renaming;
    const item = this.items?.find((i) => `${i.program}:${i.id}` === key);
    const title = this.name.value().replace(/\s+/g, " ").trim();
    this.renaming = null;
    cx.notify();
    if (!item || !title || title === item.title) return;
    const was = item.title;
    item.title = title; // shown at once; put back if it fails
    const here = `${slash(appHome())}/mods/adam-sessions`;
    cx.spawn(async (cx) => {
      // Claude: a line in its transcript (PowerShell). Cursor: its sqlite store (Node).
      const result = await (item.program === "cursor"
        ? exec("node", [`${here}/rename-cursor.mjs`, item.id, title], { timeout: 20000 })
        : exec("pwsh", ["-NoProfile", "-NonInteractive", "-File", `${here}/rename-session.ps1`, "-Program", item.program, "-Id", item.id, "-Folder", this.folder ?? "", "-Title", title], { timeout: 20000 })
      ).catch(() => null);
      let answer = null;
      try { answer = JSON.parse(String(result?.stdout ?? "").trim().split("\n").pop()); } catch { /* no answer */ }
      if (!answer?.ok) {
        item.title = was;
        this.say(`It couldn't be renamed: ${answer?.error ?? "no answer (is node or pwsh on your PATH?)"}.`, cx);
      } else this.readAt = 0; // read again on the next look
      cx.notify();
    });
  }

  say(text, cx) {
    this.notice = text;
    cx.timer.after(4000, (cx) => {
      if (this.notice === text) this.notice = null;
      cx.notify();
    });
    cx.notify();
  }

  // A new tab in the same space and folder, running the program with its resume option.
  resume(item, cx) {
    const prog = this.programs.find((p) => p.key === item.program);
    if (!prog?.run?.length) return this.say(`${NAMES[item.program]} isn't set up in Herdr.`, cx);
    if (prog.installed === false) return this.say(`${NAMES[item.program]} isn't installed.`, cx);
    run("tab.new", { ...(this.space ? { space: this.space } : {}), folder: this.folder, name: item.title, argv: [...prog.run, "--resume", item.id] });
  }

  mark(program, t) {
    const prog = this.programs.find((p) => p.key === program);
    if (!prog?.icon) return div().size(16).flex_none();
    return prog.tint ? svg(prog.icon).size(16).flex_none().text_color(t.foreground) : image(prog.icon).size(16).flex_none();
  }

  row(item, t) {
    if (this.renaming === `${item.program}:${item.id}`)
      return h_flex()
        .id(`ses-edit-${item.id}`)
        .flex_none()
        .px(10)
        .py(7)
        .gap(10)
        .rounded(8)
        .items_center()
        .bg(t.hover)
        .on_key_down((e, cx) => {
          if (e.key === "escape") this.cancelName(cx);
        })
        .child(this.mark(item.program, t))
        .child(
          Input.new(this.name)
            .id("ses-name")
            .flex_1()
            .min_w(0)
            .h(26)
            .px(8)
            .rounded(6)
            .border_1()
            .border_color(t.border)
            .bg(t.input)
            .text_size(12.5)
            .text_color(t.foreground),
        );
    const meta = [NAMES[item.program] ?? item.program, ago(item.updated ?? 0), item.branch].filter(Boolean).join(" · ");
    return h_flex()
      .id(`ses-${item.program}-${item.id}`)
      .flex_none()
      .px(10)
      .py(7)
      .gap(10)
      .rounded(8)
      .items_center()
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.resume(item, cx))
      .on_mouse_down("right", () =>
        openOverlay({ mod: "adam-menu", kind: "popup", width: 180, height: 50, props: { kind: "session", target: { program: item.program, id: item.id, title: item.title } } }),
      )
      .child(this.mark(item.program, t))
      .child(
        v_flex()
          .flex_1()
          .min_w(0)
          .gap(1)
          .child(div().min_w(0).truncate().font_medium().text_size(13).child(item.title || "Untitled session"))
          .child(div().min_w(0).truncate().text_size(11).text_color(t.dim).child(meta)),
      );
  }

  render() {
    const t = theme();
    const list = v_flex().id("sessions-list").flex_1().min_h(0).overflow_y_scrollbar().px(8).pb(8).gap(2);
    if (this.machine) list.child(div().px(10).py(14).text_size(12).text_color(t.dim).child("Sessions of a space on another machine can't be listed here."));
    else if (!this.folder) list.child(div().px(10).py(14).text_size(12).text_color(t.dim).child("Focus a terminal to see its folder's sessions."));
    else if (this.items === null) list.child(div().px(10).py(14).text_size(12).text_color(t.dim).child("Loading…"));
    else if (this.problem && !this.items.length) list.child(div().px(10).py(14).text_size(12).text_color(t.blocked).child(this.problem));
    else if (!this.items.length) list.child(div().px(10).py(14).text_size(12).text_color(t.dim).child("No Claude Code or Cursor sessions in this folder yet."));
    else {
      const query = this.search.value().trim().toLowerCase();
      const shown = query ? this.items.filter((i) => `${i.title} ${NAMES[i.program] ?? ""} ${i.branch ?? ""}`.toLowerCase().includes(query)) : this.items;
      if (!shown.length) list.child(div().px(10).py(14).text_size(12).text_color(t.dim).child("No session matches that."));
      for (const item of shown) list.child(this.row(item, t));
    }
    return v_flex()
      .id("adam-sessions")
      .size_full()
      .min_w(0)
      .min_h(0)
      .overflow_hidden()
      .bg(t.background)
      .text_color(t.foreground)
      .text_size(13)
      .rounded(islands() ? 14 : 10)
      .border_1()
      .border_color(t.border)
      .child(
        h_flex()
          .flex_none()
          .h(52)
          .px(16)
          .items_center()
          .gap(10)
          .child(div().flex_none().font_semibold().text_size(14).child("Sessions"))
          .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(this.folder ? short(this.folder) : ""))
          .child(
            div()
              .id("sessions-refresh")
              .size(26)
              .flex_none()
              .rounded(7)
              .flex()
              .items_center()
              .justify_center()
              .cursor_pointer()
              .text_color(t.muted)
              .hover((s) => s.bg(t.hover).text_color(t.foreground))
              .on_click((_e, cx) => this.load(cx))
              .child(icon("refresh", 14).when(this.loading, (el) => el.spin(900))),
          ),
      )
      .child(
        div().flex_none().px(12).pb(8).child(
          Input.new(this.search)
            .id("sessions-search")
            .w_full()
            .h(28)
            .px(10)
            .rounded(8)
            .border_1()
            .border_color(t.border)
            .bg(t.input)
            .text_size(12)
            .text_color(t.foreground),
        ),
      )
      .child(list)
      .when(Boolean(this.notice), (el) =>
        el.child(div().flex_none().px(16).py(8).border_t(1).border_color(t.border).text_size(11.5).text_color(t.muted).child(this.notice)),
      );
  }
}
