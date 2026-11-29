// ADAM Git: one panel for the repository you are working in, on GitHub and in git. Tabs (icons):
//   Changes   Unstaged / Staged / Untracked as a folder tree or a flat list, commit (Commit all when nothing is staged,
//             Amend; the draft is kept), Commits not yet pushed, stashes; a discarded file becomes a stash.
//   Branches  search, switch, create (from here or from a commit), merge, fast-forward, push, delete, review against a base
//   History   the commit graph of every branch, with GitHub marks (pull request, workflow run, release)
//   PRs, CI, Issues   as on GitHub: lists, filters, actions; CI shows runs, dispatch, artifacts and failed steps
// Diffs open in their own window (diffview.js): side by side or inline, file list, word marks, syntax colours, gaps,
// full file, stage / unstage hunks, viewed ticks, and branch review with notes. Failed steps: failed.js.
// It runs git and gh (GitHub CLI, signed in) in the folder of the focused terminal; before it changes anything it
// checks that what was shown is still true. The name in the header lists the repositories near this one (repos.js).
// A second block of this mod with props { role: "watch" } stays alive in the layout, sends notifications and answers the
// palette commands (watch.js); this file is the panel.
// Files: core.js (running and reading git/gh), ui.js (pieces), graph.js, syntax.js, diffparse.js, shown.js, tabs/*.js.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState } from "gpui-base";
import { theme, props, shared, checking, exec, nextCommand, openOverlay } from "herdr";
import { wantedDirs, repoRoot, failure, git, slugOf } from "./core.js";
import { icon, button, iconButton, pill, loading, empty, textLines, menuList } from "./ui.js";
import { panelShown } from "./shown.js";
import { startWatcher } from "./watch.js";
import { initDiff, renderDiff } from "./diffview.js";
import { initFailed, renderFailed } from "./failed.js";
import { nearbyRepos, reposInside } from "./repos.js";
import { TABS } from "./tabs/index.js";

const base = (path) => String(path ?? "").split(/[\\/]/).filter(Boolean).pop() ?? "";

