// ADAM Notes panel: one Markdown note for each space. Go to a space and its note is the one shown.
//   Edit     the Markdown, coloured as you write it; it saves itself a moment after you stop typing.
//   Preview  rendered, with `- [ ]` boxes you can tick.
//   Right-click the note: "Send to an agent" lists the agents of this space (icon, then title) and
//            sends them the selection, or the whole note (the menu is in mods/adam-menu).
//   Inbox    other mods leave things for Notes in shared("adam-notes.inbox"), a list of
//            { title, text, space }; each is added to the end of that space's note (the agent
//            menu's "Add to Notes").
// A space's note is the plain file data/adam-notes/<space>.md in the Herdr home. A change made to it
// elsewhere is picked up every few seconds. Notes from the earlier list version stay in that folder;
// a note that was linked to a space becomes that space's note the first time the space is shown.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState, TextView } from "gpui-base";
import { theme, appHome, run, exec, readTextFile, writeTextFile, window, checking, layout, spaces, agents, openOverlay, shared, setShared } from "herdr";
import { panelShown } from "./panel-shown.js";

// ADAM Settings (Notes tab) writes shared("adam.cfg")["adam-notes"].
const cfg = (key, fallback) => {
  const v = shared("adam.cfg")?.["adam-notes"]?.[key];
  return typeof v === typeof fallback && (typeof v !== "number" || (Number.isFinite(v) && v > 0)) ? v : fallback;
};
let SAVE_MS = 800;
let REFRESH_MS = 3000;
const WATCH_MS = 300;
const SELECTION_MS = 120;
const INBOX_MS = 1000;
let NOTICE_MS = 4000;
const INBOX_KEY = "adam-notes.inbox";

const slash = (path) => path.split("\\").join("/");
const DIR = () => slash(`${appHome()}/data/adam-notes`);
const keyOf = (space) => String(space).replace(/[^A-Za-z0-9_-]/g, "_");
const fileOf = (space) => `${DIR()}/${keyOf(space)}.md`;
const islands = () => (layout()?.children ?? []).some((c) => c.id === "sidebar" && c.gap === 12);
const icon = (name, size = 14) => svg(`mods/adam-notes/icons/${name}.svg`).size(size).flex_none();
const activeSpace = () => spaces().find((s) => s.active) ?? null;

export default class AdamNotes extends View {
  init(_props, cx) {
    const t = theme();
    SAVE_MS = cfg("autosave_ms", 800);
    REFRESH_MS = cfg("refresh_ms", 3000);
    NOTICE_MS = cfg("notice_ms", 4000);
    this.space = null; // the id of the space whose note is shown
    this.mode = "edit"; // edit | preview
    this.base = null; // the note as it is on disk (null: no file yet)
    this.dirty = false;
    this.status = "saved"; // saved | dirty | saving | conflict
    this.loading = true;
    this.settingValue = false;
    this.notice = null;
    this.edit = EditorState.new({
      language: "markdown",
      value: "",
      readonly: false,
      soft_wrap: cfg("wrap", true),
      line_numbers: cfg("line_numbers", false),
      folding: false,
      font_size: cfg("font_size", 13.5),
      syntax: {
        heading: t.accent ?? t.ansi4,
        strong: t.foreground,
        emphasis: t.foreground,
        code: t.ansi2,
        quote: t.dim,
        list: t.ansi5,
        link: t.ansi4,
        comment: t.dim,
        string: t.ansi2,
        keyword: t.ansi5,
      },
    });
    this.edit.on("change", (_e, cx) => {
      if (this.settingValue || this.loading || !this.space) return;
      this.dirty = this.edit.value() !== (this.base ?? "");
      if (this.dirty) {
        this.status = "dirty";
        const token = (this.timer = Symbol());
        cx.timer.after(SAVE_MS, (cx) => {
          if (this.timer === token) this.save(cx);
        });
      } else this.status = "saved";
      cx.notify();
    });
    if (checking()) return;
    // Hidden, the panel has nothing to follow: it catches up on the first tick after it shows again.
    cx.timer.every(WATCH_MS, (cx) => { if (panelShown("adam-notes")) this.watch(cx); });
    cx.timer.every(SELECTION_MS, (cx) => {
      if (panelShown("adam-notes")) this.trackSelection();
      this.takePaste(cx);
    });
    cx.timer.every(REFRESH_MS, (cx) => { if (panelShown("adam-notes")) this.refresh(cx); });
    cx.timer.every(INBOX_MS, (cx) => this.takeInbox(cx));
  }

