// ADAM Git: the diff window. A copy of this mod opened as a dialog (props { role: "diff", root, title, source, ... })
// loads one diff and shows it side by side or inline, with
//   - a list of the changed files on the left (viewed ticks, J / K to move, V marks viewed),
//   - word-level marks inside changed lines and syntax colours,
//   - "Full file" and clickable gaps that open the unchanged lines between hunks,
//   - Stage hunk / Unstage hunk for uncommitted changes (props.stage: "unstaged" | "staged"),
//   - review mode for a branch against a base: notes on lines, "mark reviewed", "since my last review".
// props: source { tool: "git" | "gh", args } or { untracked: path }; content { kind: "work" | "index" | "rev", rev } says
// where the new side of a file can be read from (for the gaps); review { branch, base, tip, last? }.
// Keys: j / k files, s inline or side by side, w full file, v viewed, o open the file, Esc closes.
import { div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, ScrollHandle } from "gpui-base";
import { props, closeOverlay, readTextFile, appHome, exec, setShared } from "herdr";
import * as fs from "fs/promises";
import { git, gh, failure, sh } from "./core.js";
import { parseDiff, splitRows, hunkPatch } from "./diffparse.js";
import { tokenize, langOf } from "./syntax.js";
import { mono, tint, segmented, headIcon, button, field } from "./ui.js";

const CAP_START = 700;
const CAP_FULL = 5000;
const CAP_STEP = 1500;
const GAP_STEP = 80;

// ---- loading ----
export function initDiff(app, cx) {
  const p = props();
  app.mode = localStorage.getItem("diffMode") === "inline" ? "inline" : "split";
  app.full = false;
  app.cap = CAP_START;       // how many diff lines are drawn at once
  app.opened = new Set();    // files whose changes are drawn (the current one always is)
  app.viewed = new Map();     // file name -> the diff signature when it was ticked
  app.gaps = new Map();       // "file:gap" -> lines revealed
  app.contents = new Map();   // file name -> lines of its new side
  app.cur = 0;
  app.note = null;            // an error from staging a hunk
  app.scroll = ScrollHandle.new();
  app.handle = cx.focus_handle();
  app.range = "whole";        // review: "whole" branch or "since" the last review
  app.noteAt = null;          // review: the line a note is being written for
  app.showNotes = false;
  app.noteFocused = false;
  app.noteInput = InputState.new({ placeholder: "Feedback for this line" });
  app.noteInput.on("focus", (_e, cx) => { app.noteFocused = true; cx.notify(); });
  app.noteInput.on("blur", (_e, cx) => { app.noteFocused = false; cx.notify(); });
  app.noteInput.on("submit", (_e, cx) => saveNote(app, cx));
  app.picked = new Set();     // review: notes ticked for copying
  if (p.review) {
    app.reviewKey = `${p.root}|${p.review.branch}|${p.review.base}`;
    app.notes = readJson(`notes:${app.reviewKey}`, []);
    app.lastTip = localStorage.getItem(`reviewed:${app.reviewKey}`) || "";
  }
  loadDiff(app, cx);
  cx.timer.after(300, () => app.handle.focus());
}

const readJson = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) ?? "") ?? fallback; } catch { return fallback; } };

// Whether "Full file" can be offered: a git diff, show or stash diff can be asked for the whole file.
const canFull = (p) => (p.source?.tool === "git" && ["diff", "show", "stash"].includes(p.source.args?.[0])) || Boolean(p.source?.untracked);

function sourceArgs(app, p) {
  if (p.review) {
    const spec = app.range === "since" && app.lastTip ? `${app.lastTip}..${p.review.tip}` : `${p.review.base}...${p.review.tip}`;
    return ["diff", "--no-color", spec];
  }
  return [...(p.source?.args ?? [])];
}

