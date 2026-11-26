// ADAM Settings: intentionally empty for now. Sections will be added here later.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, closeOverlay, props } from "herdr";

export default class AdamSettings extends View {
  render() {
    const t = theme();
    return v_flex().size_full().p(18).gap(12).bg(t.popover).text_color(t.foreground)
      .child(h_flex().items_center().child(div().flex_1().font_semibold().text_size(14).child("ADAM Settings"))
        .child(div().id("adam-settings-close").px(8).py(3).rounded(6).text_color(t.muted).cursor_pointer()
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_click(() => closeOverlay(props()?.overlay)).child("Close")))
      .child(div().text_size(12.5).text_color(t.dim).child("Nothing to configure yet."));
  }
}
