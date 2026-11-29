// ADAM System monitor: a small card from the status bar's pulse icon with CPU, memory, GPU and disk.
// sample.ps1 takes one reading (about a second); while the card is open this asks for one every few
// seconds and keeps the last readings for the little activity graphs.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, exec, appHome, shared } from "herdr";

// ADAM Settings (Monitor tab) writes shared("adam.cfg")["adam-monitor"]; read again each time the card opens.
const cfg = (key, fallback) => {
  const v = shared("adam.cfg")?.["adam-monitor"]?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
};
let EVERY_MS = 2500;
let HISTORY = 30; // readings kept for the graphs
const GRAPH_H = 22;
let GRAPH_W = 90; // one bar is 2 px wide with 1 px between
const GB = 1073741824;
const icon = (name, size = 15) => svg(`mods/adam-monitor/icons/${name}.svg`).size(size).flex_none();
const gb = (bytes) => (bytes / GB).toFixed(1);

export default class AdamMonitor extends View {
  init(_props, cx) {
    this.cx = cx;
    EVERY_MS = Math.max(500, cfg("interval_ms", 2500));
    HISTORY = Math.max(5, Math.min(120, Math.round(cfg("history", 30))));
    GRAPH_W = HISTORY * 3;
    this.now = null;      // the latest reading
    this.cpu = [];         // history of readings, newest last
    this.gpu = [];
    this.error = null;
    this.busy = false;
    this.sample();
    cx.timer.every(EVERY_MS, () => this.sample());
  }

  async sample() {
    if (this.busy) return;
    this.busy = true;
    try {
      const r = await exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", `${appHome()}/mods/adam-monitor/sample.ps1`], { timeout: 15000 });
      if (r.code !== 0 || !r.stdout?.trim()) throw new Error((r.stderr || "No reading").trim().split("\n")[0]);
      const d = JSON.parse(r.stdout);
      this.now = d;
      this.cpu = [...this.cpu, d.cpu ?? 0].slice(-HISTORY);
      if (d.gpu != null) this.gpu = [...this.gpu, d.gpu].slice(-HISTORY);
      this.error = null;
    } catch (e) {
      this.error = String(e?.message ?? e);
    }
    this.busy = false;
    this.cx.notify();
  }

  // Fill color by how full: calm, then warning, then urgent.
  color(t, pct) {
    return pct >= 85 ? t.blocked : pct >= 65 ? (t.ansi3 ?? t.blocked) : t.accent;
  }

  // Bars for what has been going on: one thin bar per reading.
  graph(t, history, color) {
    const bars = h_flex().h(GRAPH_H).w(GRAPH_W).flex_none().gap(1).items_end().overflow_hidden();
    for (let i = 0; i < HISTORY - history.length; i++) bars.child(div().w(2).h(1).rounded(1).flex_none().bg(t.border));
    for (const v of history) bars.child(div().w(2).h(Math.max(2, (GRAPH_H * Math.min(100, v)) / 100)).rounded(1).flex_none().bg(color));
    return bars;
  }

  // A filled bar for what has a limit: memory and disk.
  fill(t, fraction, color) {
    const w = Math.max(fraction > 0 ? 8 : 0, GRAPH_W * Math.min(1, Math.max(0, fraction)));
    return h_flex().h(8).w(GRAPH_W).flex_none().rounded(4).bg(t.border).overflow_hidden().child(div().h(8).rounded(4).bg(color).w(w));
  }

  row(t, id, iconName, label, graph, value) {
    return h_flex().id(id).h(34).gap(10).items_center()
      .child(icon(iconName).text_color(t.muted))
      .child(div().w(50).text_size(12.5).text_color(t.muted).child(label))
      .child(graph)
      .child(div().flex_1().min_w(0).text_right().text_size(12.5).font_medium().whitespace_nowrap().child(value));
  }

  render() {
    const t = theme();
    const d = this.now;
    const body = v_flex().w_full().h_full().bg(t.popover).text_color(t.foreground).text_size(12.5).px(16).py(12).gap(2);
    if (!d) {
      return body.child(div().text_color(t.dim).child(this.error ?? "Reading..."));
    }
    const memPct = d.mem.total ? (100 * d.mem.used) / d.mem.total : 0;
    const diskUsed = d.disk.total ? (100 * (d.disk.total - d.disk.free)) / d.disk.total : 0;
    return body
      .child(h_flex().h(24).items_center().text_color(t.dim)
        .child(div().flex_1().child("This PC"))
        .when(d.battery != null, (el) => el.child(div().child(`Battery ${d.battery}%`))))
      .child(this.row(t, "mon-cpu", "cpu", "CPU", this.graph(t, this.cpu, this.color(t, d.cpu)), `${d.cpu}%`))
      .child(this.row(t, "mon-mem", "memory", "Memory", this.fill(t, memPct / 100, this.color(t, memPct)), `${gb(d.mem.used)} / ${gb(d.mem.total)} GB`))
      .child(d.gpu != null
        ? this.row(t, "mon-gpu", "gpu", "GPU", this.graph(t, this.gpu, this.color(t, d.gpu)), `${d.gpu}%`)
        : this.row(t, "mon-gpu", "gpu", "GPU", div().w(GRAPH_W).flex_none().text_color(t.dim).child("n/a"), ""))
      .child(this.row(t, "mon-disk", "disk", d.disk.name ?? "Disk", this.fill(t, diskUsed / 100, this.color(t, diskUsed)), `${Math.round(d.disk.free / GB)} GB free`))
      .when(Boolean(this.error), (el) => el.child(div().pt(6).text_size(11).text_color(t.blocked).child(this.error)));
  }
}
