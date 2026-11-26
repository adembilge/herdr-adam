import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, theme, run, window, keys } from "herdr";
import { polished } from "./polish.js";
import { startOutsideToasts } from "./notify.js";

// The palette chord as actually bound ("Ctrl+Shift+P"), or null when unbound.
function chord() {
  const mac = window()?.platform === "macos";
  const mod = { cmd: mac ? "⌘" : "Ctrl+", ctrl: mac ? "⌃" : "Ctrl+", shift: mac ? "⇧" : "Shift+", alt: mac ? "⌥" : "Alt+", option: mac ? "⌥" : "Alt+" };
  const b = keys().find((k) => k.section === "global" && k.action === "app.palette");
  const parts = b && b.keys.endsWith("--") ? [...b.keys.slice(0, -2).split("-"), "-"] : b?.keys.split("-");
  return parts ? parts.map((p) => mod[p.toLowerCase()] ?? p.toUpperCase()).join("") : null;
}

export default class AdamStatus extends View {
  init(_props, cx) {
    startOutsideToasts(cx);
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
    return h_flex().size_full().px(14).items_center().bg(t.chrome).border_t(1).border_color(t.border).text_size(polished() ? 11.5 : 11.8).text_color(t.muted)
      .child(h_flex().id("adam-working").gap(6).items_center().tooltip(words).child(ring).child(div().font_medium().child(String(working))))
      .child(div().flex_1())
      .child(div().id("adam-palette").size(22).flex().items_center().justify_center().rounded(5).text_color(t.dim).cursor_pointer()
        .tooltip(key ? `Command palette · ${key}` : "Command palette")
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click(() => run("app.palette"))
        .child(svg("mods/adam-status/command.svg").size(14)));
  }
}