function loadDiff(app, cx) {
  const p = props();
  app.diff = { loading: true, error: null, data: null };
  app.cap = app.full ? CAP_FULL : CAP_START;
  cx.notify();
  cx.spawn(async (cx) => {
    try {
      let text = "";
      if (p.source?.untracked) {
        const body = (await readTextFile(`${p.root}/${p.source.untracked}`)) ?? "";
        const lines = body.split("\n");
        text = `diff --git a/${p.source.untracked} b/${p.source.untracked}\n@@ -0,0 +1,${lines.length} @@\n${lines.map((l) => `+${l}`).join("\n")}`;
      } else {
        const args = sourceArgs(app, p);
        // Full file: git is asked for an enormous amount of context, so the one hunk is the whole file.
        if (app.full && canFull(p)) args.splice(1, 0, "-U1000000");
        const r = await (p.source?.tool === "gh" ? gh : git)(p.root, ...args);
        if (r.code !== 0 && !r.stdout) throw new Error((r.stderr || "No output").trim().split("\n").pop());
        text = r.stdout;
      }
      app.diff = { loading: false, error: null, data: parseDiff(text) };
      app.cur = Math.min(app.cur, Math.max(0, app.diff.data.files.length - 1));
    } catch (e) {
      app.diff = { loading: false, error: String(e?.message ?? e).slice(0, 240), data: null };
    }
    cx.notify();
  });
}

// The new side of a file, for opening gaps: from the working tree, the index or a revision.
function contentOf(app, cx, file) {
  const p = props();
  if (app.contents.has(file.name)) return app.contents.get(file.name);
  app.contents.set(file.name, null);
  const kind = p.content?.kind;
  if (!kind && !p.review) return null;
  cx.spawn(async (cx) => {
    let text = "";
    if (kind === "work") text = (await readTextFile(`${p.root}/${file.name}`)) ?? "";
    else {
      const ref = p.review ? `${p.review.tip}:${file.name}` : kind === "index" ? `:${file.name}` : `${p.content.rev}:${file.name}`;
      const r = await git(p.root, "show", ref);
      text = r.code === 0 ? r.stdout : "";
    }
    app.contents.set(file.name, text.split("\n"));
    cx.notify();
  });
  return null;
}

// ---- actions ----
async function stageHunk(app, cx, file, hunk, reverse) {
  const p = props();
  const dir = `${appHome()}/data/adam-git`.split("\\").join("/");
  await fs.mkdir(dir, { recursive: true });
  const path = `${dir}/hunk-${Date.now()}.patch`;
  await fs.writeFile(path, hunkPatch(file, hunk));
  const r = await git(p.root, "apply", "--cached", "--recount", "--whitespace=nowarn", ...(reverse ? ["--reverse"] : []), path);
  await fs.unlink(path).catch(() => {});
  app.note = r.code === 0 ? null : failure(r);
  if (r.code === 0) setShared("adam-git.refresh", Date.now());
  loadDiff(app, cx);
}

function openFile(app, file) {
  const p = props();
  exec("rundll32.exe", ["url.dll,FileProtocolHandler", `${p.root}/${file.name}`.split("/").join("\\")]).catch(() => {});
}

function toggleViewed(app, cx, advance) {
  const file = app.diff.data?.files[app.cur];
  if (!file) return;
  if (app.viewed.get(file.name) === file.sig) app.viewed.delete(file.name);
  else {
    app.viewed.set(file.name, file.sig);
    if (advance) goTo(app, app.diff.data.files.findIndex((f, i) => i > app.cur && app.viewed.get(f.name) !== f.sig) >= 0
      ? app.diff.data.files.findIndex((f, i) => i > app.cur && app.viewed.get(f.name) !== f.sig) : app.cur);
  }
  cx.notify();
}

function goTo(app, index) {
  const files = app.diff.data?.files ?? [];
  if (!files.length) return;
  app.cur = Math.max(0, Math.min(files.length - 1, index));
  app.opened.add(files[app.cur].name);
  app.scroll.scroll_to_item(app.cur + (app.diff.data.pre.length ? 1 : 0));
}

