// Toolbar action buttons, and the ⋮ menu that lists the hidden ones with a pin.
import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, shared, setShared, closeOverlay, props } from "herdr";
import { isActive } from "../actions/engine.js";
import { menuHeight } from "./arrangement.js";
import { DRAG_KEY } from "./drags.js";
import { TEXT, Icon, DropLine } from "./ui.js";

export const menuMethods = {
  actionButton(entry, menu = false) {
    const t = theme();
    const drag = this.actionDrag();
    const active = isActive(entry.action) || (entry.action?.type === "awake" && shared("adam.awake") === true);
    const label = entry.label ?? entry.id;
    const tooltip = entry.tooltip ?? label;
    const dropHere =
      !menu && drag?.active && drag.target?.kind === "toolbar" && drag.target.id === entry.id;
    const button = h_flex()
      .id(`action-${entry.id}`)
      .relative()
      .h(menu ? 32 : 24)
      .when(menu || !entry.icon, (el) => el.px(8).gap(5))
      .when(!menu && Boolean(entry.icon), (el) => el.w(26).justify_center())
      .flex_none()
      .items_center()
      .rounded(menu ? 6 : 7)
      .when(menu, (el) => el.w_full())
      .text_size(menu ? TEXT.menu : TEXT.button)
      .bg(active ? t.selected : menu ? t.popover : t.raised)
      .text_color(entry.action?.type === "awake" && active ? "#A56A3A" : active ? t.accent : t.muted)
      .tooltip(menu ? `${tooltip} · Drag out or pin to show in toolbar` : tooltip)
      .accessibility_label(label)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .when(drag?.active && drag.id === entry.id && !menu, (el) => el.opacity(0.35))
      .when(Boolean(entry.icon), (el) => el.child(entry.id === "pomodoro" ? Icon(entry.icon).text_color(this.pomodoroColor(t, active)) : entry.action?.type === "awake" && active ? Icon(entry.icon).text_color("#A56A3A") : Icon(entry.icon)))
      // ADAM: a tiny number at the icon's top right (changed files, minutes left).
      .when(!menu && Boolean(this.badgeFor(entry.id)), (el) =>
        el.child(div().absolute().top(0).right(1).text_size(8.5).font_medium().text_color(t.accent).child(this.badgeFor(entry.id))),
      )
      // ADAM: the toolbar shows icons only (the label stays as tooltip); the ⋮ menu keeps text.
      .when(menu || !entry.icon, (el) =>
        el.child(
          div()
            .when(menu, (e) => e.flex_1().min_w(0).truncate())
            .child(label),
        ),
      )
      .when(dropHere, (el) => el.child(DropLine(drag.target.after)))
      .when(menu, (el) => el.child(this.pinButton(entry)));
    return this.withActionEvents(button, entry, menu);
  },

  // The Pomodoro icon takes its phase's color while a round runs or is paused; plain otherwise.
  pomodoroColor(t, active) {
    const s = shared("adam.pomodoro.state");
    if (s?.status !== "running" && s?.status !== "paused") return active ? t.foreground : t.muted;
    return s.phase === "focus" ? t.blocked : s.phase === "short" ? t.working ?? t.ansi2 : t.ansi4 ?? t.accent;
  },

  badgeFor(id) {
    if (id === "changes" || id === "git") return this.changeCount > 0 ? String(this.changeCount) : "";
    return "";
  },

  withActionEvents(button, entry, menu) {
    return button
      .on_mouse_down("left", (event, cx) => this.beginActionDrag(entry, event, cx, menu))
      .on_mouse_move((event, cx) => {
        if (menu) this.moveActionDrag(event, cx);
        else this.hoverAction(entry, event, cx);
      })
      .on_mouse_up("left", (_event, cx) => {
        cx.stop_propagation();
        this.finishActionDrag(cx);
      })
      .on_click((_e, cx) => {
        cx.stop_propagation();
        // A click can arrive without the release handler above having run, and a
        // drag left open would then stick to the pointer.
        this.finishActionDrag(cx);
        if (Date.now() < this.ignoreClickUntil) return;
        if (menu) closeOverlay(props().overlay);
        this.act(entry.action, cx);
      });
  },

  pinButton(entry) {
    return this.simple(`pin-${entry.id}`, Icon("pin", 13), "Show in toolbar", () => {
      setShared(DRAG_KEY, null);
      this.pinAction(entry);
      closeOverlay(props().overlay);
    })
      .size(22)
      .on_mouse_up("left", (_e, cx) => cx.stop_propagation());
  },

  renderOverflow() {
    const t = theme();
    const entries = this.entries()
      .slice()
      .sort(
        (a, b) =>
          String(a.label ?? a.id).localeCompare(String(b.label ?? b.id), undefined, {
            sensitivity: "base",
          }) || a.id.localeCompare(b.id),
      );
    // A scroll container has no intrinsic content height in a native popup.
    // Give the popup a real size, then scroll only its flexing inner list.
    const list = v_flex().id("actions-menu-list").flex_1().min_h(0).gap(2).overflow_y_scrollbar();
    if (!entries.length)
      list.child(
        h_flex()
          .h(32)
          .flex_none()
          .px(8)
          .items_center()
          .text_size(TEXT.menu)
          .text_color(t.dim)
          .tooltip("Drag a toolbar action onto ⋮ to hide it here.")
          .child("No hidden actions"),
      );
    list.children(entries.map((entry) => this.actionButton(entry, true)));
    return v_flex()
      .id("actions-menu")
      .w(this.settings.menu.width)
      .h(menuHeight(entries.length))
      .p(5)
      .text_color(t.foreground)
      .bg(t.popover)
      .on_hover((hovered, cx) => {
        if (!hovered) this.leaveMenu(cx);
      })
      .on_mouse_down_out((_event, cx) => this.cancelDrags(cx))
      .child(list);
  },
};
