// Changes: `Changes N | Commits N`, then what differs from HEAD (Staged, Unstaged, Untracked) as a folder tree or a
// flat list, the commit box, and the stashes. Right-click a file for its actions. The ⋮ menu: tree or flat, how
// diffs open (inline or side by side, in their own window), fetch, pull, push, stash all.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { git, parseStatus, parseStash, parseLog } from "../core.js";
import { button, row, twoLine, empty, field, icon, mono, segmented, subHeader, headIcon, menuList } from "../ui.js";
import { commitRow } from "./history.js";

const LOG = "--pretty=format:%H%x1f%h%x1f%an%x1f%ar%x1f%s%x1f%D%x1e";
const GREEN = "#8fbf6f", RED = "#f06a5e";
const colorOf = (t, code) => ({ A: GREEN, M: RED, D: RED, R: t.ansi6, C: t.ansi6, T: t.ansi3, "?": GREEN, "!": RED })[code] ?? t.muted;

// "+12 -3" per file from `git diff --numstat`.
function numstat(text) {
  const out = {};
  for (const line of text.split("\n")) {
    const [a, d, ...rest] = line.split("\t");
    if (rest.length) out[rest.join("\t")] = { add: a === "-" ? 0 : Number(a), del: d === "-" ? 0 : Number(d) };
  }
  return out;
}

async function load(app) {
  const [st, un, cached, stash] = await Promise.all([
    git(app.root, "status", "--porcelain=v1", "-b", "-z", "--untracked-files=all"),
    git(app.root, "diff", "--numstat"),
    git(app.root, "diff", "--cached", "--numstat"),
    git(app.root, "stash", "list", "--format=%gd%x1f%gs%x1f%ar"),
  ]);
  if (st.code !== 0) throw new Error(st.stderr || "git status failed");
  const status = parseStatus(st.stdout);
  // Commits: the ones not pushed yet; when there are none, the latest few.
  const log = await git(app.root, "log", "-n", "30", ...(status.ahead > 0 && status.upstream ? [`${status.upstream}..HEAD`] : []), LOG);
  return {
    ...status,
    stats: { unstaged: numstat(un.stdout), staged: numstat(cached.stdout) },
    stash: stash.code === 0 ? parseStash(stash.stdout) : [],
    commits: log.code === 0 ? parseLog(log.stdout) : [],
  };
}

function openDiff(app, group, file) {
  if (group === "untracked") return app.openDiff(file.path, { untracked: file.path }, { content: { kind: "work" } });
  const staged = group === "staged";
  app.openDiff(`${file.path}${staged ? " (staged)" : ""}`, { tool: "git", args: ["diff", "--no-color", ...(staged ? ["--cached"] : []), "--", file.path] },
    { stage: staged ? "staged" : "unstaged", content: { kind: staged ? "index" : "work" } });
}

// Files in display order: a folder tree honouring folded folders, or a flat list.
function flatten(app, group, files) {
  if (app.opts.chTree === "flat") {
    return files.map((f) => {
      const slash = f.path.lastIndexOf("/");
      return { file: { ...f, name: f.path.slice(slash + 1) }, dirPath: slash >= 0 ? f.path.slice(0, slash) : "", depth: 0 };
    }).sort((a, b) => a.file.path.localeCompare(b.file.path));
  }
  const top = { dirs: new Map(), files: [] };
  for (const f of files) {
    const parts = f.path.split("/");
    let node = top;
    for (const part of parts.slice(0, -1)) {
      if (!node.dirs.has(part)) node.dirs.set(part, { dirs: new Map(), files: [] });
      node = node.dirs.get(part);
    }
    node.files.push({ ...f, name: parts.at(-1) });
  }
  const count = (n) => n.files.length + [...n.dirs.values()].reduce((s, d) => s + count(d), 0);
  const out = [];
  const walk = (node, prefix, depth) => {
    for (const [name, child] of [...node.dirs].sort((a, b) => a[0].localeCompare(b[0]))) {
      const path = prefix ? `${prefix}/${name}` : name;
      const key = `${group}:dir:${path}`;
      out.push({ dir: true, key, path, name, depth, count: count(child) });
      if (!app.folds.has(key)) walk(child, path, depth + 1);
    }
    for (const f of node.files.sort((a, b) => a.name.localeCompare(b.name))) out.push({ file: f, depth });
  };
  walk(top, "", 0);
  return out;
}