function key(app, e, cx) {
  const k = e.keystroke ?? e.key;
  if (app.noteFocused) {
    if (k === "escape") { app.noteAt = null; app.handle.focus(); cx.notify(); cx.stop_propagation(); }
    return;
  }
  if (k === "escape") return closeOverlay(props().overlay);
  if (k === "j" || k === "down") { goTo(app, app.cur + 1); cx.notify(); }
  else if (k === "k" || k === "up") { goTo(app, app.cur - 1); cx.notify(); }
  else if (k === "s") { app.mode = app.mode === "split" ? "inline" : "split"; localStorage.setItem("diffMode", app.mode); cx.notify(); }
  else if (k === "w" && canFull(props())) { app.full = !app.full; loadDiff(app, cx); }
  else if (k === "v") toggleViewed(app, cx, true);
  else if (k === "o") { const f = app.diff.data?.files[app.cur]; if (f) openFile(app, f); }
}

// ---- review notes ----
const saveNotes = (app) => localStorage.setItem(`notes:${app.reviewKey}`, JSON.stringify(app.notes));
function saveNote(app, cx) {
  const text = app.noteInput.value().trim();
  const at = app.noteAt;
  if (!at || !text) return;
  app.notes.push({ id: `${Date.now()}`, path: at.name, side: at.side, line: at.line, excerpt: at.text, text, tip: props().review.tip });
  saveNotes(app);
  app.noteInput.set_value("");
  app.noteAt = null;
  app.handle.focus();
  cx.notify();
}
const noteOutdated = (app, n) => {
  const file = app.diff.data?.files.find((f) => f.name === n.path);
  if (!file) return true;
  return !file.hunks.some((h) => h.lines.some((l) => l.text === n.excerpt && (n.side === "l" ? l.a === n.line : l.b === n.line)));
};
function copyNotes(app, cx) {
  const p = props();
  const chosen = app.notes.filter((n) => app.picked.has(n.id));
  const text = [`Review of ${p.review.branch} against ${p.review.base} (tip ${p.review.tip.slice(0, 8)})`, ""]
    .concat(chosen.map((n) => `- ${n.path}:${n.line} (${n.side === "l" ? "before" : "after"}) ${n.text}\n    ${n.excerpt.trim()}`)).join("\n");
  cx.write_to_clipboard(text);
}

// ---- drawing ----
const KIND = (t) => ({ keyword: t.ansi5, string: t.ansi2, number: t.ansi3, comment: t.dim, key: t.ansi4, call: t.ansi4 });

// A line of code as coloured runs. The split into runs (token kinds, the changed words) is worked out once per line
// and kept on it; only the colours are looked up when drawing.
function runsOf(line, lang) {
  if (line._runs) return line._runs;
  const text = line.text;
  const mid = line.w ?? null;
  const tokens = tokenize(text, lang);
  if (!tokens.length && !mid) return (line._runs = null);
  const cuts = new Set([0, text.length]);
  for (const [a, b] of tokens) { cuts.add(a); cuts.add(b); }
  if (mid) { cuts.add(mid[0]); cuts.add(mid[1]); }
  const pts = [...cuts].sort((x, y) => x - y);
  const runs = [];
  let t = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const s = pts[i], e = pts[i + 1];
    while (t < tokens.length && tokens[t][1] <= s) t++;
    const kind = t < tokens.length && tokens[t][0] <= s ? tokens[t][2] : undefined;
    const marked = Boolean(mid && s >= mid[0] && e <= mid[1]);
    const last = runs.at(-1);
    if (last && last.kind === kind && last.marked === marked) last.text += text.slice(s, e);
    else runs.push({ text: text.slice(s, e), kind, marked });
  }
  return (line._runs = runs);
}

