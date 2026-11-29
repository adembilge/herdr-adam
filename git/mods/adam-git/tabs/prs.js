// PRs: Branch / Repo tabs, a search box, "All PRs" and "Open" filters, and the list.
import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { gh, git, checksOf, ago } from "../core.js";
import { button, pill, row, mark, twoLine, field, segmented, subHeader, dropChip, menuList } from "../ui.js";

const FIELDS = "number,title,author,isDraft,headRefName,baseRefName,updatedAt,reviewDecision,statusCheckRollup,url,additions,deletions,state";
const WHO = [["all", "All PRs"], ["mine", "Mine"], ["review", "Review requested"]];
const STATE = [["open", "Open"], ["closed", "Closed"], ["merged", "Merged"], ["all", "All"]];

async function list(app, extra, state) {
  const r = await gh(app.root, "pr", "list", "--state", state, "--limit", "40", "--json", FIELDS, ...extra);
  if (r.code !== 0) throw new Error((r.stderr || "gh failed").trim().split("\n").pop());
  return JSON.parse(r.stdout || "[]");
}

async function load(app) {
  const o = app.opts;
  const branch = (await git(app.root, "rev-parse", "--abbrev-ref", "HEAD")).stdout.trim();
  const extra = o.prWho === "mine" ? ["--author", "@me"] : o.prWho === "review" ? ["--search", "review-requested:@me"] : [];
  const [repo, onBranch] = await Promise.all([
    list(app, extra, o.prState),
    branch && branch !== "HEAD" ? list(app, ["--head", branch], "all") : Promise.resolve([]),
  ]);
  return { branch, repo, onBranch };
}

function prRow(app, t, pr) {
  const id = `pr:${pr.number}`;
  const root = app.root;
  const open = pr.state === "OPEN";
  const state = pr.state === "MERGED" ? "merged" : pr.state === "CLOSED" ? "skip" : pr.isDraft ? "queued" : checksOf(pr);
  const review = pr.reviewDecision;
  const actions = [
    button(t, `${id}:open`, "Open", () => app.web(["pr", "view", String(pr.number), "--web"])),
    button(t, `${id}:diff`, "Diff", () => app.openDiff(`#${pr.number} ${pr.title}`, { tool: "gh", args: ["pr", "diff", String(pr.number), "--color", "never"] })),
    ...(open ? [
      button(t, `${id}:checkout`, "Check out", (cx) => app.act(cx, id, () => gh(root, "pr", "checkout", String(pr.number)), ["changes", "branches", "prs"])),
      ...(pr.isDraft ? [button(t, `${id}:ready`, "Ready", (cx) => app.act(cx, id, () => gh(root, "pr", "ready", String(pr.number))))] : []),
      ...(app.opts.prWho === "review" ? [button(t, `${id}:approve`, "Approve", (cx) => app.act(cx, id, () => gh(root, "pr", "review", String(pr.number), "--approve")))] : []),
      button(t, `${id}:merge`, app.armed === `${id}:m` ? "Sure? Squash & merge" : "Merge", (cx) => app.arm(cx, `${id}:m`, (cx) =>
        app.act(cx, id, () => gh(root, "pr", "merge", String(pr.number), "--squash", "--delete-branch"), ["prs", "branches", "changes", "history"])), { armed: app.armed === `${id}:m` }),
      button(t, `${id}:close`, app.armed === `${id}:c` ? "Sure? Close" : "Close", (cx) => app.arm(cx, `${id}:c`, (cx) =>
        app.act(cx, id, () => gh(root, "pr", "close", String(pr.number)))), { armed: app.armed === `${id}:c` }),
    ] : []),
  ];
  return row(t, id, app.sel === id, (cx) => app.select(id, cx),
    h_flex().w_full().gap(8).items_center()
      .child(mark(t, state))
      .child(twoLine(t, `#${pr.number} ${pr.title}`,
        `${pr.author?.login ?? ""} · ${pr.headRefName} → ${pr.baseRefName} · +${pr.additions ?? 0} −${pr.deletions ?? 0} · ${ago(pr.updatedAt)}`))
      .when(pr.isDraft, (e) => e.child(pill(t, "Draft")))
      .when(review === "APPROVED", (e) => e.child(pill(t, "Approved", t.ansi2)))
      .when(review === "CHANGES_REQUESTED", (e) => e.child(pill(t, "Changes", t.blocked)))
      .when(review === "REVIEW_REQUIRED", (e) => e.child(pill(t, "Review", t.ansi3))),
    actions);
}

function render(app, t, d) {
  const o = app.opts;
  const search = app.input("prsearch", "Search", () => {});
  const query = search.value().trim().toLowerCase();
  const items = (o.prView === "branch" ? d.onBranch : d.repo).filter((pr) => {
    if (!query) return true;
    if (query.startsWith("author:")) return (pr.author?.login ?? "").toLowerCase().includes(query.slice(7));
    return `#${pr.number} ${pr.title} ${pr.author?.login ?? ""} ${pr.headRefName}`.toLowerCase().includes(query);
  });
  const pick = (key, value) => (cx) => { o[key] = value; app.menu = null; app.sel = null; app.load("prs", cx, true); cx.notify(); };
  const whoLabel = WHO.find(([k]) => k === o.prWho)?.[1];
  const stateLabel = STATE.find(([k]) => k === o.prState)?.[1];
  const toggle = (id) => (cx) => { app.menu = app.menu === id ? null : id; cx.notify(); };
  return v_flex().w_full().flex_none().pb(12)
    .child(subHeader(t,
      segmented(t, "pr-view", [["branch", "Branch", d.onBranch.length], ["repo", "Repo", d.repo.length]], o.prView, (key, cx) => { o.prView = key; app.sel = null; cx.notify(); })))
    .child(div().flex_none().w_full().px(10).pt(10).pb(6).child(field(t, "pr-search", search, app.isFocused("prsearch"))))
    .child(h_flex().flex_none().w_full().px(10).pb(8).gap(6).items_center()
      .child(dropChip(t, "pr-who", whoLabel, app.menu === "pr-who", toggle("pr-who")))
      .child(dropChip(t, "pr-state", stateLabel, app.menu === "pr-state", toggle("pr-state")))
      .child(div().flex_1()))
    .when(app.menu === "pr-who", (e) => e.child(menuList(t, "pr-who-m", WHO, o.prWho, (key, cx) => pick("prWho", key)(cx))))
    .when(app.menu === "pr-state", (e) => e.child(menuList(t, "pr-state-m", STATE, o.prState, (key, cx) => pick("prState", key)(cx))))
    .child(div().flex_none().w_full().h(1).bg(t.border))
    .when(items.length === 0, (e) => e.child(div().px(14).py(12).text_size(12).text_color(t.dim).child("No matching pull requests.")))
    .children(items.map((pr) => prRow(app, t, pr)));
}

export default {
  id: "prs", label: "Pull requests", icon: "tab-prs", refresh: 45, load, render,
  count: (d) => d?.repo.length ?? 0,
};
