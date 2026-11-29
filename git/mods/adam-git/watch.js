// ADAM Git: notifications. A second block of this mod (props { role: "watch" }) stays alive in the layout and
// looks at GitHub once a minute for the repository you are working in. The first look only remembers what is
// there; after that it tells you when
//   - a CI run on your branch finishes (passed or failed),
//   - one of your pull requests is merged or closed, gets a review, a new comment, or its checks finish,
//   - someone asks you to review a pull request,
//   - an issue is assigned to you.
// Clicking a notification opens the panel on the matching tab (the panel reads shared "adam-git.goto").
import { notify, setShared, run, nextCommand, shared } from "herdr";
import { wantedDirs, repoRoot, git, gh, checksOf, runState, failure } from "./core.js";

// ADAM Settings (Git tab) writes shared("adam.cfg")["adam-git"].
const cfg = (key, fallback) => {
  const v = shared("adam.cfg")?.["adam-git"]?.[key];
  return typeof v === typeof fallback ? v : fallback;
};
const EVERY_MS = 60000;
const OPEN_PANEL = { name: "layout.select", args: { stack: "panel-body", child: "git" } };

function tell(tab, title, body, level = "info") {
  if (!cfg("notifications", true) || !cfg(`notify_${tab}`, true)) return;
  setShared("adam-git.goto", { tab, at: Date.now() });
  notify({ title, body, level, action: OPEN_PANEL });
}
const json = (r) => { try { return JSON.parse(r.stdout || "[]"); } catch { return []; } };

export function startWatcher(cx) {
  const mem = { root: null, primed: false, runs: new Map(), prs: new Map(), reviews: new Set(), issues: new Set() };
  let busy = false;

  async function look() {
    if (busy || !cfg("notifications", true)) return;
    busy = true;
    try {
      const root = await repoRoot(wantedDirs());
      if (!root) return;
      if (root !== mem.root) { mem.root = root; mem.primed = false; mem.runs.clear(); mem.prs.clear(); mem.reviews.clear(); mem.issues.clear(); }
      const quiet = !mem.primed;

      // CI runs on this branch
      const branch = (await git(root, "rev-parse", "--abbrev-ref", "HEAD")).stdout.trim();
      if (branch && branch !== "HEAD") {
        const r = await gh(root, "run", "list", "--branch", branch, "--limit", "8", "--json", "databaseId,displayTitle,workflowName,status,conclusion,headBranch");
        for (const run of r.code === 0 ? json(r) : []) {
          const before = mem.runs.get(run.databaseId);
          const state = runState(run);
          mem.runs.set(run.databaseId, state);
          if (quiet || state === before || state === "running" || state === "queued") continue;
          if (state === "pass") tell("ci", `CI passed · ${run.workflowName}`, `${run.displayTitle} · ${run.headBranch}`, "success");
          else if (state === "fail") tell("ci", `CI failed · ${run.workflowName}`, `${run.displayTitle} · ${run.headBranch}`, "error");
        }
      }

      // my pull requests
      const mine = await gh(root, "pr", "list", "--author", "@me", "--state", "all", "--limit", "15", "--json", "number,title,state,reviewDecision,statusCheckRollup,comments");
      for (const pr of mine.code === 0 ? json(mine) : []) {
        const now = { state: pr.state, review: pr.reviewDecision ?? "", checks: checksOf(pr), comments: pr.comments?.length ?? 0 };
        const was = mem.prs.get(pr.number);
        mem.prs.set(pr.number, now);
        if (quiet || !was) continue;
        const label = `#${pr.number} ${pr.title}`;
        if (now.state !== was.state && now.state === "MERGED") tell("prs", "Pull request merged", label, "success");
        else if (now.state !== was.state && now.state === "CLOSED") tell("prs", "Pull request closed", label, "warning");
        else if (now.review !== was.review && now.review === "APPROVED") tell("prs", "Pull request approved", label, "success");
        else if (now.review !== was.review && now.review === "CHANGES_REQUESTED") tell("prs", "Changes requested", label, "warning");
        else if (now.comments > was.comments) tell("prs", "New comment", label);
        else if (now.checks !== was.checks && now.state === "OPEN" && now.checks === "fail") tell("prs", "Checks failed", label, "error");
        else if (now.checks !== was.checks && now.state === "OPEN" && now.checks === "pass") tell("prs", "Checks passed", label, "success");
      }

      // review requests
      const asked = await gh(root, "pr", "list", "--search", "review-requested:@me", "--state", "open", "--limit", "15", "--json", "number,title,author");
      for (const pr of asked.code === 0 ? json(asked) : []) {
        if (!mem.reviews.has(pr.number) && !quiet) tell("prs", "Review requested", `#${pr.number} ${pr.title} · ${pr.author?.login ?? ""}`);
        mem.reviews.add(pr.number);
      }

      // issues assigned to me
      const issues = await gh(root, "issue", "list", "--assignee", "@me", "--state", "open", "--limit", "15", "--json", "number,title");
      for (const issue of issues.code === 0 ? json(issues) : []) {
        if (!mem.issues.has(issue.number) && !quiet) tell("issues", "Issue assigned to you", `#${issue.number} ${issue.title}`);
        mem.issues.add(issue.number);
      }
      mem.primed = true;
    } catch {
      /* the next look tries again */
    } finally {
      busy = false;
    }
  }

  // Commands from the palette or keys reach one shown copy, and this one is always there:
  //   adam-git.tab-<name>   opens the panel on that tab (the panel reads shared "adam-git.goto")
  //   adam-git.fetch | pull | push | refresh   do that in the repository you are working in
  cx.spawn(async () => {
    for (;;) {
      const command = await nextCommand();
      if (command.startsWith("tab-")) {
        setShared("adam-git.goto", { tab: command.slice(4), at: Date.now() });
        run("layout.select", { stack: "panel-body", child: "git" });
        run("layout.show", { id: "panel" });
        continue;
      }
      if (command === "refresh") { setShared("adam-git.refresh", Date.now()); continue; }
      if (!["fetch", "pull", "push"].includes(command)) continue;
      const root = await repoRoot(wantedDirs());
      if (!root) { notify({ title: "Git", body: "Focus a terminal inside a repository first.", level: "warning" }); continue; }
      const args = command === "fetch" ? ["fetch", "--all", "--prune"] : command === "pull" ? ["pull", "--ff-only"] : ["push"];
      let r = await git(root, ...args);
      // A branch with no upstream is pushed to origin and starts tracking it.
      if (command === "push" && r.code !== 0 && /no upstream/i.test(r.stderr)) r = await git(root, "push", "-u", "origin", "HEAD");
      setShared("adam-git.refresh", Date.now());
      notify({ title: `Git ${command} ${r.code === 0 ? "done" : "failed"}`, body: r.code === 0 ? root : failure(r), level: r.code === 0 ? "success" : "error" });
    }
  });

  cx.timer.after(4000, () => look());
  cx.timer.every(Math.max(15, cfg("watch_seconds", EVERY_MS / 1000)) * 1000, () => look());
}
