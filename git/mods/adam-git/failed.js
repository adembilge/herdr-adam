// ADAM Git: the failed-step window. A copy of this mod opened as a dialog (props { role: "ci", root, runId, title })
// shows the failed jobs of a GitHub Actions run, the names of their failed steps and the end of their log
// (up to the last 160 lines and 32 KB), with Copy log and Open on GitHub.
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay } from "herdr";
import { gh, failure } from "./core.js";
import { mono, tint, button, headIcon } from "./ui.js";

const MAX_LINES = 160;
const MAX_BYTES = 32 * 1024;
const BAD = ["failure", "timed_out", "cancelled", "startup_failure", "action_required"];

export function initFailed(app, cx) {
  const p = props();
  app.cur = 0;
  app.jobs = null;
  app.logs = {};      // job id -> { loading, text, error }
  app.fail = null;
  cx.spawn(async (cx) => {
    const r = await gh(p.root, "run", "view", String(p.runId), "--json", "jobs,url");
    if (r.code !== 0) { app.fail = failure(r); cx.notify(); return; }
    try {
      const data = JSON.parse(r.stdout);
      app.url = data.url;
      const jobs = (data.jobs ?? []).filter((j) => BAD.includes(String(j.conclusion).toLowerCase()));
      app.jobs = jobs.length ? jobs : (data.jobs ?? []).slice(0, 1);
    } catch (e) { app.fail = String(e?.message ?? e); }
    cx.notify();
    if (app.jobs?.length) loadLog(app, cx, app.jobs[0]);
  });
}

function loadLog(app, cx, job) {
  const p = props();
  if (app.logs[job.databaseId]) return;
  app.logs[job.databaseId] = { loading: true, text: "", error: null };
  cx.notify();
  cx.spawn(async (cx) => {
    const r = await gh(p.root, "run", "view", String(p.runId), "--log-failed", "--job", String(job.databaseId));
    const slot = app.logs[job.databaseId];
    slot.loading = false;
    if (r.code !== 0 && !r.stdout) slot.error = "The log is not available (it may have expired). Open it on GitHub.";
    else {
      // Drop colour codes and the timestamps each line starts with; keep the end.
      const lines = r.stdout.replace(/\x1b\[[0-9;]*m/g, "").split(String.fromCharCode(10)).map((l) => l.replace(/^\S+\t\S+\t\d{4}-\d\d-\d\dT[\d:.]+Z /, ""));
      let tail = lines.slice(-MAX_LINES).join(String.fromCharCode(10));
      if (tail.length > MAX_BYTES) tail = tail.slice(-MAX_BYTES);
      slot.text = tail;
      slot.lines = lines.length;
    }
    cx.notify();
  });
}

export function renderFailed(app, t, cx) {
  const p = props();
  const job = app.jobs?.[app.cur];
  const log = job ? app.logs[job.databaseId] : null;
  const steps = (job?.steps ?? []).filter((s) => BAD.includes(String(s.conclusion).toLowerCase()));
  return v_flex().id("adam-git-failed").size_full().min_h(0).bg(t.popover).text_color(t.foreground)
    .child(h_flex().flex_none().w_full().h(46).px(14).gap(10).items_center().border_b(1).border_color(t.border)
      .child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().child(p.title ?? "Failed run"))
      .child(button(t, "fl-copy", "Copy log", (cx) => cx.write_to_clipboard(log?.text ?? ""), { disabled: !log?.text }))
      .child(button(t, "fl-open", "Open on GitHub", () => gh(p.root, "run", "view", String(p.runId), "--web").catch(() => null)))
      .child(headIcon(t, "fl-close", "close", "Close", () => closeOverlay(p.overlay))))
    .when(Boolean(app.fail), (e) => e.child(div().p(20).text_size(12).text_color(t.blocked).child(app.fail)))
    .when(!app.fail && !app.jobs, (e) => e.child(div().p(20).text_size(12).text_color(t.dim).child("Loading…")))
    .when(Boolean(app.jobs && app.jobs.length > 1), (e) => e.child(h_flex().flex_none().w_full().px(10).py(6).gap(4).flex_wrap().border_b(1).border_color(t.border)
      .children(app.jobs.map((j, i) => div().id(`fj-${i}`).h(24).px(9).flex().items_center().rounded(6).cursor_pointer().text_size(12)
        .bg(i === app.cur ? t.selected : "#00000000").text_color(i === app.cur ? t.foreground : t.muted)
        .on_click((_e, cx) => { app.cur = i; loadLog(app, cx, j); cx.notify(); }).child(`✕ ${j.name}`)))))
    .when(Boolean(job), (e) => e.child(v_flex().flex_1().min_h(0).w_full()
      .child(h_flex().flex_none().w_full().px(14).py(8).gap(8).flex_wrap().items_center()
        .child(div().text_size(11).text_color(t.dim).child("Failed steps:"))
        .children((steps.length ? steps : [{ name: "no step marked failed" }]).map((s) => div().h(20).px(8).flex().items_center().rounded(5).text_size(11.5).bg(tint(t.blocked, "22")).text_color(t.blocked).child(s.name))))
      .child(v_flex().id("fl-log").flex_1().min_h(0).w_full().overflow_y_scrollbar().px(14).pb(12).font_family(mono()).text_size(11.5)
        .when(Boolean(log?.loading), (x) => x.child(div().text_color(t.dim).child("Fetching the log…")))
        .when(Boolean(log?.error), (x) => x.child(div().text_color(t.blocked).child(log.error)))
        .when(Boolean(log?.text), (x) => x.children(log.text.split(String.fromCharCode(10)).map((l, i) => div().id(`fl${i}`).w_full().whitespace_nowrap()
          .text_color(/error|fail|✗|exception/i.test(l) ? t.blocked : t.foreground).child(l || " ")))))));
}
