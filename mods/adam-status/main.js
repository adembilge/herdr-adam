import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, theme, run, window, keys, focused, appHome, readTextFile, openOverlay, shared, layout } from "herdr";

const islands = () => (layout()?.children ?? []).some((c) => c.id === "sidebar" && c.gap === 12); // ADAM: rounded cards when Islands is on

import { polished } from "./polish.js";
import { startOutsideToasts } from "./notify.js";
import { startPomodoro } from "./pomodoro.js";

// The palette chord as actually bound ("Ctrl+Shift+P"), or null when unbound.
function chord() {
  const mac = window()?.platform === "macos";
  const mod = { cmd: mac ? "⌘" : "Ctrl+", ctrl: mac ? "⌃" : "Ctrl+", shift: mac ? "⇧" : "Shift+", alt: mac ? "⌥" : "Alt+", option: mac ? "⌥" : "Alt+" };
  const b = keys().find((k) => k.section === "global" && k.action === "app.palette");
  const parts = b && b.keys.endsWith("--") ? [...b.keys.slice(0, -2).split("-"), "-"] : b?.keys.split("-");
  return parts ? parts.map((p) => mod[p.toLowerCase()] ?? p.toUpperCase()).join("") : null;
}

// ADAM: Claude Code's model, effort and context for the focused terminal. claude-statusline.js
// (Claude's statusLine command) writes data/adam-claude/<terminal>.json; this reads it.
const CLAUDE_DIR = () => `${appHome()}/data/adam-claude`;

export default class AdamStatus extends View {
  init(_props, cx) {
    startOutsideToasts(cx);
    startPomodoro(cx);
    this.claude = null;
    cx.timer.every(1000, () => this.readClaude(cx));
  }

  async readClaude(cx) {
    const f = focused();
    const agent = f?.terminal && agents().find((a) => a.address === f.terminal && a.app === "claude-code");
    let next = null;
    if (agent) {
      const text = await readTextFile(`${CLAUDE_DIR()}/${f.terminal}.json`).catch(() => null);
      try { next = text ? { terminal: f.terminal, blocked: agent.status === "blocked", data: JSON.parse(text) } : null; } catch {}
    }
    const key = next && JSON.stringify([next.terminal, next.blocked, next.data._at]);
    if (key !== this.claudeKey) { this.claudeKey = key; this.claude = next; cx.notify(); }
  }

  claudeBar(t) {
    const c = this.claude;
    if (!c) return null;
    const d = c.data;
    const w = d.context_window ?? {};
    const pct = Math.round(w.used_percentage ?? 0);
    const SIZE = { context: [250, 245], usage: [282, 215] };
    const open = (kind) => openOverlay({
      mod: "adam-claude", kind: "popup", width: SIZE[kind][0], height: SIZE[kind][1],
      props: { kind, terminal: c.terminal, blocked: c.blocked, data: d },
    });
    const five = Math.round(d.rate_limits?.five_hour?.used_percentage ?? 0);
    const fiveFill = five >= 80 ? t.blocked : five >= 60 ? t.ansi3 : t.accent;
    // Model and effort only show; context and usage open a card.
    const label = (id, icon, text) => h_flex().id(id).h(22).px(7).gap(6).items_center().text_color(t.muted)
      .child(svg(`mods/adam-status/${icon}.svg`).size(13).flex_none()).child(text);
    const fill = pct >= 80 ? t.blocked : pct >= 60 ? t.ansi3 : t.accent;
    return h_flex().gap(2).items_center()
      .child(label("adam-claude-model", "model", d.model?.display_name ?? "Model"))
      .child(label("adam-claude-effort", "effort", d.effort?.level ?? "effort"))
      .child(h_flex().id("adam-claude-context").h(22).px(7).gap(6).rounded(5).items_center().text_color(t.muted).cursor_pointer()
        .tooltip("Context").hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => open("context"))
        .child(svg("mods/adam-status/context.svg").size(13).flex_none())
        .child(h_flex().w(48).h(4).rounded(2).bg(t.border).child(div().h(4).rounded(2).bg(fill).w(Math.max(2, (48 * Math.min(100, pct)) / 100))))
        .child(`${pct}%`))
      .child(h_flex().id("adam-claude-usage").h(22).px(7).gap(6).rounded(5).items_center().text_color(t.muted).cursor_pointer()
        .tooltip("Usage").hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => open("usage"))
        .child(svg("mods/adam-status/usage.svg").size(13).flex_none())
        .child(h_flex().w(28).h(4).rounded(2).bg(t.border).child(div().h(4).rounded(2).bg(fiveFill).w(Math.max(2, (28 * Math.min(100, five)) / 100)))));
  }

  render() {
    const t = theme();
    const list = agents();
    const working = list.filter((a) => a.status === "working").length;
    const needs = list.filter((a) => a.status === "blocked").length;
    const words = `${working} ${working === 1 ? "Agent" : "Agents"} working` + (needs ? ` · ${needs} need${needs === 1 ? "s" : ""} you` : "");
    // Working: the ring turns. Blocked: it takes the blocked color. Otherwise a still ring.
    const color = needs ? t.blocked : working ? (t.working ?? t.accent) : t.dim;
    const ring = working
      ? svg("mods/adam-chrome/spinner.svg").size(13).flex_none().text_color(color).spin(900)
      : div().size(9).rounded_full().flex_none().border(1.5).border_color(color);
    const key = chord();
    return h_flex().size_full().px(14).items_center().bg(t.chrome).when(islands(), (el) => el.rounded(14).overflow_hidden()).when(!islands(), (el) => el.border_t(1).border_color(t.border)).text_size(polished() ? 11.5 : 11.8).text_color(t.muted)
      .when(Boolean(this.claude), (el) => el.child(this.claudeBar(t)))
      .child(div().flex_1())
      .child(h_flex().id("adam-working").gap(6).items_center().tooltip(words).child(ring).child(div().font_medium().child(String(working))))
      .child(div().w(12))
      .child(div().id("adam-palette").size(22).flex().items_center().justify_center().rounded(5).text_color(t.dim).cursor_pointer()
        .tooltip(key ? `Command palette · ${key}` : "Command palette")
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click(() => run("app.palette"))
        .child(svg("mods/adam-status/command.svg").size(14)));
  }
}
