// ADAM Pomodoro panel: the clock, break idea, statistics, settings.
// It only draws shared state and sends requests; the clock itself is the engine in
// mods/adam-status/pomodoro.js (it runs even while this panel is closed).
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, shared, setShared, layout } from "herdr";
import { panelShown } from "./panel-shown.js";

// Keys and defaults shared with mods/adam-status/pomo-state.js (a mod can't import another's files).
const KEY = {
  state: "adam.pomodoro.state", settings: "adam.pomodoro.settings", stats: "adam.pomodoro.stats",
  cmd: "adam.pomodoro.cmd", tip: "adam.pomodoro.tip",
};
const DEFAULTS = { focus: 25, short: 5, long: 15, rounds: 4, mute: true };
const PRESETS = [
  { name: "Classic", hint: "25 / 5 / 15", focus: 25, short: 5, long: 15, rounds: 4 },
  { name: "Deep work", hint: "50 / 10 / 20", focus: 50, short: 10, long: 20, rounds: 3 },
];
const PHASES = [["focus", "Focus"], ["short", "Short break"], ["long", "Long break"]];
const RING = 196;
const islands = () => (layout()?.children ?? []).some((c) => c.id === "sidebar" && c.gap === 12);
const icon = (name, size = 16) => svg(`mods/adam-pomodoro/icons/${name}.svg`).size(size).flex_none();