function codeLine(t, line, lang, strong) {
  if (!line.text) return div().child(" ");
  const runs = runsOf(line, lang);
  if (!runs) return div().whitespace_nowrap().child(line.text);
  const colors = KIND(t);
  return h_flex().whitespace_nowrap().children(runs.map((r) => div().whitespace_nowrap().child(r.text)
    .when(Boolean(r.kind), (e) => e.text_color(colors[r.kind]))
    .when(r.marked, (e) => e.bg(strong))));
}

const gutter = (t, n, mark) => div().w(40).flex_none().px(4).text_right().text_size(10.5).text_color(mark ? t.accent : t.dim).child(n == null ? "" : `${mark ? "✎" : ""}${n}`);

function palette(t) {
  return {
    add: tint(t.ansi2, "1e"), del: tint(t.blocked, "1e"), strongAdd: tint(t.ansi2, "55"), strongDel: tint(t.blocked, "55"),
  };
}

function noteEditor(app, t, p) {
  return h_flex().w_full().px(12).py(6).gap(6).items_center().bg(t.raised).border_y_1().border_color(t.border)
    .child(div().flex_none().text_size(11).text_color(t.dim).child(`${app.noteAt.name}:${app.noteAt.line}`))
    .child(field(t, "note-field", app.noteInput, app.noteFocused))
    .child(button(t, "note-save", "Save note", (cx) => saveNote(app, cx), { kind: "primary" }))
    .child(button(t, "note-cancel", "Cancel", (cx) => { app.noteAt = null; cx.notify(); }));
}

function startNote(app, cx, file, line, side) {
  app.noteAt = { name: file.name, side, line: side === "l" ? line.a : line.b, text: line.text };
  cx.notify();
  cx.timer.after(50, () => app.noteInput.focus());
}

function rowsOfHunk(app, t, p, file, fi, hunk, hi, lang, pal) {
  const review = Boolean(p.review);
  const noted = (side, line) => review && app.notes.some((n) => n.path === file.name && n.side === side && n.line === (side === "l" ? line.a : line.b));
  const noteHere = (side, line) => app.noteAt && app.noteAt.name === file.name && app.noteAt.side === side && app.noteAt.line === (side === "l" ? line.a : line.b);
  const out = [];
  if (app.mode === "split") {
    const cell = (line, side) => {
      if (!line) return h_flex().flex_1().min_w(0).h(18).bg(t.surface);
      const add = line.t === "add", del = line.t === "del";
      return h_flex().id(`c${fi}-${hi}-${side}-${line.a ?? line.b}`).flex_1().min_w(0).h(18).items_center()
        .bg(add ? pal.add : del ? pal.del : "#00000000")
        .when(review, (e) => e.cursor_pointer().on_click((_e, cx) => startNote(app, cx, file, line, side)))
        .child(gutter(t, side === "l" ? line.a : line.b, noted(side, line)))
        .child(div().flex_1().min_w(0).overflow_hidden().pl(4).child(codeLine(t, line, lang, add ? pal.strongAdd : pal.strongDel)));
    };
    splitRows(hunk).forEach((row, i) => {
      out.push(h_flex().id(`r${fi}-${hi}-${i}`).w_full().child(cell(row.l, "l")).child(div().w(1).flex_none().h(18).bg(t.border)).child(cell(row.r, "r")));
      const side = row.r && app.noteAt && noteHere("r", row.r) ? "r" : row.l && app.noteAt && noteHere("l", row.l) ? "l" : null;
      if (side) out.push(noteEditor(app, t, p));
    });
  } else {
    hunk.lines.forEach((line, i) => {
      const add = line.t === "add", del = line.t === "del";
      const side = del ? "l" : "r";
      out.push(h_flex().id(`i${fi}-${hi}-${i}`).w_full().h(18).items_center()
        .bg(add ? pal.add : del ? pal.del : "#00000000")
        .when(review, (e) => e.cursor_pointer().on_click((_e, cx) => startNote(app, cx, file, line, side)))
        .child(gutter(t, line.a)).child(gutter(t, line.b, noted(side, line)))
        .child(div().w(14).flex_none().text_color(add ? t.ansi2 : del ? t.blocked : t.dim).child(add ? "+" : del ? "−" : " "))
        .child(div().flex_1().min_w(0).overflow_hidden().child(codeLine(t, line, lang, add ? pal.strongAdd : pal.strongDel))));
      if (app.noteAt && noteHere(side, line)) out.push(noteEditor(app, t, p));
    });
  }
  return out;
}