  // ---- files ------------------------------------------------------------------------------

  async ensureDir() {
    const windows = window()?.platform === "windows";
    const command = windows
      ? ["powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `New-Item -ItemType Directory -Force '${DIR()}' | Out-Null`]]
      : ["mkdir", ["-p", DIR()]];
    await exec(command[0], command[1], { timeout: 10000 }).catch(() => null);
  }

  // Writes a file, making the folder if that is what was missing.
  async write(path, text, expected) {
    try {
      await writeTextFile(path, text, expected);
    } catch {
      await this.ensureDir();
      await writeTextFile(path, text, expected);
    }
  }

  // A note of the earlier list version that was linked to the space, for a space with no file yet.
  async legacy(space) {
    try {
      const list = JSON.parse((await readTextFile(`${DIR()}/index.json`).catch(() => null)) ?? "{}")?.notes ?? [];
      const old = list.filter((n) => n.space === space).sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0))[0];
      return old ? await readTextFile(`${DIR()}/${old.id}.md`).catch(() => null) : null;
    } catch {
      return null;
    }
  }

  // Puts text in the editor without it counting as typing.
  show(text) {
    this.settingValue = true;
    this.edit.set_value(text);
    this.settingValue = false;
    this.dirty = false;
    this.status = "saved";
  }

  // Follows the space in front: its note is read and shown, the one before saved first.
  watch(cx) {
    const now = activeSpace();
    if (!now || now.id === this.space || this.switching) return;
    this.switching = true;
    const leaving = this.space;
    const previous = this.dirty ? this.edit.value() : null;
    const base = this.base;
    this.loading = true;
    this.timer = null;
    cx.spawn(async (cx) => {
      if (leaving && previous !== null) await this.write(fileOf(leaving), previous, base).catch(() => null);
      let text = await readTextFile(fileOf(now.id)).catch(() => null);
      // No file yet: an old linked note is taken over. It is not on disk as this file, so the base
      // stays null (a save creates the file) and it is saved at once.
      const taken = text === null ? await this.legacy(now.id) : null;
      if (taken !== null) text = taken;
      this.space = now.id;
      this.base = taken !== null ? null : text;
      this.show(text ?? "");
      if (taken !== null) {
        this.dirty = true;
        this.status = "dirty";
      }
      this.mode = "edit";
      this.loading = false;
      this.switching = false;
      cx.notify();
      if (taken !== null) this.save(cx);
    });
  }

  save(cx) {
    if (!this.space || !this.dirty || this.saving || this.loading) return;
    const space = this.space;
    const text = this.edit.value();
    this.saving = true;
    this.status = "saving";
    cx.notify();
    cx.spawn(async (cx) => {
      let ok = false;
      try {
        await this.write(fileOf(space), text, this.base);
        ok = true;
      } catch {
        // Changed elsewhere since it was read: the disk's text becomes the base, so the next save is this page's.
        if (this.space === space) this.base = await readTextFile(fileOf(space)).catch(() => null);
      }
      this.saving = false;
      if (this.space === space) {
        if (ok) {
          this.base = text;
          this.dirty = this.edit.value() !== text;
          this.status = this.dirty ? "dirty" : "saved";
        } else this.status = "conflict";
      }
      cx.notify();
      if (ok && this.dirty) this.save(cx);
    });
  }

  // Picks up an edit made to the file elsewhere, unless there is something unsaved here.
  refresh(cx) {
    if (!this.space || this.loading || this.saving || this.dirty || this.busy) return;
    const space = this.space;
    this.busy = true;
    cx.spawn(async (cx) => {
      const disk = await readTextFile(fileOf(space)).catch(() => null);
      this.busy = false;
      if (disk !== null && disk !== this.base && this.space === space && !this.dirty) {
        this.base = disk;
        this.show(disk);
        cx.notify();
      }
    });
  }

  say(text, cx) {
    this.notice = text;
    cx.timer.after(NOTICE_MS, (cx) => {
      if (this.notice === text) this.notice = null;
      cx.notify();
    });
    cx.notify();
  }

  // ---- what the person does ----------------------------------------------------------------

  // What is selected in the editor, remembered a moment: a right-click moves the cursor before it is
  // handled, so the selection is read here, a few times a second, while it still stands.
  trackSelection() {
    const range = this.mode === "edit" ? this.edit.selected_range?.() : null;
    this.sel = range && range.end > range.start ? this.edit.value().slice(range.start, range.end) : null;
  }

  // Right-click: one entry, "Send to an agent", which opens the list of this space's agents (the
  // menu is in mods/adam-menu). What goes is the selection, copied; with none, a reference to the
  // note's file. Either way it is only put in the agent's input: nothing is submitted.
  sendMenu(cx) {
    if (!this.space) return;
    const range = this.mode === "edit" ? this.edit.selected_range?.() : null;
    const value = this.edit.value();
    const now = range && range.end > range.start ? value.slice(range.start, range.end) : "";
    const picked = now.trim() ? now : (this.sel ?? "");
    this.save(cx); // a reference is only good if the file holds what is on screen
    const count = Math.max(1, agents().filter((a) => a.space === this.space).length);
    openOverlay({
      mod: "adam-menu",
      kind: "popup",
      width: 250,
      height: (count + 1) * 31 + 12,
      props: {
        kind: "notes-send",
        target: { space: this.space, name: activeSpace()?.name ?? "", selection: picked.trim() ? picked : "", path: slash(fileOf(this.space)), has: Boolean(value.trim()) },
      },
    });
  }

  // "Send to an agent" (mods/adam-menu) leaves { pane, text }: the text is copied, the agent's pane
  // gets the keyboard, and it is pasted there. Pasted only: nothing is submitted.
  takePaste(cx) {
    const ask = shared("adam-notes.paste");
    if (!ask || ask.at === this.pasteSeen) return;
    this.pasteSeen = ask.at;
    if (Date.now() - ask.at > 5000 || !ask.pane || !ask.text) return;
    cx.write_to_clipboard(ask.text);
    run("pane.focus", { pane: ask.pane });
    cx.timer.after(250, () => run("terminal.paste", {}));
  }

  // Things other mods left for Notes: each goes to the end of its space's note.
  takeInbox(cx) {
    const items = shared(INBOX_KEY);
    if (this.loading || !Array.isArray(items) || !items.length) return;
    setShared(INBOX_KEY, []);
    cx.spawn(async (cx) => {
      for (const item of items) {
        const body = String(item.text ?? "").trim();
        const space = item.space ?? this.space;
        if (!body || !space) continue;
        const block = `${item.title ? `## ${item.title}\n\n` : ""}${body}\n`;
        if (space === this.space) {
          const now = this.edit.value().trimEnd();
          this.edit.set_value(`${now ? `${now}\n\n` : ""}${block}`); // counts as typing, so it saves itself
        } else {
          const disk = await readTextFile(fileOf(space)).catch(() => null);
          await this.write(fileOf(space), `${disk?.trimEnd() ? `${disk.trimEnd()}\n\n` : ""}${block}`, await readTextFile(fileOf(space)).catch(() => null)).catch(() => null);
        }
        this.say(`Added to the note of ${spaces().find((s) => s.id === space)?.name ?? "that space"}.`, cx);
      }
      cx.notify();
    });
  }

  // `- [ ]` and `- [x]`: the line is flipped in the text, which saves like any edit.
  toggleTask(line, cx) {
    const lines = this.edit.value().split("\n");
    const now = lines[line];
    if (now === undefined) return;
    lines[line] = now.replace(/\[( |x|X)\]/, (m, c) => (c === " " ? "[x]" : "[ ]"));
    this.edit.set_value(lines.join("\n"));
    cx.notify();
  }

  // ---- drawing -----------------------------------------------------------------------------

  modeSwitch(t) {
    const pill = (id, text) =>
      div()
        .id(`notes-mode-${id}`)
        .h(24)
        .px(10)
        .rounded(7)
        .flex()
        .items_center()
        .text_size(11.5)
        .cursor_pointer()
        .when(this.mode === id, (el) => el.bg(t.selected).text_color(t.foreground))
        .when(this.mode !== id, (el) => el.text_color(t.muted).hover((s) => s.bg(t.hover)))
        .on_click((_e, cx) => {
          this.mode = id;
          if (id === "edit") this.edit.focus();
          cx.notify();
        })
        .child(text);
    return h_flex().p(2).gap(2).rounded(9).bg(t.raised).border_1().border_color(t.border).child(pill("edit", "Edit")).child(pill("preview", "Preview"));
  }

  // The page rendered; task lines are boxes that can be ticked.
  preview(t) {
    const text = this.edit.value();
    if (!text.trim()) return div().px(18).py(10).text_color(t.dim).child("Nothing here yet. Switch to Edit and write in Markdown.");
    const parts = [];
    let buffer = [];
    let fenced = false;
    const flush = () => {
      if (buffer.some((l) => l.trim())) parts.push({ markdown: buffer.join("\n") });
      buffer = [];
    };
    text.split("\n").forEach((line, i) => {
      if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
      const task = !fenced && /^(\s*)[-*+]\s+\[( |x|X)\]\s+(.*)$/.exec(line);
      if (task) {
        flush();
        parts.push({ line: i, done: task[2] !== " ", label: task[3], indent: Math.min(4, Math.floor(task[1].length / 2)) });
      } else buffer.push(line);
    });
    flush();
    const body = v_flex().id("notes-preview").flex_1().min_h(0).overflow_y_scrollbar().px(18).pb(16).gap(6);
    parts.forEach((part, i) => {
      if (part.markdown !== undefined) {
        body.child(TextView.markdown(`notes-md-${i}-${part.markdown.length}`, part.markdown).text_size(13.5).w_full().min_w(0).scrollable(false).selectable(true));
        return;
      }
      body.child(
        h_flex()
          .id(`notes-task-${part.line}`)
          .gap(9)
          .items_start()
          .pl(part.indent * 16)
          .cursor_pointer()
          .on_click((_e, cx) => this.toggleTask(part.line, cx))
          .child(
            div()
              .size(16)
              .mt(1)
              .flex_none()
              .rounded(5)
              .border_1()
              .border_color(part.done ? t.accent ?? t.working : t.border)
              .when(part.done, (el) => el.bg(t.accent ?? t.working))
              .flex()
              .items_center()
              .justify_center()
              .when(part.done, (el) => el.child(icon("check", 11).text_color(t.background))),
          )
          .child(div().flex_1().min_w(0).text_size(13.5).text_color(part.done ? t.dim : t.foreground).child(part.label)),
      );
    });
    return body;
  }

  render() {
    const t = theme();
    const here = activeSpace();
    return v_flex()
      .id("adam-notes")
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
          .child(div().flex_none().font_semibold().text_size(14).child("Notes"))
          .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(here?.name ?? ""))
          .child(this.modeSwitch(t)),
      )
      .child(
        div()
          .id("notes-body")
          .flex_1()
          .min_h(0)
          .flex()
          .flex_col()
          .on_mouse_down("right", (_e, cx) => this.sendMenu(cx))
          .child(this.mode === "preview" ? this.preview(t) : div().flex_1().min_h(0).px(8).pb(8).child(Editor.new(this.edit).size_full())),
      )
      .when(Boolean(this.notice), (el) =>
        el.child(div().flex_none().px(16).py(8).border_t(1).border_color(t.border).text_size(11.5).text_color(t.muted).child(this.notice)),
      );
  }
}