const settings = () => ({ ...DEFAULTS, ...(shared(KEY.settings) ?? {}) });
const state = () => shared(KEY.state) ?? { phase: "focus", status: "idle", remaining: settings().focus * 60000, round: 0 };
const send = (name, value) => setShared(KEY.cmd, { id: `${Date.now()}-${Math.random()}`, name, value });
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
const duration = (ms) => {
  const m = Math.round(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
};
// One color per phase, here and in the status bar chip.
const phaseColor = (t, phase) => (phase === "focus" ? t.blocked : phase === "short" ? t.working ?? t.ansi2 : t.ansi4 ?? t.accent);

export default class AdamPomodoro extends View {
  init(_props, cx) {
    this.tab = "timer";
    this.range = "today";
    this.width = 330;
    cx.timer.every(1000, () => { if (panelShown("adam-pomodoro")) cx.notify(); });
  }

  // Pieces
  card(t) {
    return v_flex().gap(10).p(14).rounded(12).border_1().border_color(t.border).bg(t.raised);
  }

  label(t, text) {
    return div().text_size(10.5).font_medium().text_color(t.dim).child(text.toUpperCase());
  }

  // A row of pills where one is on: the phases, the tabs, the ranges.
  segmented(t, idPrefix, items, current, pick, colors = null) {
    return h_flex().p(3).gap(2).rounded(10).bg(t.raised).border_1().border_color(t.border).children(items.map(([id, text]) =>
      h_flex().id(`${idPrefix}-${id}`).flex_1().h(26).px(10).gap(6).rounded(8).items_center().justify_center().text_size(12)
        .cursor_pointer().whitespace_nowrap()
        .when(Boolean(colors?.[id]), (el) => el.child(div().size(6).rounded_full().flex_none().bg(colors[id])))
        .when(current === id, (el) => el.bg(t.background).text_color(t.foreground).font_medium())
        .when(current !== id, (el) => el.text_color(t.muted).hover((s) => s.text_color(t.foreground)))
        .on_click((_e, cx) => { pick(id); cx.notify(); }).child(text)));
  }

  round(t, id, size, name, onClick, fill = null, fg = null, tip = "") {
    return h_flex().id(id).size(size).rounded_full().flex_none().items_center().justify_center().cursor_pointer()
      .when(Boolean(tip), (el) => el.tooltip(tip))
      .bg(fill ?? t.raised).border_1().border_color(fill ?? t.border).text_color(fg ?? t.foreground)
      .hover((s) => s.opacity(0.85)).on_click(() => onClick()).child(icon(name, size > 48 ? 22 : 16));
  }

  bar(t, fraction, color, width, h = 5) {
    return h_flex().h(h).w(width).rounded(h / 2).bg(t.border).overflow_hidden()
      .child(div().h(h).rounded(h / 2).bg(color).w(Math.max(fraction > 0 ? h : 0, width * Math.min(1, fraction))));
  }

  // Timer
  timer(t) {
    const s = state();
    const set = settings();
    const total = set[s.phase] * 60000;
    const left = s.status === "running" ? s.endsAt - Date.now() : s.remaining ?? total;
    const isBreak = s.phase !== "focus";
    const color = phaseColor(t, s.phase);
    const frame = Math.max(0, Math.min(100, Math.round((100 * left) / (total || 1))));
    const done = (s.round ?? 0) % set.rounds;
    const status = s.status === "running" ? (isBreak ? "Resting" : "Focusing") : s.status === "paused" ? "Paused" : "Ready";

    const ring = div().relative().size(RING).flex_none()
      .child(svg("mods/adam-pomodoro/ring/ring-track.svg").absolute().inset_0().size(RING).text_color(t.border))
      .child(svg(`mods/adam-pomodoro/ring/ring-${frame}.svg`).absolute().inset_0().size(RING).text_color(color))
      .child(v_flex().absolute().inset_0().items_center().justify_center().gap(2)
        .child(div().text_size(11).font_medium().text_color(color).child(status.toUpperCase()))
        .child(div().text_size(40).font_semibold().text_color(t.foreground).child(clock(left)))
        .child(div().text_size(11.5).text_color(t.dim).child(isBreak ? (s.phase === "long" ? "Long break" : "Short break") : `Round ${done + 1} of ${set.rounds}`)));

    const play = s.status === "running"
      ? this.round(t, "pomo-pause", 56, "pause", () => send("pause"), color, t.background, "Pause")
      : s.status === "paused"
        ? this.round(t, "pomo-resume", 56, "play", () => send("resume"), color, t.background, "Resume")
        : this.round(t, "pomo-start", 56, "play", () => send("start"), color, t.background, "Start");

    const view = v_flex().gap(16).p(16)
      .child(this.segmented(t, "pomo-phase", PHASES, s.phase, (id) => send("phase", id), { focus: phaseColor(t, "focus"), short: phaseColor(t, "short"), long: phaseColor(t, "long") }))
      .child(h_flex().justify_center().child(ring))
      .child(h_flex().gap(14).items_center().justify_center()
        .child(this.round(t, "pomo-reset", 40, "reset", () => send("reset"), null, null, "Reset"))
        .child(play)
        .child(this.round(t, "pomo-skip", 40, "skip", () => send("skip"), null, null, "Skip")))
      .child(this.todayCard(t));
    if (isBreak) view.child(this.breakCard(t));
    return view;
  }

  // Today in tomatoes: one dot per finished round, in groups of four.
  todayCard(t) {
    const day = (shared(KEY.stats)?.days ?? {})[dayKey(new Date())] ?? { rounds: 0, focusMs: 0 };
    const dots = h_flex().gap(4).items_center().flex_wrap();
    for (let i = 0; i < day.rounds; i++) {
      dots.child(div().size(10).rounded_full().bg(t.blocked));
      if (i % 4 === 3 && i < day.rounds - 1) dots.child(div().w(8));
    }
    return this.card(t)
      .child(h_flex().items_center()
        .child(this.label(t, "Today"))
        .child(div().flex_1())
        .child(div().text_size(12).text_color(t.muted).child(`${day.rounds} ${day.rounds === 1 ? "round" : "rounds"} · ${duration(day.focusMs)}`)))
      .child(day.rounds ? dots : div().text_size(12).text_color(t.dim).child("No finished rounds yet."));
  }

  breakCard(t) {
    const tip = shared(KEY.tip);
    if (!tip) return div();
    return this.card(t)
      .child(h_flex().items_center().gap(8)
        .child(icon("sparkle", 14).text_color(phaseColor(t, state().phase)))
        .child(div().flex_1().child(this.label(t, "Break idea")))
        .child(h_flex().id("pomo-tip-next").h(24).px(8).gap(5).rounded(6).items_center().text_size(11).text_color(t.muted).cursor_pointer()
          .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => send("tip"))
          .child(icon("shuffle", 12)).child("Another")))
      .child(div().text_size(16).font_semibold().child(tip.title))
      .child(div().text_size(12.5).text_color(t.muted).child(tip.text));
  }

  // Stats
  stats(t) {
    const days = shared(KEY.stats)?.days ?? {};
    const week = Array.from({ length: 7 }, (_v, i) => {
      const d = new Date(Date.now() - (6 - i) * 86400000);
      return { d, ...{ rounds: 0, focusMs: 0, spaces: {}, ...(days[dayKey(d)] ?? {}) } };
    });
    const today = week[6];
    const sum = (f) => week.reduce((n, x) => n + f(x), 0);
    let streak = 0;
    for (let i = 0; i <= 365; i++) {
      const d = days[dayKey(new Date(Date.now() - i * 86400000))];
      if (d?.rounds > 0) streak++;
      else if (i > 0) break;
    }
    const inner = this.width - 32;
    const tile = (name, value, label, color) => v_flex().flex_1().min_w(0).gap(4).p(12).rounded(12).border_1().border_color(t.border).bg(t.raised)
      .child(icon(name, 15).text_color(color))
      .child(div().text_size(20).font_semibold().child(value))
      .child(div().text_size(11).text_color(t.dim).child(label));
    const max = Math.max(1, ...week.map((x) => x.focusMs));
    const chart = h_flex().h(104).items_end().gap(8).children(week.map((x, i) =>
      v_flex().flex_1().items_center().justify_end().gap(4).h_full()
        .child(div().text_size(10).text_color(t.dim).child(x.focusMs ? String(Math.round(x.focusMs / 60000)) : ""))
        .child(div().w_full().rounded(5).bg(i === 6 ? t.accent : t.border).h(Math.max(3, (64 * x.focusMs) / max)))
        .child(div().text_size(10.5).text_color(i === 6 ? t.foreground : t.dim).child(x.d.toLocaleDateString([], { weekday: "short" }).slice(0, 2)))));

    const scope = this.range === "today" ? [today] : week;
    const by = {};
    for (const x of scope) for (const [id, v] of Object.entries(x.spaces ?? {})) by[id] = { name: v.name, ms: (by[id]?.ms ?? 0) + v.ms };
    const list = Object.values(by).sort((a, b) => b.ms - a.ms);
    const total = list.reduce((n, x) => n + x.ms, 0) || 1;
    const hues = [t.accent, t.ansi4 ?? t.accent, t.ansi5 ?? t.accent, t.ansi3 ?? t.accent, t.ansi2 ?? t.accent, t.ansi6 ?? t.accent];

    const spaces = this.card(t)
      .child(h_flex().items_center()
        .child(div().flex_1().child(this.label(t, "Time per space")))
        .child(h_flex().gap(2).p(2).rounded(8).bg(t.background).children([["today", "Today"], ["week", "7 days"]].map(([id, text]) =>
          h_flex().id(`pomo-range-${id}`).h(22).px(8).rounded(6).items_center().text_size(11).cursor_pointer()
            .when(this.range === id, (el) => el.bg(t.raised).text_color(t.foreground))
            .when(this.range !== id, (el) => el.text_color(t.muted))
            .on_click((_e, cx) => { this.range = id; cx.notify(); }).child(text)))));
    if (!list.length) spaces.child(div().text_size(12.5).text_color(t.dim).child("No focus time here yet."));
    list.forEach((sp, i) => spaces.child(v_flex().gap(5)
      .child(h_flex().items_center().gap(8).text_size(12.5)
        .child(div().size(8).rounded(3).flex_none().bg(hues[i % hues.length]))
        .child(div().flex_1().min_w(0).truncate().child(sp.name))
        .child(div().text_color(t.muted).child(duration(sp.ms)))
        .child(div().w(34).text_right().text_size(11).text_color(t.dim).child(`${Math.round((100 * sp.ms) / total)}%`)))
      .child(this.bar(t, sp.ms / total, hues[i % hues.length], inner - 28, 4))));

    return v_flex().gap(14).p(16)
      .child(h_flex().gap(8)
        .child(tile("check", String(today.rounds), "rounds today", t.blocked))
        .child(tile("play", duration(today.focusMs), "focused today", t.accent))
        .child(tile("flame", String(streak), streak === 1 ? "day streak" : "days streak", t.ansi3 ?? t.accent)))
      .child(this.card(t)
        .child(h_flex().items_center()
          .child(div().flex_1().child(this.label(t, "Last 7 days · minutes")))
          .child(div().text_size(11.5).text_color(t.muted).child(`${sum((x) => x.rounds)} rounds · ${duration(sum((x) => x.focusMs))}`)))
        .child(chart))
      .child(spaces);
  }

  // Settings
  small(t, id, label, onClick) {
    return h_flex().id(id).size(26).rounded(8).items_center().justify_center().text_size(15).cursor_pointer()
      .border_1().border_color(t.input).bg(t.background).hover((s) => s.opacity(0.8)).on_click(() => onClick()).child(label);
  }

  settingsView(t) {
    const set = settings();
    const save = (patch) => setShared(KEY.settings, { ...set, ...patch });
    const muted = set.mute !== false;
    const row = (id, name, hint, key, unit, min, max) => h_flex().items_center().gap(8).h(40)
      .child(v_flex().flex_1().min_w(0).child(div().text_size(12.5).child(name)).child(div().text_size(11).text_color(t.dim).child(hint)))
      .child(this.small(t, `${id}-minus`, "−", () => save({ [key]: Math.max(min, set[key] - 1) })))
      .child(div().w(58).text_center().text_size(12.5).font_medium().child(`${set[key]} ${unit}`))
      .child(this.small(t, `${id}-plus`, "+", () => save({ [key]: Math.min(max, set[key] + 1) })));
    const same = (p) => p.focus === set.focus && p.short === set.short && p.long === set.long && p.rounds === set.rounds;
    return v_flex().gap(14).p(16)
      .child(this.card(t)
        .child(this.label(t, "Presets"))
        .child(h_flex().gap(8).children(PRESETS.map((p) =>
          v_flex().id(`pomo-preset-${p.name}`).flex_1().gap(2).p(10).rounded(10).cursor_pointer().border_1()
            .border_color(same(p) ? t.accent : t.border).bg(same(p) ? t.background : t.raised).hover((s) => s.opacity(0.88))
            .on_click(() => save({ focus: p.focus, short: p.short, long: p.long, rounds: p.rounds }))
            .child(div().text_size(12.5).font_medium().child(p.name))
            .child(div().text_size(11).text_color(t.dim).child(p.hint))))))
      .child(this.card(t).gap(0)
        .child(div().pb(6).child(this.label(t, "Lengths")))
        .child(row("pomo-focus", "Focus", "One round of work", "focus", "min", 1, 120))
        .child(row("pomo-short", "Short break", "Between rounds", "short", "min", 1, 60))
        .child(row("pomo-long", "Long break", "After a full set", "long", "min", 1, 90))
        .child(row("pomo-rounds", "Rounds per set", "Rounds before a long break", "rounds", "", 1, 12)))
      .child(this.card(t)
        .child(h_flex().id("pomo-mute").gap(12).items_center().cursor_pointer().on_click(() => save({ mute: !muted }))
          .child(v_flex().flex_1().min_w(0).gap(3)
            .child(div().text_size(12.5).font_medium().child("Quiet focus"))
            .child(div().text_size(11).text_color(t.dim).child("While a round runs, Herdr's sounds and the outside-window toasts stay off. Herdr's own in-window toasts still show.")))
          .child(div().w(34).h(20).rounded(10).flex_none().relative().bg(muted ? t.accent : t.input)
            .child(div().absolute().top(2).left(muted ? 16 : 2).size(16).rounded(8).bg(t.background)))))
      .child(h_flex().id("pomo-clear").h(30).rounded(8).items_center().justify_center().text_size(11.5).text_color(t.muted)
        .cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.blocked)).on_click(() => send("clear-stats")).child("Clear statistics"));
  }

  render() {
    const t = theme();
    const body = this.tab === "stats" ? this.stats(t) : this.tab === "settings" ? this.settingsView(t) : this.timer(t);
    return v_flex().id("adam-pomodoro").size_full().min_w(0).min_h(0).overflow_hidden().bg(t.background)
      .text_color(t.foreground).text_size(13).rounded(islands() ? 14 : 10).border_1().border_color(t.border)
      .on_size_change((size, cx) => { if (this.width !== size.width) { this.width = size.width; cx.notify(); } })
      .child(h_flex().flex_none().h(52).px(16).items_center().gap(12)
        .child(div().font_semibold().text_size(14).child("Pomodoro"))
        .child(div().flex_1())
        .child(div().w(210).child(this.segmented(t, "pomo-tab", [["timer", "Timer"], ["stats", "Stats"], ["settings", "Settings"]], this.tab, (id) => { this.tab = id; }))))
      .child(v_flex().id("pomo-body").flex_1().min_h(0).overflow_y_scrollbar().child(body));
  }
}
