// History: every branch, tag and remote branch as lines of commits, newest on top, merges drawn as joins. A filled
// name is the branch you are on; a name with a cloud sits where its remote branch is. Each commit shows its author's
// initials, and, on GitHub, the state of its workflow run (a dot), the pull request of its branch and releases of its tags.
// Select a commit for its message, its files (each opens its diff) and actions.
import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { git, gh, ago, checksOf, runState } from "../core.js";
import { GRAPH_FORMAT, parseGraphLog, layoutGraph } from "../graph.js";
import { button, pill, mark, empty, tint, mono } from "../ui.js";

const LANE = 14, ROW = 30, STEP = 300;
const lane = (i) => 9 + i * LANE;

async function load(app) {
  const count = app.opts.historyCount ?? STEP;
  const [log, runs, prs, rels] = await Promise.all([
    git(app.root, "log", "--all", "--topo-order", "--decorate=full", "-n", String(count), `--pretty=format:${GRAPH_FORMAT}`),
    gh(app.root, "run", "list", "--limit", "60", "--json", "headSha,status,conclusion"),
    gh(app.root, "pr", "list", "--state", "open", "--limit", "50", "--json", "number,headRefName,statusCheckRollup,isDraft"),
    gh(app.root, "release", "list", "--limit", "40", "--json", "tagName"),
  ]);
  if (log.code !== 0) throw new Error((log.stderr || "No commits yet.").trim().split("\n").pop());
  const commits = parseGraphLog(log.stdout);
  const json = (r) => { try { return r.code === 0 ? JSON.parse(r.stdout || "[]") : []; } catch { return []; } };
  const runOf = {};
  for (const run of json(runs)) if (!runOf[run.headSha]) runOf[run.headSha] = runState(run);
  const prOf = {};
  for (const pr of json(prs)) prOf[pr.headRefName] = { number: pr.number, checks: pr.isDraft ? "draft" : checksOf(pr) };
  return { commits, graph: layoutGraph(commits), runOf, prOf, releases: new Set(json(rels).map((r) => r.tagName)), count };
}

const short = (when) => {
  const m = String(when).match(/^(\d+) (\w)/);
  return m ? `${m[1]}${m[2] === "s" ? "s" : m[2]}` : "";
};

