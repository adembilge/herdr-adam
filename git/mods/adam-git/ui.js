// ADAM Git: the small pieces every tab draws with.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Input } from "gpui-base";
import { settings } from "herdr";

export const icon = (name) => `mods/adam-git/${name}.svg`;
export const mono = () => settings().font_family ?? "JetBrains Mono";
export const tint = (color, alpha = "26") => (/^#[0-9a-f]{6}$/i.test(color || "") ? color + alpha : color);

// What a state looks like: its mark and color.
export function stateMark(t, state) {
  switch (state) {
    case "pass": return { glyph: "✓", color: t.ansi2 };
    case "fail": return { glyph: "✕", color: t.blocked };
    case "pending": case "running": return { glyph: "●", color: t.ansi3, spin: true };
    case "queued": return { glyph: "○", color: t.dim };
    case "skip": return { glyph: "–", color: t.dim };
    case "merged": return { glyph: "⇄", color: t.ansi5 };
    default: return { glyph: "·", color: t.dim };
  }
}

export function pill(t, label, color) {
  return h_flex().h(18).px(6).flex_none().items_center().rounded(5).text_size(10.5)
    .bg(color ? tint(color) : tint(t.foreground, "14")).text_color(color || t.muted).child(div().truncate().child(label));
}

// A small button. `kind`: "primary" (accent), "danger" (red), or neutral. `armed` shows the second step of a confirmation.
export function button(t, id, label, onClick, { kind = "", disabled = false, armed = false, grow = false } = {}) {
  const color = armed || kind === "danger" ? t.blocked : kind === "primary" ? t.accent_foreground : t.foreground;
  const bg = armed ? tint(t.blocked, "33") : kind === "primary" ? t.accent : t.raised;
  return h_flex().id(id).h(24).px(9).flex_none().items_center().justify_center().rounded(6).text_size(11.5).font_medium()
    .when(grow, (e) => e.flex_1())
    .bg(bg).text_color(color).border_1().border_color(kind === "primary" ? t.accent : armed ? t.blocked : t.border)
    .when(disabled, (e) => e.opacity(0.4))
    .when(!disabled, (e) => e.cursor_pointer().hover((s) => s.opacity(0.85)).on_click((_e, cx) => onClick(cx)))
    .child(label);
}

export function iconButton(t, id, glyph, tip, onClick, { spin = false } = {}) {
  return div().id(id).size(24).flex_none().flex().items_center().justify_center().rounded(6).cursor_pointer()
    .text_color(t.muted).tooltip(tip).hover((s) => s.bg(t.hover).text_color(t.foreground))
    .on_click((_e, cx) => onClick(cx))
    .child(spin ? svg(icon("spinner")).size(13).spin(900) : div().text_size(14).child(glyph));
}

export function section(t, label, count, right) {
  return h_flex().flex_none().w_full().px(12).pt(12).pb(4).gap(6).items_center()
    .child(div().flex_none().text_size(10.5).font_semibold().text_color(t.muted).child(label.toUpperCase()))
    .when(count != null, (e) => e.child(div().flex_none().text_size(10.5).text_color(t.dim).child(String(count))))
    .child(div().flex_1().min_w(6).h(1).bg(t.border))
    .when(Boolean(right), (e) => e.child(right));
}

export function field(t, id, state, focused, grow = true) {
  return div().id(id).h(30).px(8).flex().items_center().rounded(7).bg(t.background).border_1().border_color(focused ? t.accent : t.input)
    .when(grow, (e) => e.flex_1().min_w(0)).on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .child(Input.new(state).w_full().text_size(12).text_color(t.foreground));
}

export function empty(t, title, hint) {
  return v_flex().flex_1().items_center().justify_center().gap(6).p(24)
    .child(div().text_size(13).text_color(t.muted).child(title))
    .when(Boolean(hint), (e) => e.child(div().text_size(11).text_color(t.dim).child(hint)));
}

export function loading(t, text = "Loading…") {
  return v_flex().flex_1().items_center().justify_center().gap(10).p(24)
    .child(svg(icon("spinner")).size(20).text_color(t.accent).spin(900))
    .child(div().text_size(12).text_color(t.dim).child(text));
}

// A list row: `main` content on the left, a click to select. `selected` shows the actions beneath.
export function row(t, id, selected, onClick, content, actions) {
  return v_flex().id(id).w_full().flex_none()
    .child(h_flex().id(`${id}-r`).w_full().min_h(34).px(12).py(5).gap(8).items_center().cursor_pointer()
      .bg(selected ? t.selected : "#00000000").hover((s) => s.bg(selected ? t.selected : t.hover))
      .on_click((_e, cx) => onClick(cx)).on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); if (!selected) onClick(cx); }).child(content))
    .when(Boolean(selected && actions), (e) => e.child(h_flex().w_full().px(12).pb(8).pt(2).gap(6).flex_wrap().bg(t.selected).children([].concat(actions))));
}

// Two stacked lines: a title and a dim subtitle.
export function twoLine(t, title, sub, { dim = false } = {}) {
  return v_flex().flex_1().min_w(0).gap(1)
    .child(div().truncate().text_size(12.5).text_color(dim ? t.muted : t.foreground).child(title))
    .child(div().truncate().text_size(10.5).text_color(t.dim).child(sub));
}

// The mark in front of a row: a state glyph, spinning while it runs.
export function mark(t, state) {
  const m = stateMark(t, state);
  return div().w(14).flex_none().flex().items_center().justify_center().text_size(12).text_color(m.color)
    .when(Boolean(m.spin), (e) => e.loop("opacity", { from: 0.35, to: 1, period: 1100 }))
    .child(m.glyph);
}

