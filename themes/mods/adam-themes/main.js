// ADAM Themes: a popup from the toolbar that lists every theme Herdr can use (presets and
// themes/*.json), with a color strip each. System / Dark / Light at the top sets the appearance
// (settings.json) and brings back the theme last used in that kind; the list shows that kind.
// Click a theme to switch (app.theme); it sets the light or the dark half by its own lightness.
const LAST = "adam.themes.last"; // { dark, light }: the theme picked last in each kind

async function setAppearance(value) {
  const file = `${appHome()}/settings.json`;
  const text = await readTextFile(file).catch(() => null);
  if (text == null) return;
  let json;
  try { json = JSON.parse(text); } catch { return; }
  if (value) json.appearance = value;
  else delete json.appearance;
  await writeTextFile(file, JSON.stringify(json, null, 2) + "\n", text).catch(() => {});
}

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, themes, settings, layout, shared, setShared, run, props, closeOverlay, openOverlay, appHome, readTextFile, writeTextFile } from "herdr";

const pretty = (name) => name.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default class AdamThemes extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.kind = themes().find((x) => x.name === this.current())?.light ? "light" : "dark";
  }

  // The theme on show: the one whose colors the app is drawing with.
  current() {
    const t = theme();
    return themes().find((x) => x.colors.background === t.background && x.colors.accent === t.accent && x.colors.foreground === t.foreground)?.name ?? null;
  }

  swatch(x) {
    const c = x.colors;
    const dots = [c.background, c.accent, c.ansi1, c.ansi2, c.ansi3, c.ansi4, c.ansi5];
    return h_flex().h(16).rounded(5).overflow_hidden().flex_none().children(dots.map((d) => div().w(11).h(16).bg(d ?? "#00000000")));
  }

  row(t, x, now) {
    const on = x.name === now;
    return h_flex().id(`adam-theme-${x.name}`).h(34).px(9).gap(10).rounded(8).items_center().cursor_pointer()
      .when(on, (el) => el.bg(t.selected))
      .when(!on, (el) => el.hover((s) => s.bg(t.hover)))
      .on_click((_e, cx) => {
        setShared(LAST, { ...(shared(LAST) ?? {}), [x.light ? "light" : "dark"]: x.name });
        run("app.theme", { name: x.name });
        cx.notify();
      })
      .child(this.swatch(x))
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).when(on, (el) => el.font_medium()).child(pretty(x.name)))
      .when(on, (el) => el.child(div().size(6).rounded_full().flex_none().bg(t.accent)));
  }

  // Dark / Light: the appearance, and the theme that kind had last.
  choose(id, cx) {
    if (id) {
      this.kind = id;
      const pick = shared(LAST)?.[id] ?? layout()?.theme?.[id];
      setAppearance(id).then(() => { if (pick) run("app.theme", { name: pick }); cx.notify(); });
    } else {
      setAppearance(null).then(() => cx.notify());
    }
    cx.notify();
  }

  render() {
    const t = theme();
    const now = this.current();
    const mode = settings()?.appearance ?? null; // "light" | "dark" | null: the system's
    const kind = mode ?? this.kind;
    const list = themes().filter((x) => (kind === "light") === Boolean(x.light)).sort((a, b) => a.name.localeCompare(b.name));
    return v_flex().id("adam-themes").track_focus(this.handle).w_full().min_h(0).bg(t.popover).text_size(12.8).text_color(t.foreground)
      .on_key_down((e) => { if (e.key === "escape") closeOverlay(props()?.overlay); })
      .child(v_flex().flex_none().p(10)
        .child(h_flex().p(3).gap(2).rounded(10).bg(t.raised).border_1().border_color(t.border).children([[null, "System"], ["dark", "Dark"], ["light", "Light"]].map(([id, label]) =>
          h_flex().id(`adam-kind-${id ?? "system"}`).flex_1().h(26).rounded(8).items_center().justify_center().text_size(12).cursor_pointer()
            .when(mode === id, (el) => el.bg(t.background).text_color(t.foreground).font_medium())
            .when(mode !== id, (el) => el.text_color(t.muted).hover((s) => s.text_color(t.foreground)))
            .on_click((_e, cx) => this.choose(id, cx)).child(label)))))
      .child(v_flex().id("adam-themes-list").h(Math.min(390, list.length * 36 + 14)).flex_none().overflow_y_scrollbar().px(6).pb(8).gap(2)
        .children(list.map((x) => this.row(t, x, now)))
        .when(!list.length, (el) => el.child(div().p(12).text_color(t.dim).child("No themes here."))))
      // The theme editor (mods/adam-theme-editor): make a theme or edit one, colour by colour.
      .child(h_flex().id("adam-theme-create").flex_none().h(36).mx(10).mb(8).px(10).gap(8).rounded(8).items_center().cursor_pointer()
        .border_1().border_color(t.border).text_color(t.muted).text_size(12.5)
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click(() => {
          closeOverlay(props()?.overlay);
          openOverlay({ mod: "adam-theme-editor", kind: "dialog", width: 880, height: 640 });
        })
        .child("Create or edit a theme…"));
  }
}