// The vertical guide lines at each level of the tree.
const guides = (t, depth) => h_flex().flex_none().h(28).ml(18).children(Array.from({ length: depth }, () => div().w(16).h(28).flex_none().border_l(1).border_color(t.border)));

// Folders are solid shapes, coloured by what they are called; the rest are grey.
const FOLDERS = [[/^(layouts?|templates?|themes?)$/i, "#4fa3e8"], [/^(mods?|modules|plugins?|packages?)$/i, "#4fa3e8"], [/^(views?|pages?|components?|ui)$/i, "#f0794f"],
  [/^(src|source|lib)$/i, "#5fbf7a"], [/^(tests?|__tests__|specs?)$/i, "#9fd05f"], [/^(scripts?|bin)$/i, "#e0b84f"], [/^(docs?|documentation)$/i, "#5fb8d8"],
  [/^(icons?|images?|assets|public|static)$/i, "#c78ae8"], [/^(config|settings|\.github)$/i, "#d8a85f"], [/^(actions?|hooks?)$/i, "#e87a9a"]];
const folderColor = (t, name) => FOLDERS.find(([re]) => re.test(name))?.[1] ?? "#8a96a6";
const folderMark = (t, name, open) => svg(icon(open ? "folder-open" : "folder")).size(16).flex_none().text_color(folderColor(t, name));

// A mark for a file's type: a solid square with the letters (JS, TS …) or coloured braces / symbols.
const KINDS = { js: ["JS", "#f0d33d", true], mjs: ["JS", "#f0d33d", true], cjs: ["JS", "#f0d33d", true], jsx: ["JS", "#f0d33d", true], ts: ["TS", "#3b82c4", true, "#ffffff"], tsx: ["TS", "#3b82c4", true, "#ffffff"],
  json: ["{ }", "#f0a02f"], md: ["M↓", "#6fa8dc"], svg: ["◈", "#c78ae8"], ps1: ["PS", "#3b82c4", true, "#ffffff"], py: ["PY", "#4a8fd6", true, "#ffffff"], css: ["#", "#4fa3e8"], html: ["<>", "#f0794f"],
  yml: ["!", "#e05a5a"], yaml: ["!", "#e05a5a"], sh: [">_", "#7fd27f"], toml: ["≡", "#9a9a9a"], lock: ["⚿", "#9a9a9a"], png: ["▣", "#5fbf7a"], jpg: ["▣", "#5fbf7a"] };
function fileMark(t, name) {
  const [label, color, solid, ink] = KINDS[name.split(".").pop().toLowerCase()] ?? [null, t.muted];
  if (!label) return svg(icon("file")).size(15).flex_none().text_color(t.muted);
  return div().size(15).flex_none().flex().items_center().justify_center().rounded(3).font_semibold()
    .text_size(solid ? 7.5 : label.length > 2 ? 8 : 11).bg(solid ? color : "#00000000").text_color(solid ? (ink ?? "#1b1d22") : color).child(label);
}

const small = (t, id, glyph, tip, onClick, color) => div().id(id).size(20).flex_none().flex().items_center().justify_center().rounded(5)
  .cursor_pointer().text_size(14).text_color(color ?? t.dim).tooltip(tip).hover((s) => s.bg(t.hover).text_color(t.foreground))
  .on_click((_e, cx) => onClick(cx)).child(glyph);

const chevron = (t, folded, size = 12) => div().w(14).flex_none().flex().items_center().justify_center()
  .child(svg(icon(folded ? "chevron-right" : "chevron")).size(size).text_color(t.dim));

function dirRow(app, t, group, item) {
  const folded = app.folds.has(item.key);
  const root = app.root;
  const staged = group === "staged";
  return h_flex().id(item.key).w_full().h(28).pr(8).items_center().cursor_pointer()
    .hover((s) => s.bg(t.hover)).on_click((_e, cx) => { if (folded) app.folds.delete(item.key); else app.folds.add(item.key); cx.notify(); })
    .child(guides(t, item.depth))
    .child(h_flex().flex_1().min_w(0).h(28).pl(item.depth ? 4 : 0).gap(6).items_center()
      .child(chevron(t, folded))
      .child(folderMark(t, item.name, !folded))
      .child(div().flex_1().min_w(0).truncate().text_size(13).child(item.name)))
    .child(small(t, `${item.key}:go`, staged ? "−" : "+", staged ? "Unstage folder" : "Stage folder",
      (cx) => app.act(cx, item.key, () => (staged ? git(root, "restore", "--staged", "--", item.path) : git(root, "add", "--", item.path)))));
}