// ---- the look of the old Changes, PRs and CI panels ----

// Segmented tabs with counts, e.g. `Changes 28 | Commits 0`. `options`: [[key, label, count?], ...].
export function segmented(t, id, options, value, onPick) {
  return h_flex().flex_none().gap(2).items_center()
    .children(options.map(([key, label, count]) => {
      const on = key === value;
      return h_flex().id(`${id}-${key}`).h(28).px(10).gap(6).items_center().rounded(7).cursor_pointer().text_size(12)
        .bg(on ? t.raised : "#00000000").border_1().border_color(on ? t.border : "#00000000")
        .text_color(on ? t.foreground : t.muted).hover((s) => s.text_color(t.foreground))
        .on_click((_e, cx) => onPick(key, cx))
        .child(label)
        .when(count != null, (e) => e.child(div().h(16).px(5).flex().items_center().rounded(4).text_size(10.5).border_1().border_color(t.border).text_color(t.dim).child(String(count))));
    }));
}

// A header row with a line under it: `left` content, a gap, `right` content.
export function subHeader(t, left, right) {
  return h_flex().flex_none().w_full().h(44).px(10).gap(6).items_center().border_b(1).border_color(t.border)
    .child(left).child(div().flex_1()).when(Boolean(right), (e) => e.child(right));
}

// A square icon button for headers.
export function headIcon(t, id, name, tip, onClick, { spin = false, size = 15 } = {}) {
  return div().id(id).size(28).flex_none().flex().items_center().justify_center().rounded(7).cursor_pointer().text_color(t.muted).tooltip(tip)
    .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click((_e, cx) => onClick(cx))
    .child(svg(icon(name)).size(size).when(spin, (e) => e.spin(900)));
}

// A chip that opens a list of choices beneath it: `All PRs ⌄`.
export function dropChip(t, id, label, open, onClick) {
  return h_flex().id(id).h(28).px(10).gap(6).items_center().rounded(7).cursor_pointer().text_size(12).flex_none()
    .bg(open ? t.raised : "#00000000").border_1().border_color(t.border).text_color(t.foreground).hover((s) => s.bg(t.hover))
    .on_click((_e, cx) => onClick(cx)).child(label).child(svg(icon("chevron")).size(11).text_color(t.muted));
}

// The choices of an open chip or menu, one per row.
export function menuList(t, id, options, value, onPick) {
  return v_flex().flex_none().w_full().px(10).py(4).gap(1).bg(t.raised).border_b(1).border_color(t.border)
    .children(options.map(([key, label]) => h_flex().id(`${id}-${key}`).h(26).px(8).items_center().rounded(6).cursor_pointer().text_size(12)
      .text_color(key === value ? t.accent : t.foreground).hover((s) => s.bg(t.hover)).on_click((_e, cx) => onPick(key, cx))
      .child(label)));
}

// An empty state: a large icon tile in the middle, a bold title and a dim line.
export function tile(t, title, text) {
  return v_flex().w_full().flex_none().items_center().gap(12).px(20).py(40)
    .child(div().size(84).flex().items_center().justify_center().rounded(22).bg(t.raised).border_1().border_color(t.border)
      .child(svg(icon("play-tile")).size(38).text_color(t.muted)))
    .child(div().text_size(15).font_semibold().text_center().child(title))
    .when(Boolean(text), (e) => e.child(div().text_size(12.5).text_color(t.dim).text_center().child(text)));
}

// A row of one-choice chips: `options` is [[key, label], ...].
export function chips(t, id, options, value, onPick) {
  return h_flex().flex_none().w_full().px(12).py(6).gap(4).flex_wrap()
    .children(options.map(([key, label]) => {
      const on = key === value;
      return div().id(`${id}-${key}`).h(22).px(9).flex().items_center().rounded(11).text_size(11.5).cursor_pointer()
        .bg(on ? tint(t.accent, "33") : t.raised).text_color(on ? t.accent : t.muted).when(on, (e) => e.font_semibold())
        .hover((s) => s.opacity(0.85)).on_click((_e, cx) => onPick(key, cx)).child(label);
    }));
}

// A one-line form: a field and a button beside it.
export function formRow(t, id, input, focused, label, onClick, disabled = false) {
  return h_flex().flex_none().w_full().px(12).py(6).gap(6).items_center()
    .child(field(t, `${id}-field`, input, focused))
    .child(button(t, `${id}-go`, label, onClick, { kind: "primary", disabled }));
}

// Diff or log text, one div per line.
export function textLines(t, body) {
  const color = { add: t.ansi2, del: t.blocked, hunk: t.ansi6, meta: t.dim, ctx: t.foreground };
  const bg = { add: tint(t.ansi2, "14"), del: tint(t.blocked, "14"), hunk: tint(t.ansi6, "10") };
  return v_flex().w_full().flex_none().font_family(mono()).text_size(11)
    .when(body.cut, (e) => e.child(div().px(10).py(4).text_size(10.5).text_color(t.dim)
      .child(body.tail ? `Showing the last ${body.lines.length} of ${body.total} lines` : `Showing the first ${body.lines.length} of ${body.total} lines`)))
    .children(body.lines.map((l, i) => h_flex().id(`l${i}`).w_full().px(10).min_h(16).bg(bg[l.kind] ?? "#00000000")
      .text_color(color[l.kind]).whitespace_nowrap().child(l.text || " ")));
}