export default class AdamGit extends View {
  init(_props, cx) {
    const role = props()?.role;
    this.role = role === "watch" || role === "diff" || role === "ci" ? role : "panel";
    if (this.role === "watch") {
      if (!checking()) startWatcher(cx);
      return;
    }
    if (this.role === "diff") {
      if (!checking()) initDiff(this, cx);
      return;
    }
    if (this.role === "ci") {
      if (!checking()) initFailed(this, cx);
      return;
    }
    const saved = localStorage.getItem("tab");
    this.tab = TABS.some((t) => t.id === saved) ? saved : "changes";
    this.root = null;
    this.repos = [];            // the repositories near this one, for the header's list
    this.slug = "";
    this.menu = null;           // an open dropdown: its id
    this.checked = false;
    this.dirKey = "";
    this.cache = {};            // tab -> { data, error, at, loading }
    this.sel = null;            // the selected row's id (its actions show beneath it)
    this.view = null;           // a diff or log shown over the tab: { title, body, loading, error }
    this.note = null;           // the last failure
    this.armed = null;          // a destructive button pressed once
    this.busy = new Set();
    this.folds = new Set();     // folded sections and folders in Changes
    this.inputs = {};
    this.submits = {};
    this.makeInputs();
    this.focusedInput = null;
    this.touchedSeen = undefined;
    this.newBranchFrom = null;  // a commit a new branch should start from
    this.opts = { prView: "repo", prWho: "all", prState: "open", ciView: "runs", ciBranch: true, chView: "changes", chTree: localStorage.getItem("chTree") === "flat" ? "flat" : "tree", diffMode: localStorage.getItem("diffMode") === "inline" ? "inline" : "split", issues: "mine", historyAll: false, remotes: false };
    this.gotoSeen = shared("adam-git.goto")?.at ?? 0;
    this.tick0 = 0;
    this.resolving = false;
    if (checking()) return;
    this.resolve(cx);
    cx.timer.every(2500, (cx) => this.tick(cx));
    // `adam-git.tab-prs` (from the palette or a key) opens that tab.
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        if (command.startsWith("tab-")) this.pick(command.slice(4), cx);
      }
    });
  }

  // ---- which repository, and keeping it fresh ----
  tick(cx) {
    this.tick0++;
    const go = shared("adam-git.goto");
    if (go && go.at > this.gotoSeen) {
      this.gotoSeen = go.at;
      if (TABS.some((t) => t.id === go.tab)) this.pick(go.tab, cx);
    }
    const touched = shared("adam-git.refresh") ?? 0;
    if (touched > (this.touchedSeen ?? touched)) this.refreshAll(cx, Object.keys(this.cache));
    this.touchedSeen = touched;
    if (!panelShown()) return;
    const key = wantedDirs().join("|");
    if (key !== this.dirKey) return this.resolve(cx);
    const spec = TABS.find((t) => t.id === this.tab);
    const every = Math.max(1, Math.round((spec?.refresh ?? 10) / 2.5));
    if (this.root && !this.view && this.tick0 % every === 0) this.load(this.tab, cx);
  }

  resolve(cx) {
    if (this.resolving) return;
    this.resolving = true;
    cx.spawn(async (cx) => {
      const dirs = wantedDirs();
      this.dirKey = dirs.join("|");
      // The repository chosen in the header for this folder wins; else the one the folder is in; else, in a folder
      // that is not a repository but holds some, the first of them.
      const chosen = localStorage.getItem(`repo:${this.dirKey}`);
      let root = chosen ? await repoRoot([chosen]) : null;
      if (!root) root = await repoRoot(dirs);
      if (!root) {
        for (const dir of dirs) {
          const inside = await reposInside(dir);
          if (inside.length) { root = await repoRoot([inside[0]]); break; }
        }
      }
      this.resolving = false;
      if (root !== this.root) {
        this.root = root;
        this.cache = {};
        this.sel = null;
        this.view = null;
        this.note = null;
      }
      this.checked = true;
      if (root) this.inputs.commit?.set_value(localStorage.getItem(`draft:${root}`) ?? "");
      this.repos = root ? await nearbyRepos(root).catch(() => []) : [];
      this.slug = root ? slugOf((await git(root, "remote", "get-url", "origin")).stdout) : "";
      if (root) this.load(this.tab, cx, true);
      cx.notify();
    });
  }

  // ---- a tab's data ----
  load(tab, cx, force = false) {
    const spec = TABS.find((t) => t.id === tab);
    if (!spec || !this.root) return;
    const slot = (this.cache[tab] ??= { data: null, error: null, at: 0, loading: false });
    if (slot.loading) return;
    slot.loading = true;
    if (force && !slot.data) cx.notify();
    const root = this.root;
    cx.spawn(async (cx) => {
      let data = null, error = null;
      try { data = await spec.load(this); } catch (e) { error = String(e?.message ?? e).slice(0, 240); }
      slot.loading = false;
      if (this.root !== root) return;
      slot.at = Date.now();
      if (error) slot.error = error; else { slot.error = null; slot.data = data; }
      cx.notify();
    });
  }
  pick(tab, cx) {
    if (this.tab === tab || !TABS.some((t) => t.id === tab)) return;
    this.tab = tab;
    localStorage.setItem("tab", tab);
    this.sel = null;
    this.view = null;
    this.note = null;
    this.menu = null;
    this.load(tab, cx, true);
    cx.notify();
  }
  refreshAll(cx, tabs) {
    for (const t of tabs ?? [this.tab]) this.load(t, cx, true);
  }

  // ---- doing things ----
  // Runs `work` (a promise of {code, stdout, stderr}); a failure shows as a note; the tabs named in `after` reload.
  // Before anything changes it checks that what was shown is still true: HEAD is on the same branch (and `guard`,
  // an optional async check, says nothing is amiss). If an agent moved something in between, nothing is done.
  act(cx, key, work, after, guard) {
    if (this.busy.has(key)) return;
    this.busy.add(key);
    this.note = null;
    cx.notify();
    cx.spawn(async (cx) => {
      const why = await this.verify(guard).catch(() => null);
      if (why) {
        this.busy.delete(key);
        this.note = `${why} Nothing was changed; refreshed.`;
        this.refreshAll(cx, [...new Set([...(after ?? []), this.tab, "changes"])]);
        cx.notify();
        return;
      }
      let r;
      try { r = await work(); } catch (e) { r = { code: -1, stderr: String(e?.message ?? e) }; }
      this.busy.delete(key);
      if (r && r.code !== 0) this.note = failure(r);
      this.refreshAll(cx, after ?? [this.tab]);
      cx.notify();
    });
  }
  async verify(guard) {
    const shown = this.cache.changes?.data?.branch;
    if (shown) {
      const r = await git(this.root, "rev-parse", "--abbrev-ref", "HEAD");
      const now = r.stdout.trim();
      const expect = shown.startsWith("HEAD (") ? "HEAD" : shown;
      if (r.code === 0 && now && now !== expect) return `The branch is now ${now}, not ${shown}.`;
    }
    return guard ? guard() : null;
  }
  // A destructive button: the first press arms it, a second one within 3 s runs it.
  arm(cx, key, fn) {
    if (this.armed === key) {
      this.armed = null;
      fn(cx);
      return;
    }
    this.armed = key;
    cx.notify();
    cx.timer.after(3000, (cx) => { if (this.armed === key) { this.armed = null; cx.notify(); } });
  }
  select(id, cx) {
    this.sel = this.sel === id ? null : id;
    cx.notify();
  }
  // Opens a diff or a log over the tab: `loader` resolves to a { lines, cut, total } body.
  openView(cx, title, loader) {
    const mine = { title, body: null, loading: true, error: null };
    this.view = mine;
    cx.notify();
    cx.spawn(async (cx) => {
      try { mine.body = await loader(); } catch (e) { mine.error = String(e?.message ?? e).slice(0, 240); }
      mine.loading = false;
      cx.notify();
    });
  }
  // A diff in its own window, inline or side by side. `source`: { tool: "git" | "gh", args } or { untracked: path }.
  openDiff(title, source, extra = {}) {
    openOverlay({ mod: "adam-git", kind: "dialog", width: 1100, height: 720, props: { role: "diff", root: this.root, title, source, ...extra } });
  }
  // The failed jobs of a run, their failed steps and the end of their log, in a window.
  openFailed(run) {
    openOverlay({ mod: "adam-git", kind: "dialog", width: 900, height: 600, props: { role: "ci", root: this.root, runId: run.databaseId, title: `${run.workflowName} · ${run.displayTitle}` } });
  }
  // A file of the repository, in whatever the system opens it with.
  openFile(path) {
    exec("rundll32.exe", ["url.dll,FileProtocolHandler", `${this.root}/${path}`.split("/").join(String.fromCharCode(92))]).catch(() => {});
  }
  web(args) {
    return exec("gh", args, { cwd: this.root, timeout: 20000 }).catch(() => null);
  }

  // The text fields are made once, in init (a field can't be made while drawing). `input` hands one out and
  // sets what Enter does: `onSubmit(value, cx)`.
  makeInputs() {
    const fields = { commit: "Commit message", branch: "New branch from here", issue: "New issue title", branchsearch: "Search branches", note: "Note", prsearch: "Search · #482, text, author:login", tag: "New tag, e.g. v1.2.0" };
    for (const [name, placeholder] of Object.entries(fields)) {
      const state = InputState.new({ placeholder });
      this.inputs[name] = state;
      // The commit message is kept per repository, so it is still there after a restart.
      state.on("change", (_e, cx) => { if (name === "commit" && this.root) localStorage.setItem(`draft:${this.root}`, state.value()); cx.notify(); });
      state.on("focus", (_e, cx) => { this.focusedInput = name; cx.notify(); });
      state.on("blur", (_e, cx) => { if (this.focusedInput === name) this.focusedInput = null; cx.notify(); });
      state.on("submit", (_e, cx) => this.submits[name]?.(state.value().trim(), cx));
    }
  }
  input(name, _placeholder, onSubmit) {
    this.submits[name] = onSubmit;
    return this.inputs[name];
  }
  isFocused(name) { return this.focusedInput === name; }

  // ---- drawing ----
  header(t) {
    const slot = this.cache[this.tab];
    const status = this.cache.changes?.data;
    return h_flex().flex_none().w_full().h(40).px(12).gap(8).items_center()
      // The mark opens the repository on GitHub; the name lists the repositories near it when there are more than one.
      .child(div().id("git-home").size(28).flex_none().flex().items_center().justify_center().rounded(7).cursor_pointer().tooltip("Open on GitHub")
        .hover((s) => s.bg(t.hover)).on_click(() => this.web(["repo", "view", "--web"]))
        .child(svg(icon("github")).size(16).text_color(t.foreground)))
      .child(h_flex().id("git-name").h(28).px(6).gap(5).min_w(0).items_center().rounded(7)
        .when(this.repos.length > 1, (e) => e.cursor_pointer().tooltip("Switch repository").hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => { this.menu = this.menu === "repos" ? null : "repos"; cx.notify(); }))
        .child(div().min_w(0).truncate().text_size(13).font_semibold().child(this.root ? base(this.root) : "GitHub"))
        .when(this.repos.length > 1, (e) => e.child(svg(icon("chevron")).size(11).flex_none().text_color(t.muted))))
      .when(Boolean(status?.branch), (e) => e.child(pill(t, status.branch, t.accent)))
      .child(div().flex_1())
      .child(iconButton(t, "git-refresh", "↻", "Refresh", (cx) => this.refreshAll(cx, TABS.map((x) => x.id).filter((id) => this.cache[id] || id === this.tab)), { spin: Boolean(slot?.loading) }));
  }

  // One icon button per tab (the name shows as a tooltip), with its count beside it.
  tabs(t) {
    return h_flex().flex_none().w_full().px(10).pb(6).gap(2).items_center()
      .children(TABS.map((spec) => {
        const on = spec.id === this.tab;
        const count = spec.count?.(this.cache[spec.id]?.data);
        return h_flex().id(`git-tab-${spec.id}`).h(36).min_w(40).px(9).gap(5).items_center().justify_center().rounded(9).cursor_pointer()
          .bg(on ? t.selected : "#00000000").text_color(on ? t.foreground : t.muted).tooltip(spec.label)
          .hover((s) => s.bg(on ? t.selected : t.hover).text_color(t.foreground)).on_click((_e, cx) => this.pick(spec.id, cx))
          .child(svg(icon(spec.icon)).size(21).flex_none())
          .when(Boolean(count), (e) => e.child(div().text_size(12).font_semibold().text_color(on ? t.foreground : t.dim).child(String(count))));
      }));
  }

  body(t) {
    if (!this.checked) return loading(t);
    if (!this.root) return empty(t, "Not a git repository", "Focus a terminal inside one.");
    if (this.view) return this.viewBody(t);
    const spec = TABS.find((x) => x.id === this.tab);
    const slot = this.cache[this.tab];
    if (!slot || (!slot.data && !slot.error)) return loading(t);
    if (slot.error && !slot.data) return empty(t, "Couldn't read this", slot.error);
    return spec.render(this, t, slot.data);
  }

  viewBody(t) {
    const v = this.view;
    return v_flex().w_full().flex_none()
      .child(h_flex().w_full().h(34).px(8).gap(8).items_center().flex_none()
        .child(button(t, "git-view-back", "← Back", (cx) => { this.view = null; cx.notify(); }))
        .child(div().flex_1().min_w(0).truncate().text_size(12).font_semibold().child(v.title)))
      .when(v.loading, (e) => e.child(loading(t)))
      .when(Boolean(v.error), (e) => e.child(empty(t, "Couldn't load", v.error)))
      .when(Boolean(v.body), (e) => e.child(v.body.lines.length ? textLines(t, v.body) : empty(t, "Nothing to show")));
  }

  render(cx) {
    const t = theme();
    if (this.role === "watch") return div().w(0).h(0);
    if (this.role === "diff") return renderDiff(this, t, cx);
    if (this.role === "ci") return renderFailed(this, t, cx);
    return v_flex().id("adam-git").size_full().min_h(0).bg(t.surface).text_color(t.foreground).text_size(12.5)
      .child(this.header(t))
      .when(this.menu === "repos" && this.repos.length > 1, (e) => e.child(menuList(t, "git-repos", this.repos.map((r) => [r.path, `${r.name}${r.rel ? `  ·  ${r.rel}` : ""}`]), this.root, (path, cx) => {
        localStorage.setItem(`repo:${this.dirKey}`, path);
        this.menu = null;
        this.resolve(cx);
        cx.notify();
      })))
      .child(this.tabs(t))
      .when(Boolean(this.note), (e) => e.child(h_flex().flex_none().w_full().px(12).py(5).gap(8).items_start()
        .bg(t.blocked + "22").child(div().flex_1().min_w(0).text_size(11).text_color(t.blocked).child(this.note))
        .child(div().id("git-note-x").px(4).cursor_pointer().text_color(t.blocked).on_click((_e, cx) => { this.note = null; cx.notify(); }).child("✕"))))
      .child(v_flex().id("git-body").flex_1().min_h(0).w_full().overflow_y_scrollbar().child(this.body(t)));
  }
}
