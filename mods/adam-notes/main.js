// ADAM Notes panel: Markdown notes for the side panel.
//   List     every note, pinned first: search, "This space" and "Pinned" filters, + New.
//   Note     one note as Markdown: Edit (coloured as you write) or Preview (rendered, with `- [ ]`
//            boxes you can tick). It saves itself a moment after you stop typing. Pin it, link it to
//            the space you are in, send it (or the selection) to a running agent, or delete it.
//   Inbox    other mods leave things for Notes in shared("adam-notes.inbox"), a list of
//            { title, text, space? } (the agent menu's "Add to Notes"); each becomes a note.
// Every note is a plain file, data/adam-notes/<id>.md in the Herdr home, and index.json lists them
// (title, pinned, linked space). The first note of the old single page, notes.md, is kept as a note.
// Changes made to the files elsewhere are picked up every few seconds.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState, Input, InputState, TextView } from "gpui-base";
import { theme, appHome, exec, readTextFile, writeTextFile, window, checking, layout, spaces, agents, hc, shared, setShared } from "herdr";

const SAVE_MS = 800;
const REFRESH_MS = 3000;
const INBOX_MS = 1000;
const NOTICE_MS = 4000;
const LEGACY = "notes"; // the id of the old single page, notes.md
const INBOX_KEY = "adam-notes.inbox";

const slash = (path) => path.split("\\").join("/");
const DIR = () => slash(`${appHome()}/data/adam-notes`);
const INDEX = () => `${DIR()}/index.json`;
const fileOf = (id) => `${DIR()}/${id}.md`;
const islands = () => (layout()?.children ?? []).some((c) => c.id === "sidebar" && c.gap === 12);
const icon = (name, size = 14) => svg(`mods/adam-notes/icons/${name}.svg`).size(size).flex_none();