// The unchanged lines between two hunks (or before the first, or after the last): a button, and what has been opened.
function gapRows(app, cx, t, p, file, fi, gi, from, to, offset, lang, atTop) {
  const hidden = to - from + 1;
  if (hidden <= 0) return [];
  const lines = app.contents.get(file.name);
  const key = `${fi}:${gi}`;
  const shown = Math.min(hidden, app.gaps.get(key) ?? 0);
  const out = [];
  const ctx = (n) => {
    const text = lines?.[n - 1] ?? "";
    const row = app.mode === "split"
      ? h_flex().w_full().h(18).items_center().child(h_flex().flex_1().min_w(0).child(gutter(t, n + offset)).child(div().flex_1().min_w(0).overflow_hidden().pl(4).child(codeLine(t, { text }, lang, null))))
        .child(div().w(1).flex_none().h(18).bg(t.border))
        .child(h_flex().flex_1().min_w(0).child(gutter(t, n)).child(div().flex_1().min_w(0).overflow_hidden().pl(4).child(codeLine(t, { text }, lang, null))))
      : h_flex().w_full().h(18).items_center().child(gutter(t, n + offset)).child(gutter(t, n)).child(div().w(14).flex_none())
        .child(div().flex_1().min_w(0).overflow_hidden().child(codeLine(t, { text }, lang, null)));
    return row;
  };
  const revealed = [];
  // Before the first hunk the lines nearest the hunk are shown first; elsewhere those nearest the line above.
  if (atTop === "bottom") for (let n = to - shown + 1; n <= to; n++) revealed.push(ctx(n));
  else for (let n = from; n < from + shown; n++) revealed.push(ctx(n));
  const remaining = hidden - shown;
  const bar = h_flex().id(`gap-${key}`).w_full().h(22).px(12).gap(10).items_center().bg(tint(t.accent, "10")).text_size(11).text_color(t.muted)
    .child(div().flex_none().child(remaining > 0 ? `⋯ ${remaining} unchanged lines` : "unchanged lines"))
    .when(remaining > 0 && Boolean(p.content?.kind || p.review), (e) => e.child(div().id(`gap-more-${key}`).cursor_pointer().text_color(t.accent)
      .on_click((_e, cx) => { app.gaps.set(key, shown + GAP_STEP); contentOf(app, cx, file); cx.notify(); }).child(`Show ${Math.min(GAP_STEP, remaining)} more`))
      .child(div().id(`gap-all-${key}`).cursor_pointer().text_color(t.accent)
        .on_click((_e, cx) => { app.gaps.set(key, hidden); contentOf(app, cx, file); cx.notify(); }).child("Show all")))
    .when(shown > 0, (e) => e.child(div().id(`gap-hide-${key}`).cursor_pointer().text_color(t.muted)
      .on_click((_e, cx) => { app.gaps.set(key, 0); cx.notify(); }).child("Hide")));
  if (atTop === "bottom") { out.push(bar); out.push(...revealed); } else { out.push(...revealed); out.push(bar); }
  return out;
}