// The same name always gets the same colour: a hue from the name, as #rrggbb.
function authorColor(t, name) {
  let hue = 0;
  for (const ch of String(name)) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  const s = 0.45, l = 0.5;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
const initials = (name) => String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

// The lines of a row's graph cell.
function graphCell(t, row, width) {
  const laneColors = [t.accent, t.ansi2, t.ansi5, t.ansi3, t.ansi6, t.ansi4, t.ansi1, t.ansi9];
  const color = (n) => laneColors[n % laneColors.length];
  const mid = ROW / 2;
  const cell = div().relative().w(width * LANE + 10).h(ROW).flex_none();
  const v = (i, y0, y1, c) => cell.child(div().absolute().left(lane(i) - 1).top(y0).w(2).h(y1 - y0).bg(c));
  const h = (a, b, c) => cell.child(div().absolute().left(lane(Math.min(a, b)) - 1).top(mid - 1).w(Math.abs(lane(a) - lane(b)) + 2).h(2).bg(c));
  row.before.forEach((l, i) => {
    if (l && row.after[i] && row.after[i].hash === l.hash && i !== row.col) v(i, 0, ROW, color(l.color));
  });
  if (row.before[row.col]) v(row.col, 0, mid, color(row.color));
  for (const j of row.mergeFrom) { v(j, 0, mid, color(row.before[j].color)); h(j, row.col, color(row.before[j].color)); }
  for (const to of row.to) {
    if (to === row.col) v(row.col, mid, ROW, color(row.color));
    else { h(row.col, to, color(row.after[to].color)); v(to, mid, ROW, color(row.after[to].color)); }
  }
  const c = color(row.color);
  cell.child(row.merge
    ? div().absolute().left(lane(row.col) - 5).top(mid - 5).size(10).rounded(5).bg(t.surface).border_2().border_color(c)
    : div().absolute().left(lane(row.col) - 5).top(mid - 5).size(10).rounded(5).bg(c));
  return cell;
}

const refPill = (t, d, r) => {
  const pr = r.kind === "head" || r.kind === "local" ? d.prOf[r.name] : null;
  const label = `${r.kind === "tag" ? "⌂ " : ""}${r.name}${r.synced ? " ☁" : ""}${r.kind === "tag" && d.releases.has(r.name) ? " ◆" : ""}${pr ? ` #${pr.number}${pr.checks === "pass" ? " ✓" : pr.checks === "fail" ? " ✕" : ""}` : ""}`;
  if (r.kind === "head") return div().h(18).px(7).flex_none().max_w(150).truncate().flex().items_center().rounded(5).text_size(10.5).font_semibold().bg(t.accent).text_color(t.accent_foreground).tooltip(r.name).child(label);
  return pill(t, label, r.kind === "tag" ? t.ansi3 : r.kind === "remote" ? undefined : t.ansi6);
};

function details(app, t, c) {
  const root = app.root;
  const d = app.details?.[c.hash];
  const id = `hg:${c.hash}`;
  const actions = h_flex().w_full().gap(6).flex_wrap()
    .child(button(t, `${id}:all`, "All changes", () => app.openDiff(`${c.short} ${c.subject}`, { tool: "git", args: ["show", "--no-color", "--stat", "--patch", c.hash] }, { content: { kind: "rev", rev: c.hash } })))
    .child(button(t, `${id}:copy`, "Copy hash", (cx) => cx.write_to_clipboard(c.hash)))
    .child(button(t, `${id}:branch`, "New branch here", (cx) => { app.newBranchFrom = c.hash; app.pick("branches", cx); }))
    .child(button(t, `${id}:pick`, app.armed === `${id}:p` ? "Sure? Cherry-pick" : "Cherry-pick", (cx) => app.arm(cx, `${id}:p`, (cx) =>
      app.act(cx, id, () => git(root, "cherry-pick", c.hash), ["history", "changes"])), { armed: app.armed === `${id}:p` }))
    .child(button(t, `${id}:revert`, app.armed === `${id}:r` ? "Sure? Revert" : "Revert", (cx) => app.arm(cx, `${id}:r`, (cx) =>
      app.act(cx, id, () => git(root, "revert", "--no-edit", c.hash), ["history", "changes"])), { armed: app.armed === `${id}:r` }));
  return v_flex().w_full().flex_none().px(14).py(8).gap(6).bg(t.selected)
    .child(div().text_size(11).text_color(t.dim).child(`${c.author} · ${c.when} · ${c.short}`))
    .child(div().text_size(12).text_color(t.foreground).child(d ? (d.body || c.subject) : "Loading…"))
    .child(actions)
    .when(Boolean(d?.files?.length), (e) => e.children(d.files.map((f) => h_flex().id(`${id}:f:${f.path}`).w_full().h(24).gap(8).items_center().cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click(() => app.openDiff(`${f.path} · ${c.short}`, { tool: "git", args: c.parents.length ? ["diff", "--no-color", `${c.parents[0]}`, c.hash, "--", f.path] : ["show", "--no-color", c.hash, "--", f.path] }, { content: { kind: "rev", rev: c.hash } }))
      .child(div().w(14).flex_none().text_size(11).font_semibold().text_color(f.code === "D" ? t.blocked : f.code === "A" ? t.ansi2 : t.ansi3).child(f.code))
      .child(div().flex_1().min_w(0).truncate().text_size(12).child(f.path)))));
}

function select(app, cx, c) {
  app.select(`hg:${c.hash}`, cx);
  app.details ??= {};
  if (app.details[c.hash]) return;
  app.details[c.hash] = null;
  cx.spawn(async (cx) => {
    const [msg, files] = await Promise.all([
      git(app.root, "show", "-s", "--format=%B", c.hash),
      c.parents.length ? git(app.root, "diff", "--name-status", c.parents[0], c.hash) : git(app.root, "show", "--name-status", "--format=", c.hash),
    ]);
    app.details[c.hash] = {
      body: msg.stdout.trim(),
      files: files.stdout.split(String.fromCharCode(10)).filter(Boolean).map((l) => {
        const parts = l.split(String.fromCharCode(9));
        return { code: parts[0][0], path: parts.at(-1) };
      }),
    };
    cx.notify();
  });
}

function commitLine(app, t, d, c, r, width) {
  const id = `hg:${c.hash}`;
  const sel = app.sel === id;
  const run = d.runOf[c.hash];
  return h_flex().id(`${id}-r`).w_full().h(ROW).pr(10).gap(6).items_center().cursor_pointer().flex_none()
    .bg(sel ? t.selected : "#00000000").hover((s) => s.bg(sel ? t.selected : t.hover))
    .on_click((_e, cx) => select(app, cx, c))
    .child(graphCell(t, r, width))
    .child(div().size(18).flex_none().flex().items_center().justify_center().rounded(9).text_size(8.5).font_semibold().bg(authorColor(t, c.author)).text_color("#ffffff").tooltip(c.author).child(initials(c.author)))
    .child(div().flex_1().min_w(0).truncate().text_size(12.5).child(c.subject))
    .children(c.refs.slice(0, 3).map((ref) => refPill(t, d, ref)))
    .when(c.refs.length > 3, (e) => e.child(div().flex_none().text_size(10.5).text_color(t.dim).child(`+${c.refs.length - 3}`)))
    .when(Boolean(run), (e) => e.child(mark(t, run)))
    .child(div().w(26).flex_none().text_size(10.5).text_color(t.dim).text_right().child(short(c.when)));
}

function render(app, t, d) {
  const width = Math.min(d.graph.width, 8);
  const changes = app.cache.changes?.data;
  const dirty = changes ? changes.staged.length + changes.unstaged.length + changes.untracked.length + changes.conflicts.length : 0;
  const headRow = d.commits.findIndex((c) => c.refs.some((r) => r.kind === "head" || r.kind === "detached"));
  const headCol = headRow >= 0 ? d.graph.rows[headRow].col : 0;
  const out = [];
  if (dirty > 0) {
    out.push(h_flex().id("hg-dirty").w_full().h(ROW).pr(10).gap(6).items_center().cursor_pointer().flex_none().hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => app.pick("changes", cx))
      .child(div().relative().w(width * LANE + 10).h(ROW).flex_none()
        .child(div().absolute().left(lane(Math.min(headCol, 7)) - 5).top(ROW / 2 - 5).size(10).rounded(5).bg(t.surface).border_2().border_color(t.dim)))
      .child(div().flex_1().text_size(12.5).text_color(t.muted).child("Uncommitted changes"))
      .child(pill(t, String(dirty))));
  }
  d.commits.forEach((c, i) => {
    out.push(commitLine(app, t, d, c, d.graph.rows[i], width));
    if (app.sel === `hg:${c.hash}`) out.push(details(app, t, c));
  });
  if (d.commits.length >= d.count) out.push(h_flex().w_full().px(12).py(10).child(button(t, "hg-more", "Load more", (cx) => { app.opts.historyCount = d.count + STEP; app.load("history", cx, true); })));
  if (!d.commits.length) out.push(empty(t, "No commits"));
  return v_flex().w_full().flex_none().pb(12).pt(6).children(out);
}

export default { id: "history", label: "History", icon: "tab-history", refresh: 30, load, render, count: () => 0 };
