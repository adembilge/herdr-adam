// CI: "CI runs", with Runs / Dispatch / Artifacts like the old CI panel.
import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { gh, git, runState, ago, plainLines, sh } from "../core.js";
import { button, row, mark, twoLine, chips, segmented, subHeader, tile } from "../ui.js";

const FIELDS = "databaseId,displayTitle,workflowName,status,conclusion,headBranch,event,createdAt,url";
const SCOPES = [["branch", "This branch"], ["all", "All branches"]];

const bytes = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`);

async function load(app) {
  const scope = app.opts.ciBranch ? "branch" : "all";
  const args = ["run", "list", "--limit", "30", "--json", FIELDS];
  const branch = (await git(app.root, "rev-parse", "--abbrev-ref", "HEAD")).stdout.trim();
  if (scope === "branch" && branch && branch !== "HEAD") args.push("--branch", branch);
  const [runs, flows, arts] = await Promise.all([
    gh(app.root, ...args),
    gh(app.root, "workflow", "list", "--json", "id,name,path,state", "--limit", "30"),
    gh(app.root, "api", "repos/{owner}/{repo}/actions/artifacts?per_page=30"),
  ]);
  if (runs.code !== 0) throw new Error((runs.stderr || "gh failed").trim().split("\n").pop());
  const parse = (r, pick) => { try { return pick(JSON.parse(r.stdout || "null")); } catch { return []; } };
  return {
    scope, branch,
    items: JSON.parse(runs.stdout || "[]"),
    workflows: flows.code === 0 ? parse(flows, (x) => x ?? []) : [],
    artifacts: arts.code === 0 ? parse(arts, (x) => x?.artifacts ?? []).filter((a) => !a.expired) : [],
  };
}

function runRow(app, t, run) {
  const id = `ci:${run.databaseId}`;
  const root = app.root;
  const state = runState(run);
  const live = state === "running" || state === "queued";
  const actions = [
    button(t, `${id}:open`, "Open", () => app.web(["run", "view", String(run.databaseId), "--web"])),
    state === "fail"
      ? button(t, `${id}:log`, "Show failed step", () => app.openFailed(run))
      : button(t, `${id}:log`, "Log", (cx) => app.openView(cx, `${run.workflowName} · ${run.displayTitle}`, async () => {
        const r = await gh(root, "run", "view", String(run.databaseId), "--log");
        return plainLines(r.stdout || r.stderr || "No log yet.");
      })),
    ...(live ? [button(t, `${id}:cancel`, "Cancel", (cx) => app.act(cx, id, () => gh(root, "run", "cancel", String(run.databaseId))))] : [
      button(t, `${id}:rerun`, "Re-run", (cx) => app.act(cx, id, () => gh(root, "run", "rerun", String(run.databaseId)))),
      ...(state === "fail" ? [button(t, `${id}:rerun-failed`, "Re-run failed", (cx) => app.act(cx, id, () => gh(root, "run", "rerun", String(run.databaseId), "--failed")))] : []),
    ]),
  ];
  return row(t, id, app.sel === id, (cx) => app.select(id, cx),
    h_flex().w_full().gap(8).items_center()
      .child(mark(t, state))
      .child(twoLine(t, run.displayTitle || run.workflowName, `${run.workflowName} · ${run.headBranch} · ${run.event} · ${ago(run.createdAt)}`)),
    actions);
}

function workflowRow(app, t, wf, branch) {
  const id = `wf:${wf.id}`;
  const root = app.root;
  const disabled = wf.state !== "active";
  return row(t, id, app.sel === id, (cx) => app.select(id, cx),
    h_flex().w_full().gap(8).items_center()
      .child(div().w(14).flex_none().text_size(12).text_color(disabled ? t.dim : t.ansi2).child("▶"))
      .child(twoLine(t, wf.name, `${wf.path}${disabled ? " · disabled" : ""}`, { dim: disabled })),
    [button(t, `${id}:run`, `Run on ${branch || "default branch"}`, (cx) => app.act(cx, id, () => gh(root, "workflow", "run", String(wf.id), ...(branch && branch !== "HEAD" ? ["--ref", branch] : [])), ["ci"]), { kind: "primary", disabled }),
      button(t, `${id}:open`, "Open", () => app.web(["workflow", "view", String(wf.id), "--web"]))]);
}

function artifactRow(app, t, a) {
  const id = `ar:${a.id}`;
  const root = app.root;
  const runId = a.workflow_run?.id;
  return row(t, id, app.sel === id, (cx) => app.select(id, cx),
    h_flex().w_full().gap(8).items_center()
      .child(div().w(14).flex_none().text_size(12).text_color(t.ansi5).child("▣"))
      .child(twoLine(t, a.name, `${bytes(a.size_in_bytes ?? 0)} · ${a.workflow_run?.head_branch ?? ""} · ${ago(a.created_at)}`)),
    [button(t, `${id}:dl`, "Download", (cx) => app.act(cx, id, async () => {
      const home = (await sh("cmd", ["/c", "echo", "%USERPROFILE%"], root)).stdout.trim();
      return gh(root, "run", "download", String(runId), "-n", a.name, "-D", `${home}\\Downloads\\${a.name}`);
    }), { disabled: !runId }),
      button(t, `${id}:open`, "Open run", () => app.web(["run", "view", String(runId), "--web"]), { disabled: !runId })]);
}

function render(app, t, d) {
  const o = app.opts;
  const head = subHeader(t,
    h_flex().gap(8).items_center().min_w(0)
      .child(div().flex_none().text_size(13).font_semibold().child("CI runs"))
      .child(div().min_w(0).truncate().text_size(11).text_color(t.dim).child(app.slug)));
  const tabs = h_flex().flex_none().w_full().px(10).py(8).child(
    segmented(t, "ci-view", [["runs", "Runs", d.items.length], ["dispatch", "Dispatch"], ["artifacts", "Artifacts", d.artifacts.length]], o.ciView, (key, cx) => { o.ciView = key; app.sel = null; cx.notify(); }));
  const body = v_flex().w_full().flex_none();
  if (o.ciView === "runs") {
    body.child(chips(t, "ci-scope", SCOPES, d.scope, (key, cx) => { o.ciBranch = key === "branch"; app.sel = null; app.load("ci", cx, true); cx.notify(); }));
    if (d.items.length === 0) body.child(tile(t, "No workflow runs yet.", d.scope === "branch" ? `Nothing ran on ${d.branch || "this branch"} yet.` : "Runs appear here after a workflow executes."));
    body.children(d.items.map((run) => runRow(app, t, run)));
  } else if (o.ciView === "dispatch") {
    if (d.workflows.length === 0) body.child(tile(t, "No workflows found.", "Add a workflow under .github/workflows."));
    body.children(d.workflows.map((wf) => workflowRow(app, t, wf, d.branch)));
  } else {
    if (d.artifacts.length === 0) body.child(tile(t, "No artifacts found.", "None of the latest runs of any workflow produced artifacts."));
    body.children(d.artifacts.map((a) => artifactRow(app, t, a)));
  }
  return v_flex().w_full().flex_none().pb(12).child(head).child(tabs).child(body);
}

export default {
  id: "ci", label: "CI", icon: "tab-ci", refresh: 12, load, render,
  count: (d) => d?.items.filter((r) => r.status !== "completed").length ?? 0,
};