function fileBlock(app, cx, t, p, file, fi, pal, ctx) {
  const lang = langOf(file.name);
  const viewed = app.viewed.get(file.name) === file.sig;
  const out = [];
  out.push(h_flex().id(`fh-${fi}`).w_full().h(32).px(12).gap(10).items_center().bg(fi === app.cur ? t.selected : t.raised).border_b(1).border_color(t.border)
    .child(div().flex_1().min_w(0).truncate().text_size(12.5).font_semibold().child(file.name))
    .child(div().text_size(11).text_color(t.ansi2).child(`+${file.add}`))
    .child(div().text_size(11).text_color(t.blocked).child(`−${file.del}`))
    .when(Boolean(p.content?.kind === "work" || p.stage), (e) => e.child(button(t, `fo-${fi}`, "Open", () => openFile(app, file))))
    .child(button(t, `fv-${fi}`, viewed ? "☑ Viewed" : "☐ Viewed", (cx) => { app.cur = fi; toggleViewed(app, cx, false); }, { kind: viewed ? "primary" : "" })));
  const expanded = fi === app.cur || app.opened.has(file.name);
  if (!expanded && !viewed) {
    const rows = file.hunks.reduce((n, h) => n + h.lines.length, 0);
    return [v_flex().w_full().flex_none().children(out).child(h_flex().id(`open-${fi}`).w_full().h(26).px(12).items_center().cursor_pointer().text_size(11.5).text_color(t.accent)
      .on_click((_e, cx) => { app.opened.add(file.name); cx.notify(); }).child(`Show the changes · ${rows} lines`))];
  }
  if (viewed) return [v_flex().w_full().flex_none().children(out).child(div().px(12).py(6).text_size(11).text_color(t.dim).child("Viewed. Untick to read it again."))];
  const hunks = file.hunks;
  if (!hunks.length) {
    out.push(div().px(12).py(8).text_size(11).text_color(t.dim).child(file.head.find((m) => /Binary|rename|new file|deleted|mode/.test(m)) ?? "No text changes."));
    return [v_flex().w_full().flex_none().children(out)];
  }
  let truncated = false;
  hunks.forEach((hunk, hi) => {
    // Only so many lines are drawn at a time (drawing them all would stall the window); "Show more" raises the limit.
    if (ctx.left <= 0) { truncated = true; return; }
    ctx.left -= hunk.lines.length;
    const first = hi === 0;
    const prev = hunks[hi - 1];
    // the gap above this hunk
    const from = first ? 1 : prev.bStart + prev.bLen;
    const to = hunk.bStart - 1;
    out.push(...gapRows(app, cx, t, p, file, fi, hi, from, to, hunk.aStart - hunk.bStart, lang, first ? "bottom" : "top"));
    const head = h_flex().w_full().h(24).px(12).gap(10).items_center().bg(tint(t.ansi6, "14")).text_size(11).text_color(t.ansi6)
      .child(div().flex_1().min_w(0).truncate().whitespace_nowrap().child(`${hunk.head.slice(0, hunk.head.indexOf("@@", 2) + 2)} ${hunk.ctx}`));
    if (p.stage) head.child(button(t, `hs-${fi}-${hi}`, p.stage === "unstaged" ? "Stage hunk" : "Unstage hunk", (cx) => stageHunk(app, cx, file, hunk, p.stage === "staged")));
    out.push(head);
    out.push(...rowsOfHunk(app, t, p, file, fi, hunk, hi, lang, pal));
  });
  if (truncated) {
    out.push(h_flex().id(`more-${fi}`).w_full().h(28).px(12).gap(10).items_center().bg(tint(t.accent, "10")).text_size(11.5).text_color(t.accent).cursor_pointer()
      .on_click((_e, cx) => { app.cap += CAP_STEP; cx.notify(); }).child("⋯ more lines of this file are not drawn yet · Show more"));
    return [v_flex().w_full().flex_none().children(out)];
  }
  const last = hunks.at(-1);
  const lines = app.contents.get(file.name);
  if (p.content?.kind || p.review) {
    const total = lines ? lines.length - (lines.at(-1) === "" ? 1 : 0) : last.bStart + last.bLen + GAP_STEP;
    out.push(...gapRows(app, cx, t, p, file, fi, hunks.length, last.bStart + last.bLen, total, last.aStart + last.aLen - (last.bStart + last.bLen), lang, "top"));
  }
  return [v_flex().w_full().flex_none().children(out)];
}

