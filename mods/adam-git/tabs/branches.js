// Branches: search, switch, create (from here or from a commit), merge, fast-forward, push, delete, review against a
// base, copy the name, go to the space that has it checked out. Open pull requests show beside their branch.
import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { run, spaces } from "herdr";
import { git, gh, parseBranches, parseWorktrees, checksOf } from "../core.js";
import { button, pill, row, twoLine, section, formRow, field, menuList } from "../ui.js";

const FORMAT = "%(refname)%1f%(refname:short)%1f%(HEAD)%1f%(upstream:short)%1f%(upstream:track)%1f%(committerdate:relative)%1f%(subject)%1f%(objectname)";

async function load(app) {
  const [refs, prs, wt] = await Promise.all([
    git(app.root, "for-each-ref", "--sort=-committerdate", `--format=${FORMAT}`, "refs/heads", "refs/remotes"),
    gh(app.root, "pr", "list", "--state", "open", "--limit", "50", "--json", "number,headRefName,statusCheckRollup,isDraft"),
    git(app.root, "worktree", "list", "--porcelain"),
  ]);
  if (refs.code !== 0) throw new Error(refs.stderr || "git failed");
  const prOf = {};
  try { for (const pr of JSON.parse(prs.stdout || "[]")) prOf[pr.headRefName] = { number: pr.number, checks: pr.isDraft ? "draft" : checksOf(pr) }; } catch { /* no GitHub: no marks */ }
  return { list: parseBranches(refs.stdout), prOf, worktrees: wt.code === 0 ? parseWorktrees(wt.stdout) : [] };
}

const norm = (p) => String(p ?? "").split(String.fromCharCode(92)).join("/").replace(/\/+$/, "").toLowerCase();

// The space that has this branch checked out: through its worktree, else a space sitting in the repository.
function checkoutSpace(d, b) {
  const wt = d.worktrees.find((w) => w.branch === b.name);
  if (!wt) return null;
  const all = spaces();
  const want = norm(wt.path);
  return all.find((s) => norm(s.folder) === want) ?? all.find((s) => norm(s.folder).startsWith(`${want}/`)) ?? null;
}

function branchRow(app, t, d, b, all) {
  const id = `br:${b.full}`;
  const root = app.root;
  const after = ["branches", "changes", "history", "ci"];
  const remoteName = b.name.includes("/") ? b.name.slice(b.name.indexOf("/") + 1) : b.name;
  const remoteOf = b.remote ? b.name.split("/")[0] : (b.upstream?.split("/")[0] || "origin");
  // What was shown must still be true: the branch still points at the commit it did.
  const sameTip = async () => {
    const r = await git(root, "rev-parse", "--verify", "-q", b.full);
    return r.stdout.trim() === b.sha ? null : `${b.name} moved since it was shown.`;
  };
  const space = b.remote ? null : checkoutSpace(d, b);
  const actions = [
    ...(b.current ? [] : [button(t, `${id}:switch`, "Switch", (cx) => app.act(cx, id, () => (b.remote ? git(root, "switch", "--track", b.name) : git(root, "switch", b.name)), after, sameTip))]),
    ...(!b.remote && b.upstream && b.behind > 0 ? [button(t, `${id}:ff`, "Fast-forward", (cx) => app.act(cx, id, () =>
      (b.current ? git(root, "merge", "--ff-only", "@{u}") : git(root, "fetch", remoteOf, `${b.upstream.slice(remoteOf.length + 1)}:${b.name}`)), after, sameTip))] : []),
    ...(!b.remote ? [button(t, `${id}:push`, b.upstream ? "Push" : "Push & track", (cx) => app.act(cx, id, () => (b.upstream ? git(root, "push", remoteOf, b.name) : git(root, "push", "-u", "origin", b.name)), after, sameTip))] : []),
    ...(!b.current && !b.remote ? [button(t, `${id}:merge`, app.armed === `${id}:m` ? "Sure? Merge" : "Merge into current", (cx) => app.arm(cx, `${id}:m`, (cx) =>
      app.act(cx, id, () => git(root, "merge", b.name), after, sameTip)), { armed: app.armed === `${id}:m` })] : []),
    button(t, `${id}:review`, "Review…", (cx) => { app.menu = app.menu === `review:${b.full}` ? null : `review:${b.full}`; cx.notify(); }),
    button(t, `${id}:copy`, "Copy name", (cx) => cx.write_to_clipboard(b.name)),
    ...(space ? [button(t, `${id}:go`, "Go to checkout", () => run("space.select", { id: space.id }))] : []),
    ...(!b.current ? [button(t, `${id}:delete`, app.armed === `${id}:d` ? "Sure? Delete" : (b.remote ? "Delete on remote" : "Delete"), (cx) => app.arm(cx, `${id}:d`, (cx) =>
      app.act(cx, id, () => (b.remote ? git(root, "push", remoteOf, "--delete", remoteName) : git(root, "branch", "-d", b.name)), after, sameTip)), { armed: app.armed === `${id}:d` })] : []),
  ];
  const sub = [b.upstream && !b.remote ? b.upstream : "", b.ahead ? `↑${b.ahead}` : "", b.behind ? `↓${b.behind}` : "", b.when, b.subject].filter(Boolean).join(" · ");
  const pr = d.prOf[b.name];
  const prColor = !pr ? null : pr.checks === "pass" ? t.ansi2 : pr.checks === "fail" ? t.blocked : pr.checks === "pending" ? t.ansi3 : undefined;
  const bases = all.filter((x) => !x.remote && x.full !== b.full).slice(0, 14);
  const review = app.menu === `review:${b.full}`
    ? menuList(t, `${id}:rv`, bases.map((x) => [x.name, `Review against ${x.name}`]), null, (base, cx) => {
      app.menu = null;
      cx.notify();
      cx.spawn(async () => {
        const baseSha = (await git(root, "rev-parse", base)).stdout.trim();
        app.openDiff(`Review ${b.name} → ${base}`, { tool: "git", args: ["diff", "--no-color", `${base}...${b.sha}`] },
          { content: { kind: "rev", rev: b.sha }, review: { branch: b.name, base, tip: b.sha, baseSha } });
      });
    }) : null;
  return v_flex().w_full().flex_none()
    .child(row(t, id, app.sel === id, (cx) => app.select(id, cx),
      h_flex().w_full().gap(8).items_center()
        .child(div().w(12).flex_none().text_size(12).text_color(t.accent).child(b.current ? "●" : ""))
        .child(twoLine(t, b.name, sub, { dim: b.remote }))
        .when(b.gone, (e) => e.child(pill(t, "Upstream missing", t.ansi3)))
        .when(Boolean(pr), (e) => e.child(pill(t, `#${pr.number}${pr.checks === "pass" ? " ✓" : pr.checks === "fail" ? " ✕" : pr.checks === "pending" ? " …" : pr.checks === "draft" ? " draft" : ""}`, prColor)))
        .when(b.current, (e) => e.child(pill(t, "current", t.accent))),
      actions))
    .when(Boolean(review), (e) => e.child(review));
}