function fileRow(app, t, group, item, stats) {
  const file = item.file;
  const id = `ch:${group}:${file.path}`;
  const root = app.root;
  const staged = group === "staged";
  const stat = stats?.[file.path];
  const discardKey = `${id}:d`;
  const sel = app.sel === id;
  const line = h_flex().id(id).w_full().h(28).pr(8).items_center().cursor_pointer()
    .bg(sel ? t.selected : "#00000000").hover((s) => s.bg(sel ? t.selected : t.hover))
    .on_click((_e, cx) => openDiff(app, group, file))
    .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); app.select(id, cx); })
    .child(guides(t, item.depth))
    .child(h_flex().flex_1().min_w(0).h(28).pl(item.depth ? 24 : 18).gap(7).items_center()
      .child(fileMark(t, file.name))
      .child(div().flex_none().max_w(200).truncate().text_size(13).child(file.name))
      .when(Boolean(item.dirPath), (e) => e.child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).child(item.dirPath)))
      .when(!item.dirPath, (e) => e.child(div().flex_1())))
    .when(Boolean(stat?.add), (e) => e.child(div().flex_none().mr(7).text_size(11.5).text_color(GREEN).child(`+${stat.add}`)))
    .when(Boolean(stat?.del), (e) => e.child(div().flex_none().mr(7).text_size(11.5).text_color(RED).child(`−${stat.del}`)))
    .child(div().w(12).flex_none().mr(6).text_size(11.5).font_semibold().text_color(colorOf(t, file.code)).child(file.code))
    .child(small(t, `${id}:go`, staged ? "−" : "+", staged ? "Unstage" : "Stage", (cx) => app.act(cx, id, async () => {
      if (!staged) return git(root, "add", "--", file.path);
      const r = await git(root, "restore", "--staged", "--", file.path);
      return r.code === 0 ? r : git(root, "rm", "--cached", "-q", "--", file.path);
    })));
  if (!sel) return line;
  // Right-clicked: its actions, beneath it.
  return v_flex().w_full().flex_none().child(line)
    .child(h_flex().w_full().pl(18).pr(10).pb(6).pt(2).gap(6).flex_wrap().bg(t.selected)
      .child(button(t, `${id}:diff`, "Diff", () => openDiff(app, group, file)))
      .child(button(t, `${id}:cp`, "Copy path", (cx) => cx.write_to_clipboard(file.path)))
      .child(button(t, `${id}:cf`, "Copy full path", (cx) => cx.write_to_clipboard(`${root}/${file.path}`)))
      .when(group !== "staged" || true, (e) => e.child(button(t, `${id}:open`, "Open file", () => app.openFile(file.path))))
      .when(!staged, (e) => e.child(button(t, `${id}:disc`, app.armed === discardKey ? "Sure? Discard (kept in Stashes)" : "Discard", (cx) => app.arm(cx, discardKey, (cx) =>
        // Not thrown away: the file's changes become a stash called "Discarded: <path>", which can be applied again.
        app.act(cx, id, () => git(root, "stash", "push", ...(group === "untracked" ? ["-u"] : []), "-m", `Discarded: ${file.path}`, "--", file.path))), { armed: app.armed === discardKey }))));
}

// A section: a fold arrow, its name, a boxed count, and an action at the end.
function sectionHead(app, t, key, label, count, action) {
  const folded = app.folds.has(`section:${key}`);
  return h_flex().id(`sec-${key}`).w_full().h(34).px(10).gap(6).items_center().cursor_pointer().flex_none()
    .on_click((_e, cx) => { const k = `section:${key}`; if (app.folds.has(k)) app.folds.delete(k); else app.folds.add(k); cx.notify(); })
    .child(chevron(t, folded, 13))
    .child(div().flex_none().text_size(12).font_semibold().text_color(t.muted).child(label))
    .child(div().flex_none().h(18).px(6).flex().items_center().rounded(4).text_size(11).border_1().border_color(t.border).text_color(t.muted).child(String(count)))
    .child(div().flex_1())
    .when(Boolean(action), (e) => e.child(action));
}