function sidebar(app, t, files) {
  const viewedCount = files.filter((f) => app.viewed.get(f.name) === f.sig).length;
  return v_flex().w(240).flex_none().h_full().border_r(1).border_color(t.border)
    .child(h_flex().flex_none().h(30).px(12).items_center().text_size(11).text_color(t.dim).border_b(1).border_color(t.border)
      .child(`${files.length} files · ${viewedCount} viewed`))
    .child(v_flex().id("diff-files").flex_1().min_h(0).overflow_y_scrollbar()
      .children(files.map((f, i) => {
        const slash = f.name.lastIndexOf("/");
        const done = app.viewed.get(f.name) === f.sig;
        return h_flex().id(`df-${i}`).w_full().min_h(28).px(10).gap(6).items_center().cursor_pointer()
          .bg(i === app.cur ? t.selected : "#00000000").hover((s) => s.bg(i === app.cur ? t.selected : t.hover))
          .on_click((_e, cx) => { goTo(app, i); cx.notify(); })
          .child(div().w(12).flex_none().text_size(11).text_color(t.ansi2).child(done ? "✓" : ""))
          .child(h_flex().flex_1().min_w(0).gap(6).items_center()
            .child(div().flex_none().max_w(130).truncate().text_size(12).text_color(done ? t.dim : t.foreground).child(f.name.slice(slash + 1)))
            .child(div().flex_1().min_w(0).truncate().text_size(10.5).text_color(t.dim).child(slash >= 0 ? f.name.slice(0, slash) : "")))
          .child(div().flex_none().text_size(10.5).text_color(t.ansi2).child(`+${f.add}`))
          .child(div().flex_none().text_size(10.5).text_color(t.blocked).child(`−${f.del}`));
      })));
}

function notesPanel(app, t, cx) {
  const rows = app.notes.map((n) => {
    const out = noteOutdated(app, n);
    return h_flex().id(`nt-${n.id}`).w_full().px(12).py(6).gap(8).items_start().border_b(1).border_color(t.border)
      .child(div().id(`ntp-${n.id}`).flex_none().cursor_pointer().text_color(app.picked.has(n.id) ? t.accent : t.dim)
        .on_click((_e, cx) => { if (app.picked.has(n.id)) app.picked.delete(n.id); else app.picked.add(n.id); cx.notify(); }).child(app.picked.has(n.id) ? "☑" : "☐"))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().text_size(12).child(n.text))
        .child(div().text_size(10.5).text_color(t.dim).truncate().child(`${n.path}:${n.line} · ${n.excerpt.trim()}${out ? " · outdated" : ""}`)))
      .child(button(t, `ntd-${n.id}`, "Remove", (cx) => { app.notes = app.notes.filter((x) => x.id !== n.id); app.picked.delete(n.id); saveNotes(app); cx.notify(); }));
  });
  return v_flex().flex_none().w_full().max_h(220).overflow_y_scrollbar().id("review-notes").bg(t.popover).border_b(1).border_color(t.border)
    .when(rows.length === 0, (e) => e.child(div().px(12).py(10).text_size(11.5).text_color(t.dim).child("No notes yet. Click a line to write one.")))
    .children(rows)
    .when(rows.length > 0, (e) => e.child(h_flex().px(12).py(6).child(button(t, "notes-copy", "Copy review notes", (cx) => copyNotes(app, cx), { kind: "primary", disabled: app.picked.size === 0 }))));
}

