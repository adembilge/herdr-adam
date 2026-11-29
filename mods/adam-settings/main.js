// ADAM Settings.
//   Refined typography: finer sizes and softer secondary text (font size, weight, opacity only).
//   Turn it off to get the original look back.
//   Notifications when the window is hidden: Herdr-style toast outside the app window.
//   Islands: every panel as its own rounded card, switched on and off in the ADAM layout itself.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, closeOverlay, props, shared, setShared, run, layout } from "herdr";

// Islands: every panel as its own rounded card on the canvas (after CodeyPacker's islands in
// herdr-mods, MIT). It edits the shown layout in place, so it works inside the ADAM layout; the
// mods read the same marker (the sidebar's gap of 12) to round their own corners.
const find = (n, id) => (n.id === id ? n : (n.children || []).map((c) => find(c, id)).find(Boolean));
const CARDS = ["brand", "spaces", "sidebar-footer", "tabs", "status"];
const isIslands = () => find(layout() ?? {}, "sidebar")?.gap === 12;
function setIslands(on) {
  const doc = JSON.parse(JSON.stringify(layout()));
  const at = (id) => find(doc, id);
  if (!at("sidebar")) return;
  if (on) {
    delete doc.divider;
    doc.padding = 12;
    doc.gap = 12;
    delete at("sidebar").background;
    at("sidebar").gap = 12;
    for (const id of CARDS) if (at(id)) Object.assign(at(id), { border: { width: 1, color: "border" }, radius: 14 });
    at("work").gap = 12;
    Object.assign(at("work-body"), { padding: 0, gap: 12 });
  } else {
    doc.divider = { width: 1, color: "border" };
    delete doc.padding;
    delete doc.gap;
    at("sidebar").background = "chrome";
    delete at("sidebar").gap;
    for (const id of CARDS) if (at(id)) { delete at(id).border; delete at(id).radius; }
    delete at("work").gap;
    Object.assign(at("work-body"), { padding: 8, gap: 8 });
  }
  const pane = at("main")?.content?.pane;
  if (pane) Object.assign(pane, on ? { radius: 14, gap: 12 } : { radius: 10, gap: 8 });
  run("layout.set", { layout: doc });
}

export default class AdamSettings extends View {
  toggle(id, key, label, note, fallback = true, custom = null) {
    const t = theme();
    const on = custom ? custom.on() : (shared(key) ?? fallback) !== false;
    return h_flex().id(id).gap(12).items_center().py(8).cursor_pointer()
      .on_click((_e, cx) => { if (custom) custom.set(!on); else setShared(key, !on); cx.notify(); })
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().text_size(13).font_medium().child(label))
        .child(div().text_size(11.5).text_color(t.dim).child(note)))
      .child(div().w(34).h(20).rounded(10).flex_none().relative().bg(on ? t.accent : t.input)
        .child(div().absolute().top(2).left(on ? 16 : 2).size(16).rounded(8).bg(t.background)));
  }

  // A row that opens another ADAM mod's dialog (and closes this one).
  opener(id, label, note, mod) {
    const t = theme();
    return h_flex().id(id).gap(12).items_center().py(8).cursor_pointer()
      .on_click(() => { closeOverlay(props()?.overlay); run("mod.open", { name: mod }); })
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().text_size(13).font_medium().child(label))
        .child(div().text_size(11.5).text_color(t.dim).child(note)))
      .child(div().px(10).py(4).rounded(6).flex_none().text_size(12).border_1().border_color(t.border).text_color(t.muted).child("Open"));
  }

  render() {
    const t = theme();
    return v_flex().size_full().p(18).gap(6).bg(t.popover).text_color(t.foreground)
      .child(h_flex().items_center().pb(6)
        .child(div().flex_1().font_semibold().text_size(15).child("ADAM Settings"))
        .child(div().id("adam-settings-close").px(8).py(3).rounded(6).text_size(12).text_color(t.muted).cursor_pointer()
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_click(() => closeOverlay(props()?.overlay)).child("Close")))
      .child(this.toggle("set-polish", "adam.polish", "Refined typography", "Finer sizes and softer secondary text. Off restores the original look."))
      .child(this.toggle("set-toasts", "adam.outside-toasts", "Notifications outside the app", "Show Herdr-style toasts when the window is minimized or hidden."))
      .child(this.toggle("set-wheel", "adam.wheel-zoom", "Ctrl + wheel resizes terminal text", "Hold Ctrl and turn the mouse wheel over Herdr to make terminal text bigger or smaller. Windows only."))
      .child(this.opener("set-ports", "Ports", "See what listens on your machine and stop it. Opens in its own window.", "adam-portal"))
      .child(this.toggle("set-islands", null, "Islands layout", "Every panel as its own rounded card on the canvas. Off restores the standard layout.", false, {
        on: isIslands,
        set: setIslands,
      }));
  }
}