// What a note is called: its first line, without the Markdown in front of it.
const titleOf = (text) => {
  for (const line of String(text ?? "").split("\n")) {
    const clean = line.replace(/^\s*(#{1,6}\s+|>\s*|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+)/, "").replace(/[*_`]/g, "").trim();
    if (clean) return clean.slice(0, 60);
  }
  return "Untitled";
};
const words = (text) => {
  const n = text.trim() ? text.trim().split(/\s+/).length : 0;
  return `${n} word${n === 1 ? "" : "s"}`;
};
// The line under a title in the list: around the match when searching, else the text after the title.
const snippetOf = (text, query) => {
  const flat = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!flat) return "";
  const at = query ? flat.toLowerCase().indexOf(query) : -1;
  if (at > 30) return `…${flat.slice(at - 25, at + 90)}`;
  const own = flat.indexOf(titleOf(text));
  return flat.slice(own >= 0 && own < 4 ? own + titleOf(text).length : 0, 140).trim();
};
const ago = (ms) => {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
};
const parseIndex = (raw) => {
  try {
    const list = JSON.parse(raw)?.notes;
    return Array.isArray(list) ? list.filter((n) => n && typeof n.id === "string") : null;
  } catch {
    return null;
  }
};
const dump = (list) => `${JSON.stringify({ notes: list }, null, 1)}\n`;

export default class AdamNotes extends View {
  init(_props, cx) {
    const t = theme();
    this.view = "list"; // list | note
    this.mode = "edit"; // edit | preview
    this.filter = "all"; // all | space | pinned
    this.index = []; // [{ id, title, updated, space, pinned }]
    this.texts = new Map(); // id -> the text as it is on disk (null: not saved yet)
    this.indexRaw = null;
    this.queue = Promise.resolve();
    this.open = null;
    this.dirty = false;
    this.status = "saved"; // saved | dirty | saving | conflict | error
    this.ready = false;
    this.settingValue = false;
    this.sendOpen = false;
    this.confirm = null;
    this.notice = null;
    this.edit = EditorState.new({
      language: "markdown",
      value: "",
      readonly: false,
      soft_wrap: true,
      line_numbers: false,
      folding: false,
      font_size: 13.5,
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
      if (this.settingValue || !this.open) return;
      this.dirty = this.edit.value() !== (this.texts.get(this.open) ?? "");
      if (this.dirty) {
        this.status = "dirty";
        const token = (this.timer = Symbol());
        cx.timer.after(SAVE_MS, (cx) => {
          if (this.timer === token) this.save(cx);
        });
      } else this.status = "saved";
      cx.notify();
    });
    this.search = InputState.new({ placeholder: "Search notes" });
    this.search.on("change", (_e, cx) => cx.notify());
    if (checking()) return;
    cx.spawn(async (cx) => {
      await this.load();
      this.ready = true;
      cx.notify();
      this.takeInbox(cx);
    });
    cx.timer.every(REFRESH_MS, (cx) => this.refresh(cx));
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

  async removeFile(id) {
    const windows = window()?.platform === "windows";
    const command = windows
      ? ["powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `Remove-Item -LiteralPath '${fileOf(id)}' -Force -ErrorAction SilentlyContinue`]]
      : ["rm", ["-f", fileOf(id)]];
    await exec(command[0], command[1], { timeout: 10000 }).catch(() => null);
  }

  // Writes a file, making the folder if that is what was missing.
  async write(path, text, expected) {
    try {
      await writeTextFile(path, text, expected);
    } catch (error) {
      await this.ensureDir();
      await writeTextFile(path, text, expected);
    }
  }

  async load() {
    const raw = await readTextFile(INDEX()).catch(() => null);
    let list = raw ? parseIndex(raw) : null;
    if (!list) {
      // First run: the old single page becomes the first note.
      const legacy = await readTextFile(fileOf(LEGACY)).catch(() => null);
      list = legacy === null ? [] : [{ id: LEGACY, title: titleOf(legacy), updated: Date.now(), space: null, pinned: false }];
      if (list.length) await this.change(() => list);
    } else {
      this.index = list;
      this.indexRaw = raw;
    }
    this.index = list;
    for (const note of list) this.texts.set(note.id, await readTextFile(fileOf(note.id)).catch(() => null));
  }

  // Changes the list of notes on disk, one change at a time, from the file as it is now.
  change(mutate) {
    this.queue = this.queue.then(async () => {
      const raw = await readTextFile(INDEX()).catch(() => null);
      const list = (raw ? parseIndex(raw) : null) ?? this.index;
      const next = mutate(list.map((n) => ({ ...n }))) ?? list;
      const text = dump(next);
      try {
        await this.write(INDEX(), text, raw);
        this.indexRaw = text;
      } catch {
        /* the next change tries again from what is on disk */
      }
      this.index = next;
    });
    return this.queue;
  }

  // Picks up what changed on disk: a new or removed note, an edit made elsewhere.
  refresh(cx) {
    if (!this.ready || this.saving || this.busy) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      let changed = false;
      try {
        const raw = await readTextFile(INDEX()).catch(() => null);
        if (raw && raw !== this.indexRaw) {
          const list = parseIndex(raw);
          if (list) {
            this.index = list;
            this.indexRaw = raw;
            changed = true;
          }
        }
        for (const note of this.index) {
          const disk = await readTextFile(fileOf(note.id)).catch(() => null);
          if (disk === null || disk === this.texts.get(note.id)) continue;
          if (this.open === note.id && this.dirty) continue; // what is being typed wins until it is saved
          this.texts.set(note.id, disk);
          changed = true;
          if (this.open === note.id) this.show(disk);
        }
        if (this.open && !this.index.some((n) => n.id === this.open)) this.back(cx);
      } finally {
        this.busy = false;
      }
      if (changed) cx.notify();
    });
  }

  // Puts text in the editor without it counting as typing.
  show(text) {
    this.settingValue = true;
    this.edit.set_value(text);
    this.settingValue = false;
    this.dirty = false;
    this.status = "saved";
  }

  // ---- what the person does ----------------------------------------------------------------

  openNote(id, cx) {
    this.save(cx);
    this.open = id;
    this.view = "note";
    this.mode = "edit";
    this.sendOpen = false;
    this.confirm = null;
    this.show(this.texts.get(id) ?? "");
    cx.notify();
    this.edit.focus();
  }

  back(cx) {
    this.save(cx);
    this.view = "list";
    this.open = null;
    this.sendOpen = false;
    this.confirm = null;
    cx.notify();
  }

  activeSpace() {
    return spaces().find((s) => s.active)?.id ?? null;
  }

  newNote(cx) {
    const id = `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const entry = { id, title: "Untitled", updated: Date.now(), space: this.filter === "space" ? this.activeSpace() : null, pinned: false };
    this.texts.set(id, null);
    this.index = [entry, ...this.index];
    this.change((list) => [entry, ...list.filter((n) => n.id !== id)]);
    this.openNote(id, cx);
  }

  save(cx) {
    const id = this.open;
    if (!id || !this.dirty || this.saving) return;
    const text = this.edit.value();
    const base = this.texts.get(id) ?? null;
    this.saving = true;
    this.status = "saving";
    cx.notify();
    cx.spawn(async (cx) => {
      let ok = false;
      try {
        await this.write(fileOf(id), text, base);
        ok = true;
      } catch {
        // Changed elsewhere since it was read: take the disk's text as the base, so the next save is this page's.
        this.texts.set(id, (await readTextFile(fileOf(id)).catch(() => null)) ?? null);
      }
      this.saving = false;
      if (ok) {
        this.texts.set(id, text);
        this.change((list) => list.map((n) => (n.id === id ? { ...n, title: titleOf(text), updated: Date.now() } : n)));
        this.dirty = this.open === id && this.edit.value() !== text;
        this.status = this.dirty ? "dirty" : "saved";
      } else {
        this.status = "conflict";
      }
      cx.notify();
      if (ok && this.dirty) this.save(cx);
    });
  }

  togglePin(id, cx) {
    this.index = this.index.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n));
    this.change((list) => list.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)));
    cx.notify();
  }

  toggleSpace(id, cx) {
    const space = this.index.find((n) => n.id === id)?.space ? null : this.activeSpace();
    this.index = this.index.map((n) => (n.id === id ? { ...n, space } : n));
    this.change((list) => list.map((n) => (n.id === id ? { ...n, space } : n)));
    cx.notify();
  }

  // Two presses: the first asks, the second deletes.
  remove(id, cx) {
    if (this.confirm !== id) {
      this.confirm = id;
      cx.timer.after(3000, (cx) => {
        if (this.confirm === id) {
          this.confirm = null;
          cx.notify();
        }
      });
      cx.notify();
      return;
    }
    this.confirm = null;
    this.timer = null;
    this.dirty = false;
    this.view = "list";
    this.open = null;
    this.texts.delete(id);
    this.index = this.index.filter((n) => n.id !== id);
    this.change((list) => list.filter((n) => n.id !== id));
    this.removeFile(id);
    cx.notify();
  }

  say(text, cx) {
    this.notice = text;
    cx.timer.after(NOTICE_MS, (cx) => {
      if (this.notice === text) this.notice = null;
      cx.notify();
    });
    cx.notify();
  }

  // The selection, else the whole note.
  outgoing() {
    const text = this.edit.value();
    const range = this.edit.selected_range?.();
    const part = range && range.end > range.start ? text.slice(range.start, range.end) : "";
    return part.trim() ? part : text;
  }

  sendTo(agent, cx) {
    const message = this.outgoing().trim();
    this.sendOpen = false;
    if (!message) return this.say("There is nothing to send yet.", cx);
    cx.notify();
    hc(["send", agent.address, message])
      .then((result) => this.say(result.code === 0 ? `Sent to ${agent.tab_name || agent.program?.name || "the agent"}.` : "It couldn't be sent.", cx))
      .catch(() => this.say("It couldn't be sent.", cx));
  }

  // Things other mods left for Notes: each becomes a note of its own.
  takeInbox(cx) {
    const items = shared(INBOX_KEY);
    if (!this.ready || !Array.isArray(items) || !items.length) return;
    setShared(INBOX_KEY, []);
    cx.spawn(async (cx) => {
      for (const item of items) {
        const body = String(item.text ?? "").trim();
        if (!body) continue;
        const id = `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
        const text = `${item.title ? `# ${item.title}\n\n` : ""}${body}\n`;
        try {
          await this.write(fileOf(id), text, null);
        } catch {
          continue;
        }
        this.texts.set(id, text);
        const entry = { id, title: titleOf(text), updated: Date.now(), space: item.space ?? null, pinned: false };
        this.index = [entry, ...this.index];
        await this.change((list) => [entry, ...list.filter((n) => n.id !== id)]);
        this.say(`Added to Notes: ${entry.title}`, cx);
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

  visible() {
    const query = this.search.value().trim().toLowerCase();
    const active = this.activeSpace();
    return this.index
      .filter((n) => this.filter === "all" || (this.filter === "pinned" ? n.pinned : n.space && n.space === active))
      .filter((n) => !query || `${n.title}\n${this.texts.get(n.id) ?? ""}`.toLowerCase().includes(query))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.updated ?? 0) - (a.updated ?? 0));
  }

  button(t, id, name, label, onClick, { active = false, warn = false } = {}) {
    return h_flex()
      .id(id)
      .h(26)
      .px(8)
      .gap(5)
      .rounded(7)
      .items_center()
      .flex_none()
      .text_size(11.5)
      .cursor_pointer()
      .text_color(warn ? t.blocked : active ? t.foreground : t.muted)
      .when(active, (el) => el.bg(t.selected))
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => onClick(cx))
      .child(icon(name, 13))
      .when(Boolean(label), (el) => el.child(div().whitespace_nowrap().child(label)));
  }

  chip(t, id, label, on, onClick) {
    return div()
      .id(id)
      .h(24)
      .px(10)
      .rounded(12)
      .flex()
      .items_center()
      .text_size(11.5)
      .cursor_pointer()
      .when(on, (el) => el.bg(t.selected).text_color(t.foreground))
      .when(!on, (el) => el.text_color(t.muted).hover((s) => s.bg(t.hover)))
      .on_click((_e, cx) => onClick(cx))
      .child(label);
  }

  listView(t) {
    const query = this.search.value().trim().toLowerCase();
    const rows = this.visible();
    const active = this.activeSpace();
    const names = new Map(spaces().map((s) => [s.id, s.name]));
    const list = v_flex().id("notes-list").flex_1().min_h(0).overflow_y_scrollbar().px(8).pb(8).gap(2);
    for (const n of rows) {
      const text = this.texts.get(n.id) ?? "";
      list.child(
        v_flex()
          .id(`notes-row-${n.id}`)
          .flex_none()
          .px(10)
          .py(7)
          .gap(2)
          .rounded(8)
          .cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => this.openNote(n.id, cx))
          .child(
            h_flex()
              .gap(6)
              .items_center()
              .child(div().flex_1().min_w(0).truncate().font_medium().child(n.title || titleOf(text)))
              .when(n.pinned, (el) => el.child(icon("pin", 11).text_color(t.accent ?? t.muted)))
              .when(Boolean(n.space), (el) => el.child(div().flex_none().max_w(90).truncate().text_size(10.5).text_color(n.space === active ? t.accent ?? t.muted : t.dim).child(names.get(n.space) ?? "closed space")))
              .child(div().flex_none().text_size(10.5).text_color(t.dim).child(ago(n.updated ?? 0))),
          )
          .child(div().min_w(0).truncate().text_size(11.5).text_color(t.dim).child(snippetOf(text, query))),
      );
    }
    if (!rows.length)
      list.child(
        div()
          .px(10)
          .py(14)
          .text_size(12)
          .text_color(t.dim)
          .child(query ? "No note matches that." : this.filter === "space" ? "No notes linked to this space yet." : this.filter === "pinned" ? "Nothing pinned." : "No notes yet. Press New to write one."),
      );
    return v_flex()
      .flex_1()
      .min_h(0)
      .child(
        h_flex()
          .flex_none()
          .h(52)
          .px(16)
          .items_center()
          .gap(12)
          .child(div().font_semibold().text_size(14).child("Notes"))
          .child(div().flex_1())
          .child(this.button(t, "notes-new", "plus", "New", (cx) => this.newNote(cx), { active: true })),
      )
      .child(
        div().flex_none().px(12).pb(8).child(
          Input.new(this.search)
            .id("notes-search")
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
      .child(
        h_flex()
          .flex_none()
          .px(12)
          .pb(8)
          .gap(4)
          .child(this.chip(t, "notes-f-all", "All", this.filter === "all", (cx) => { this.filter = "all"; cx.notify(); }))
          .child(this.chip(t, "notes-f-space", "This space", this.filter === "space", (cx) => { this.filter = "space"; cx.notify(); }))
          .child(this.chip(t, "notes-f-pinned", "Pinned", this.filter === "pinned", (cx) => { this.filter = "pinned"; cx.notify(); })),
      )
      .child(list);
  }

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

  noteView(t) {
    const note = this.index.find((n) => n.id === this.open);
    if (!note) return div();
    const label = { saved: "Saved", dirty: "Editing…", saving: "Saving…", conflict: "Changed elsewhere", error: "Not saved" }[this.status];
    const names = new Map(spaces().map((s) => [s.id, s.name]));
    const running = agents();
    const bar = h_flex()
      .flex_none()
      .h(52)
      .px(8)
      .items_center()
      .gap(6)
      .child(this.button(t, "notes-back", "chevron-left", "", (cx) => this.back(cx)))
      .child(div().flex_1().min_w(0).truncate().font_semibold().text_size(14).child(titleOf(this.edit.value())))
      .child(div().flex_none().text_size(11).text_color(this.status === "conflict" || this.status === "error" ? t.blocked : t.dim).child(label))
      .child(this.modeSwitch(t));
    const tools = h_flex()
      .flex_none()
      .px(8)
      .pb(6)
      .gap(2)
      .items_center()
      .child(this.button(t, "notes-pin", "pin", note.pinned ? "Pinned" : "Pin", (cx) => this.togglePin(note.id, cx), { active: note.pinned }))
      .child(
        this.button(
          t,
          "notes-space",
          "link",
          note.space ? names.get(note.space) ?? "Closed space" : "Link space",
          (cx) => this.toggleSpace(note.id, cx),
          { active: Boolean(note.space) },
        ),
      )
      .child(this.button(t, "notes-send", "send", "Send", (cx) => { this.sendOpen = !this.sendOpen; cx.notify(); }, { active: this.sendOpen }))
      .child(div().flex_1())
      .child(div().flex_none().text_size(11).text_color(t.dim).child(words(this.edit.value())))
      .child(this.button(t, "notes-delete", "trash", this.confirm === note.id ? "Delete?" : "", (cx) => this.remove(note.id, cx), { warn: this.confirm === note.id }));
    const send = v_flex()
      .flex_none()
      .mx(8)
      .mb(6)
      .p(4)
      .gap(1)
      .rounded(8)
      .border_1()
      .border_color(t.border)
      .bg(t.raised)
      .child(div().px(8).py(3).text_size(10.5).text_color(t.dim).child("Send the selection, or the whole note, to"));
    for (const a of running)
      send.child(
        h_flex()
          .id(`notes-to-${a.address}`)
          .h(26)
          .px(8)
          .gap(8)
          .rounded(6)
          .items_center()
          .cursor_pointer()
          .text_size(12)
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => this.sendTo(a, cx))
          .child(div().flex_1().min_w(0).truncate().child(a.tab_name || a.program?.name || a.address))
          .child(div().flex_none().text_size(10.5).text_color(t.dim).child(a.space_name ?? "")),
      );
    if (!running.length) send.child(div().px(8).py(5).text_size(12).text_color(t.dim).child("No agent is running."));
    return v_flex()
      .flex_1()
      .min_h(0)
      .child(bar)
      .child(tools)
      .when(this.sendOpen, (el) => el.child(send))
      .child(this.mode === "preview" ? this.preview(t) : div().flex_1().min_h(0).px(8).pb(8).child(Editor.new(this.edit).size_full()));
  }

  render() {
    const t = theme();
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
      .child(this.ready ? (this.view === "note" ? this.noteView(t) : this.listView(t)) : div().p(16).text_color(t.dim).child("Loading…"))
      .when(Boolean(this.notice), (el) =>
        el.child(div().flex_none().px(16).py(8).border_t(1).border_color(t.border).text_size(11.5).text_color(t.muted).child(this.notice)),
      );
  }
}