const link = (t, id, label, onClick, armed) => div().id(id).px(6).h(22).flex().items_center().rounded(5).cursor_pointer().text_size(12)
  .text_color(armed ? t.blocked : t.dim).hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); }).child(label);

function render(app, t, d) {
  const root = app.root;
  const total = d.staged.length + d.unstaged.length + d.untracked.length + d.conflicts.length;
  const o = app.opts;
  const view = o.chView;
  const tick = (on, label) => `${on ? "✓" : " "}  ${label}`;
  const MORE = [
    ["flat", tick(o.chTree === "flat", "Flat list")], ["tree", tick(o.chTree !== "flat", "Folder tree")],
    ["inline", tick(o.diffMode === "inline", "Diff inline")], ["split", tick(o.diffMode !== "inline", "Diff side by side")],
    ["fetch", "Fetch"], ["pull", d.upstream ? "Pull" : "Pull (no upstream)"], ["push", d.upstream ? "Push" : "Publish branch"],
    ["stash", app.armed === "stash-all" ? "Sure? Stash everything" : "Stash all changes"],
  ];
  const header = subHeader(t,
    segmented(t, "ch-view", [["changes", "Changes", total], ["commits", "Commits", d.ahead]], view, (key, cx) => { o.chView = key; app.menu = null; cx.notify(); }),
    headIcon(t, "ch-more", "more", "View, diff, fetch, pull, push, stash", (cx) => { app.menu = app.menu === "ch-more" ? null : "ch-more"; cx.notify(); }));
  const menu = app.menu === "ch-more" ? menuList(t, "ch-more-m", MORE, null, (key, cx) => {
    if (key === "flat" || key === "tree") { o.chTree = key; localStorage.setItem("chTree", key); app.menu = null; cx.notify(); return; }
    if (key === "inline" || key === "split") { o.diffMode = key; localStorage.setItem("diffMode", key); app.menu = null; cx.notify(); return; }
    if (key === "stash") {
      if (total === 0) { app.menu = null; cx.notify(); return; }
      return app.arm(cx, "stash-all", (cx) => { app.menu = null; app.act(cx, "stash-push", () => git(root, "stash", "push", "-u")); });
    }
    app.menu = null;
    if (key === "fetch") app.act(cx, "fetch", () => git(root, "fetch", "--all", "--prune"));
    else if (key === "pull") app.act(cx, "pull", () => git(root, "pull", "--ff-only"), ["changes", "branches", "history"]);
    else app.act(cx, "push", () => (d.upstream ? git(root, "push") : git(root, "push", "-u", "origin", "HEAD")), ["changes", "branches"]);
  }) : null;

  if (view === "commits") {
    return v_flex().w_full().flex_none().pb(12).child(header).when(Boolean(menu), (e) => e.child(menu))
      .when(d.commits.length === 0, (e) => e.child(empty(t, "No commits")))
      .when(d.ahead === 0 && d.commits.length > 0, (e) => e.child(div().px(12).py(8).text_size(11).text_color(t.dim).child("Nothing to push. The latest commits:")))
      .when(d.ahead > 0, (e) => e.child(div().px(12).py(8).text_size(11).text_color(t.dim).child(`${d.ahead} not pushed to ${d.upstream}`)))
      .children(d.commits.map((c) => commitRow(app, t, c)));
  }

  const msg = app.input("commit", "Commit message", (value, cx) => commit(app, cx));
  const amend = Boolean(o.amend);
  const canCommit = (total > 0 && msg.value().trim().length > 0) || amend;
  const box = v_flex().flex_none().w_full().px(12).py(8).gap(6)
    .child(field(t, "ch-msg", msg, app.isFocused("commit")))
    .child(h_flex().gap(6).items_center()
      .child(button(t, "ch-amend", amend ? "☑ Amend" : "☐ Amend", (cx) => { o.amend = !amend; cx.notify(); }))
      .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).text_right()
        .child(`${d.upstream || "no upstream"}${d.ahead ? `  ↑${d.ahead}` : ""}${d.behind ? `  ↓${d.behind}` : ""}`))
      .child(button(t, "ch-commit", amend ? "Amend" : d.staged.length ? `Commit (${d.staged.length})` : "Commit all", (cx) => commit(app, cx), { kind: "primary", disabled: !canCommit })));

  const group = (key, label, files, action) => {
    if (!files.length) return [];
    const stats = d.stats[key === "staged" ? "staged" : "unstaged"];
    return [
      sectionHead(app, t, key, label, files.length, action),
      ...(app.folds.has(`section:${key}`) ? [] : flatten(app, key, files).map((item) => (item.dir ? dirRow(app, t, key, item) : fileRow(app, t, key, item, stats)))),
    ];
  };
  return v_flex().w_full().flex_none().pb(12)
    .child(header).when(Boolean(menu), (e) => e.child(menu))
    .child(box)
    .when(total === 0, (e) => e.child(empty(t, "Nothing to commit", "The working tree is clean.")))
    .children(group("conflicts", "Conflicts", d.conflicts))
    .children(group("staged", "Staged", d.staged, link(t, "ch-unstage-all", "− Unstage all", (cx) => app.act(cx, "unstage-all", () => git(root, "restore", "--staged", ".")))))
    .children(group("unstaged", "Unstaged", d.unstaged, link(t, "ch-stage-all", "+ Stage all", (cx) => app.act(cx, "stage-all", () => git(root, "add", "-A")))))
    .children(group("untracked", "Untracked", d.untracked))
    .when(d.stash.length > 0, (e) => e.child(sectionHead(app, t, "stash", "Stashes", d.stash.length)))
    .when(d.stash.length > 0 && !app.folds.has("section:stash"), (e) => e.children(d.stash.map((s) => stashRow(app, t, s))));
}