function body(app, cx, t, p) {
  const d = app.diff;
  if (d.loading) return div().p(24).text_size(12).text_color(t.dim).child("Loading…");
  if (d.error) return div().p(24).text_size(12).text_color(t.blocked).child(d.error);
  const { pre, files } = d.data;
  const pal = palette(t);
  const blocks = [];
  if (pre.length) blocks.push(v_flex().w_full().flex_none().px(12).py(8).gap(2).children(pre.slice(0, 40).map((l) => div().text_size(11.5).text_color(t.muted).whitespace_nowrap().child(l || " "))));
  if (!files.length && !pre.length) blocks.push(div().p(24).text_size(12).text_color(t.dim).child("No changes."));
  const ctx = { left: app.cap };
  for (const [fi, file] of files.entries()) blocks.push(...fileBlock(app, cx, t, p, file, fi, pal, ctx));
  return blocks;
}

export function renderDiff(app, t, cx) {
  const p = props();
  const files = app.diff.data?.files ?? [];
  const review = p.review;
  const reviewed = review && app.lastTip === review.tip;
  const header = h_flex().flex_none().w_full().h(46).px(14).gap(10).items_center().border_b(1).border_color(t.border)
    .child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().child(p.title ?? "Diff"))
    .when(canFull(p), (e) => e.child(button(t, "diff-full", app.full ? "✓ Full file" : "Full file", (cx) => { app.full = !app.full; loadDiff(app, cx); }, { kind: app.full ? "primary" : "" })))
    .child(segmented(t, "diff-mode", [["split", "Side by side"], ["inline", "Inline"]], app.mode, (key, cx) => { app.mode = key; localStorage.setItem("diffMode", key); cx.notify(); }))
    .child(headIcon(t, "diff-close", "close", "Close (Esc)", () => closeOverlay(p.overlay)));
  const sub = review ? h_flex().flex_none().w_full().h(40).px(14).gap(8).items_center().border_b(1).border_color(t.border).bg(t.raised)
    .child(div().text_size(11.5).text_color(t.muted).child(`${review.base} → ${review.branch}  ·  ${review.baseSha?.slice(0, 7) ?? ""}..${review.tip.slice(0, 7)}`))
    .child(div().flex_1())
    .when(Boolean(app.lastTip && app.lastTip !== review.tip), (e) => e.child(segmented(t, "rv-range", [["whole", "Whole branch"], ["since", "Since my last review"]], app.range, (key, cx) => { app.range = key; loadDiff(app, cx); })))
    .child(button(t, "rv-notes", `Notes ${app.notes.length}`, (cx) => { app.showNotes = !app.showNotes; cx.notify(); }, { kind: app.showNotes ? "primary" : "" }))
    .child(button(t, "rv-mark", reviewed ? "✓ Reviewed" : "Mark this revision reviewed", (cx) => { app.lastTip = review.tip; localStorage.setItem(`reviewed:${app.reviewKey}`, review.tip); cx.notify(); }, { disabled: reviewed }))
    : null;
  return v_flex().id("adam-git-diff").size_full().min_h(0).bg(t.popover).text_color(t.foreground)
    .track_focus(app.handle).on_key_down((e, cx) => key(app, e, cx))
    .child(header)
    .when(Boolean(sub), (e) => e.child(sub))
    .when(Boolean(app.note), (e) => e.child(div().flex_none().px(14).py(6).text_size(11.5).text_color(t.blocked).bg(tint(t.blocked, "22")).child(app.note)))
    .when(Boolean(review && app.showNotes), (e) => e.child(notesPanel(app, t, cx)))
    .child(h_flex().flex_1().min_h(0).w_full()
      .when(files.length > 1, (e) => e.child(sidebar(app, t, files)))
      .child(v_flex().id("diff-body").flex_1().min_w(0).min_h(0).overflow_y_scrollbar().track_scroll(app.scroll)
        .font_family(mono()).text_size(11.5).children([].concat(body(app, cx, t, p)))));
}