function render(app, t, d) {
  const all = d.list;
  const search = app.input("branchsearch", "Search branches", (value, cx) => {
    const first = all.filter((b) => !b.remote && !b.current && b.name.toLowerCase().includes(value.toLowerCase()))[0];
    if (first && value) app.act(cx, "switch-search", () => git(app.root, "switch", first.name), ["branches", "changes", "history", "ci"]);
  });
  const query = search.value().trim().toLowerCase();
  const match = (b) => !query || b.name.toLowerCase().includes(query);
  const local = all.filter((b) => !b.remote && match(b));
  const remote = all.filter((b) => b.remote && match(b));
  const name = app.input("branch", "New branch", (value, cx) => create(app, cx, value));
  const from = app.newBranchFrom;
  return v_flex().w_full().flex_none().pb(12)
    .child(h_flex().flex_none().w_full().px(10).pt(10).pb(2).child(field(t, "br-search", search, app.isFocused("branchsearch"))))
    .child(formRow(t, "br-new", name, app.isFocused("branch"), from ? `Create from ${from.slice(0, 7)}` : "Create", (cx) => create(app, cx, name.value().trim()), false))
    .when(Boolean(from), (e) => e.child(h_flex().px(12).pb(4).gap(8).items_center().text_size(11).text_color(t.dim)
      .child(div().child(`The new branch starts at commit ${from.slice(0, 7)}.`))
      .child(div().id("br-from-x").px(4).cursor_pointer().text_color(t.muted).on_click((_e, cx) => { app.newBranchFrom = null; cx.notify(); }).child("✕"))))
    .child(section(t, "Local", local.length))
    .children(local.map((b) => branchRow(app, t, d, b, all)))
    .child(section(t, "Remote", remote.length, button(t, "br-remote", app.opts.remotes || query ? "Hide" : "Show", (cx) => { app.opts.remotes = !app.opts.remotes; cx.notify(); })))
    .when(app.opts.remotes || Boolean(query), (e) => e.children(remote.map((b) => branchRow(app, t, d, b, all))));
}

function create(app, cx, value) {
  if (!value) return;
  const from = app.newBranchFrom;
  app.act(cx, "newbranch", async () => {
    const r = await git(app.root, "switch", "-c", value, ...(from ? [from] : []));
    if (r.code === 0) { app.inputs.branch?.set_value(""); app.newBranchFrom = null; }
    return r;
  }, ["branches", "changes", "history", "ci"]);
}

export default {
  id: "branches", label: "Branches", icon: "tab-branches", refresh: 20, load, render,
  count: (d) => d?.list.filter((b) => !b.remote).length ?? 0,
};