function stashRow(app, t, s) {
  const id = `st:${s.ref}`;
  const root = app.root;
  const after = ["changes"];
  // The stash at that place must still be the one that was shown.
  const same = async () => {
    const r = await git(root, "stash", "list", "--format=%gd%x1f%gs");
    const now = r.stdout.split(String.fromCharCode(10)).map((l) => l.split(String.fromCharCode(31))).find(([ref]) => ref === s.ref);
    return now && now[1] === s.subject ? null : `${s.ref} is not "${s.subject}" any more.`;
  };
  const actions = [
    button(t, `${id}:diff`, "Changes", () => app.openDiff(s.subject, { tool: "git", args: ["stash", "show", "-p", "--include-untracked", "--no-color", s.ref] })),
    button(t, `${id}:apply`, "Apply", (cx) => app.act(cx, id, () => git(root, "stash", "apply", s.ref), after, same)),
    button(t, `${id}:pop`, "Pop (restore)", (cx) => app.act(cx, id, () => git(root, "stash", "pop", s.ref), after, same)),
    button(t, `${id}:drop`, app.armed === `${id}:d` ? "Sure? Drop" : "Drop", (cx) => app.arm(cx, `${id}:d`, (cx) =>
      app.act(cx, id, () => git(root, "stash", "drop", s.ref), after, same)), { armed: app.armed === `${id}:d` }),
  ];
  return row(t, id, app.sel === id, (cx) => app.select(id, cx),
    h_flex().w_full().gap(8).items_center().pl(14)
      .child(div().w(18).flex_none().text_size(11).font_family(mono()).text_color(t.dim).child(s.ref.replace("stash@{", "").replace("}", "")))
      .child(twoLine(t, s.subject, s.when)),
    actions);
}

function commit(app, cx) {
  const msg = app.inputs.commit;
  const text = msg?.value().trim() ?? "";
  const amend = Boolean(app.opts.amend);
  const d = app.cache.changes?.data;
  const all = !d?.staged.length;   // nothing staged: Commit all includes every change
  if (!amend && (!text || (all && !(d?.unstaged.length || d?.untracked.length)))) return;
  const args = ["commit", ...(amend ? ["--amend"] : []), ...(text ? ["-m", text] : amend ? ["--no-edit"] : [])];
  app.act(cx, "commit", async () => {
    if (all && !amend) { const added = await git(app.root, "add", "-A"); if (added.code !== 0) return added; }
    const r = await git(app.root, ...args);
    if (r.code === 0) { msg?.set_value(""); app.opts.amend = false; }
    return r;
  }, ["changes", "history", "branches"]);
}

export default {
  id: "changes", label: "Changes", icon: "tab-changes", refresh: 5, load, render,
  count: (d) => (d ? d.staged.length + d.unstaged.length + d.untracked.length + d.conflicts.length : 0),
};
