// Issues: open issues of this repository.
import { h_flex, v_flex } from "gpui-base";
import { div } from "gpui-kit";
import { gh, ago } from "../core.js";
import { button, pill, row, twoLine, chips, empty, formRow, tint } from "../ui.js";

const FIELDS = "number,title,author,labels,assignees,updatedAt,url,comments";
const FILTERS = [["mine", "Assigned to me"], ["all", "All open"]];

async function load(app) {
  const filter = app.opts.issues;
  const args = ["issue", "list", "--state", "open", "--limit", "40", "--json", FIELDS];
  if (filter === "mine") args.push("--assignee", "@me");
  const r = await gh(app.root, ...args);
  if (r.code !== 0) throw new Error((r.stderr || "gh failed").trim().split("\n").pop());
  return { filter, items: JSON.parse(r.stdout || "[]") };
}

function issueRow(app, t, issue) {
  const id = `is:${issue.number}`;
  const root = app.root;
  const actions = [
    button(t, `${id}:open`, "Open", () => app.web(["issue", "view", String(issue.number), "--web"])),
    button(t, `${id}:branch`, "Start branch", (cx) => app.act(cx, id, () => gh(root, "issue", "develop", String(issue.number), "--checkout"), ["branches", "changes", "history", "ci"])),
    button(t, `${id}:close`, app.armed === `${id}:c` ? "Sure? Close" : "Close", (cx) => app.arm(cx, `${id}:c`, (cx) =>
      app.act(cx, id, () => gh(root, "issue", "close", String(issue.number)))), { armed: app.armed === `${id}:c` }),
  ];
  const labels = (issue.labels ?? []).slice(0, 2);
  return row(t, id, app.sel === id, (cx) => app.select(id, cx),
    h_flex().w_full().gap(8).items_center()
      .child(div().w(14).flex_none().text_size(12).text_color(t.ansi2).child("◌"))
      .child(twoLine(t, `#${issue.number} ${issue.title}`,
        `${issue.author?.login ?? ""} · ${issue.comments?.length ?? 0} comments · ${ago(issue.updatedAt)}`))
      .children(labels.map((l) => pill(t, l.name, l.color ? `#${l.color}` : undefined))),
    actions);
}

function render(app, t, d) {
  const title = app.input("issue", "New issue title", (value, cx) => create(app, cx, value));
  return v_flex().w_full().flex_none().pb(12)
    .child(chips(t, "is-filter", FILTERS, d.filter, (key, cx) => { app.opts.issues = key; app.sel = null; app.load("issues", cx, true); cx.notify(); }))
    .child(formRow(t, "is-new", title, app.isFocused("issue"), "Create", (cx) => create(app, cx, title.value().trim())))
    .when(d.items.length === 0, (e) => e.child(empty(t, "No issues", d.filter === "mine" ? "None are assigned to you." : "Nothing is open.")))
    .children(d.items.map((i) => issueRow(app, t, i)));
}

function create(app, cx, title) {
  if (!title) return;
  app.act(cx, "newissue", async () => {
    const r = await gh(app.root, "issue", "create", "--title", title, "--body", "");
    if (r.code === 0) app.inputs.issue?.set_value("");
    return r;
  }, ["issues"]);
}

export default { id: "issues", label: "Issues", icon: "tab-issues", refresh: 60, load, render, count: (d) => d?.items.length ?? 0 };
