// ADAM Settings.
//   Refined typography: finer sizes and softer secondary text (font size, weight, opacity only).
//   Turn it off to get the original look back.
//   Notifications when the window is hidden: Herdr-style toast outside the app window.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, closeOverlay, props, shared, setShared } from "herdr";

export default class AdamSettings extends View {
  toggle(id, key, label, note, fallback = true) {
    const t = theme();
    const on = (shared(key) ?? fallback) !== false;
    return h_flex().id(id).gap(12).items_center().py(8).cursor_pointer()
      .on_click((_e, cx) => { setShared(key, !on); cx.notify(); })
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().text_size(13).font_medium().child(label))
        .child(div().text_size(11.5).text_color(t.dim).child(note)))
      .child(div().w(34).h(20).rounded(10).flex_none().relative().bg(on ? t.accent : t.input)
        .child(div().absolute().top(2).left(on ? 16 : 2).size(16).rounded(8).bg(t.background)));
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
      .child(this.toggle("set-toasts", "adam.outside-toasts", "Notifications outside the app", "Show Herdr-style toasts when the window is minimized or hidden."));
  }
}
