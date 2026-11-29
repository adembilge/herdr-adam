import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, run, props, window, shared, setShared, updates, layout } from "herdr";

const islands = () => (layout()?.children ?? []).some((c) => c.id === "sidebar" && c.gap === 12); // ADAM: rounded cards when Islands is on
import { polished } from "./polish.js";

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}


// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too.
const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

// To the rail (on macOS wide enough for the traffic lights), or back to the width it had.
function toggleSidebar() {
  const width = find(layout(), "sidebar")?.size?.px;
  if (!narrow()) setShared("sidebar.width", width);
  // Mods edited before the rail went by width still read the flag.
  setShared("sidebar.collapsed", !narrow());
  run("layout.resize", { id: "sidebar", px: narrow() ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44 });
}

export default class WorkspaceChrome extends View {
  button(id, label, action) {
    const t = theme();
    return div().id(id).size(26).flex_none().flex().items_center().justify_center().rounded(6).text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(action).child(label);
  }
  render() {
    const t = theme();
    const collapsed = narrow();
    if (props()?.footer) {
      // ADAM: two buttons side by side; on the rail they stack as icons.
      const row = (id, icon, label, dim, action) => h_flex().id(id).h(30).px(9).gap(7).items_center().rounded(8)
        .when(collapsed, (el) => el.relative().w(32).px(0).justify_center().tooltip(label))
        .when(!collapsed, (el) => el.flex_1().min_w(0).justify_center().bg(t.raised).border_1().border_color(t.border).text_size(11.5))
        .text_color(dim ? t.dim : t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground)).cursor_pointer()
        .on_click(action).child(svg(`mods/adam-chrome/${icon}.svg`).size(14).flex_none())
        .when(!collapsed, el => el.child(div().truncate().child(label)));
      const ready = div().size(6).rounded_full().bg(t.accent);
      const buttons = [
        row("adam-settings", "sliders", "ADAM", false, () => run("mod.open", { name: "adam-settings" })),
        row("settings", "settings", "Herdr", false, () => run("app.settings"))
          .when(Boolean(updates().app.ready), el => el.child(collapsed ? ready.absolute().top(5).right(6) : ready)),
      ];
      return v_flex().size_full().bg(t.chrome).when(islands(), (el) => el.rounded(14).overflow_hidden()).when(!islands(), (el) => el.border_t(1).border_color(t.border)).px(8).pt(10).pb(10).text_size(polished() ? 12.5 : 13)
        .when(!collapsed, el => el.child(h_flex().gap(6).children(buttons)))
        .when(collapsed, el => el.px(0).gap(4).items_center().children(buttons));
    }
    return h_flex().size_full().bg(t.chrome).when(islands(), (el) => el.rounded(14).overflow_hidden()).pl(collapsed ? 6 : 14).pr(10).gap(4).items_center().text_size(13.5)
      .when(window()?.platform === "macos" && !window()?.fullscreen && !collapsed, el => el.pl(76))
      .when(!collapsed, el => el.child(h_flex().flex_1().gap(8).items_center().child(image("frame/welcome/herdr.png").size(20).rounded(5)).child(div().font_semibold().text_size(polished() ? 14.5 : 13.5).text_color(t.foreground).child("Herdr"))))
      .when(!collapsed, el => el.child(this.button("search", svg("mods/adam-chrome/search.svg").size(15), () => run("mod.open", { name: "picker" }))))
      // On the macOS rail the traffic lights fill the row; the agents list's » unfolds it.
      .when(!(collapsed && window()?.platform === "macos"), el => el.child(this.button("sidebar-toggle", svg("mods/adam-chrome/sidebar.svg").size(15), toggleSidebar)));
  }
}
