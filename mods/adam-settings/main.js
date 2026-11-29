// ADAM Settings: one window for every adjustable thing of every ADAM mod.
//   Left    the tabs, in groups (Application, Panels, Bars and extras), and a search box that looks in all of them.
//   Right   the rows of the tab: a title, what it does, and the control (switch, choice, number or button).
//           A row that differs from its default says so and can be reset on its own; a tab can be reset as a whole.
// registry.js lists everything and says where each value lives. Values are saved the moment they change, in Herdr's
// own persisted shared state (shared("adam.cfg")[mod]); the mods read them from there, so nothing is written to the
// mods' files and a sync of the repository never touches what was set here.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { theme, closeOverlay, props, shared, setShared, run, layout } from "herdr";
import { GROUPS, TABS } from "./registry.js";

// ── Islands: every panel as its own rounded card on the canvas. It edits the shown layout in place, so it works
// inside the ADAM layout; the mods read the same marker (the sidebar's gap of 12) to round their own corners.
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

// ── Where a value lives ─────────────────────────────────────────────────────────────────────────────────────────
const CFG = "adam.cfg";
const POMO = "adam.pomodoro.settings";
const UNIT_MS = { ms: 1, s: 1000, m: 60000 };
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

const walk = (obj, path) => path.split(".").reduce((o, k) => (isObject(o) ? o[k] : undefined), obj);
function putPath(obj, path, value) {
  const keys = path.split(".");
  let o = obj;
  for (const k of keys.slice(0, -1)) o = isObject(o[k]) ? o[k] : (o[k] = {});
  o[keys[keys.length - 1]] = value;
}
function dropPath(obj, path) {
  const keys = path.split(".");
  const chain = [obj];
  for (const k of keys.slice(0, -1)) {
    if (!isObject(chain[chain.length - 1][k])) return;
    chain.push(chain[chain.length - 1][k]);
  }
  delete chain[chain.length - 1][keys[keys.length - 1]];
  for (let i = chain.length - 1; i > 0; i--) if (Object.keys(chain[i]).length === 0) delete chain[i - 1][keys[i - 1]];
}

const same = (a, b) => (typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-9 : a === b);
const places = (step) => (String(step).includes(".") ? String(step).split(".")[1].length : 0);
const shownNumber = (n) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

export default class AdamSettings extends View {
  init(_props, cx) {
    this.cx = cx;
    this.tab = TABS.some((t) => t.id === props()?.tab) ? props().tab : TABS[0].id;
    this.armed = null; // the tab waiting for a second press of "Reset tab"
    this.note = null;
    this.editing = null; // the number row whose value is being typed
    this.handle = cx.focus_handle();
    this.find = InputState.new({ value: "" });
    this.find.on("change", (_e, cx) => cx.notify());
    this.typed = InputState.new({ value: "" });
  }

  // ── reading ──
  // The value as stored, or undefined when it was never set (so the default applies).
  stored(item) {
    const s = item.store;
    if (s.shared) return shared(s.shared) ?? undefined;
    if (s.cfg) {
      const v = walk(shared(CFG)?.[s.cfg], s.key);
      if (s.duration && v !== undefined) {
        if (typeof v === "number") return v / UNIT_MS[s.duration];
        const m = /^\s*(\d+(?:\.\d+)?)\s*(ms|s|m)\s*$/.exec(String(v));
        return m ? (Number(m[1]) * UNIT_MS[m[2]]) / UNIT_MS[s.duration] : undefined;
      }
      return v;
    }
    if (s.pomo) return shared(POMO)?.[s.pomo];
    return undefined;
  }

  value(item) {
    if (!item.store) return undefined; // a button has no value
    if (item.store.islands) return isIslands();
    const v = this.stored(item);
    if (v === undefined || typeof v !== typeof item.def) return item.def;
    return v;
  }

  changed(item) {
    if (item.type === "action") return false;
    return !same(this.value(item), item.def);
  }

  // ── writing ──
  // undefined resets to the default (the stored value is removed).
  set(item, value, cx) {
    const s = item.store;
    if (s.islands) setIslands(Boolean(value));
    else if (s.shared) setShared(s.shared, value === undefined ? null : value);
    else if (s.cfg) {
      const all = JSON.parse(JSON.stringify(shared(CFG) ?? {}));
      all[s.cfg] = isObject(all[s.cfg]) ? all[s.cfg] : {};
      const stored = value === undefined ? undefined : s.duration ? `${shownNumber(value)}${s.duration}` : value;
      if (stored === undefined) dropPath(all[s.cfg], s.key); else putPath(all[s.cfg], s.key, stored);
      if (!Object.keys(all[s.cfg]).length) delete all[s.cfg];
      setShared(CFG, all);
    } else if (s.pomo) {
      const mine = { ...(shared(POMO) ?? {}) };
      if (value === undefined) delete mine[s.pomo]; else mine[s.pomo] = value;
      setShared(POMO, mine);
    }
    cx.notify();
  }

  resetTab(tab, cx) {
    for (const item of tab.items) if (item.type !== "action" && this.changed(item)) this.set(item, item.store.islands ? item.def : undefined, cx);
    this.armed = null;
    cx.notify();
  }

  step(item, dir, cx) {
    const v = this.value(item);
    const p = Math.max(places(item.step), places(v));
    const next = Math.min(item.max, Math.max(item.min, Number((v + dir * item.step).toFixed(p))));
    this.set(item, same(next, item.def) ? undefined : next, cx);
  }

  beginTyping(item, cx) {
    this.editing = item.id;
    this.typed =InputState.new({ value: shownNumber(this.value(item)) });
    const finish = () => {
      if (this.editing !== item.id) return;
      const n = Number(String(this.typed.value()).replace(",", "."));
      this.editing = null;
      if (Number.isFinite(n)) {
        const next = Math.min(item.max, Math.max(item.min, n));
        this.set(item, same(next, item.def) ? undefined : next, cx);
      }
      cx.notify();
    };
    this.typed.on("submit", finish);
    this.typed.on("blur", finish);
    this.typed.focus();
    cx.notify();
  }

  // ── drawing ──
  switchControl(t, on) {
    return div().w(34).h(20).rounded(10).flex_none().relative().bg(on ? t.accent : t.input)
      .child(div().absolute().top(2).left(on ? 16 : 2).size(16).rounded(8).bg(t.background));
  }

  button(t, id, label, onClick, quiet = false) {
    return div().id(id).h(26).px(10).flex().items_center().rounded(6).flex_none().text_size(12).cursor_pointer()
      .border_1().border_color(t.border).text_color(quiet ? t.muted : t.foreground)
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(onClick).child(label);
  }

  control(t, item, cx) {
    const v = this.value(item);
    if (item.type === "toggle")
      return this.switchControl(t, v !== false);
    if (item.type === "action")
      return this.button(t, `go-${item.id}`, item.button ?? "Open", () => { closeOverlay(props()?.overlay); run("mod.open", { name: item.open }); });
    if (item.type === "choice")
      return h_flex().flex_none().gap(2).p(2).rounded(8).bg(t.raised).border_1().border_color(t.border)
        .children(item.options.map((o) =>
          div().id(`${item.id}-${o.key}`).h(24).px(10).flex().items_center().rounded(6).text_size(12).cursor_pointer()
            .when(v === o.key, (el) => el.bg(t.selected).text_color(t.foreground).font_medium())
            .when(v !== o.key, (el) => el.text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground)))
            .on_click(() => this.set(item, o.key === item.def ? undefined : o.key, cx))
            .child(o.label)));
    // number
    const stepper = (id, text, dir, off) =>
      div().id(`${item.id}-${id}`).size(26).flex().items_center().justify_center().rounded(6).flex_none().text_size(14)
        .when(off, (el) => el.text_color(t.dim))
        .when(!off, (el) => el.text_color(t.muted).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => this.step(item, dir, cx)))
        .child(text);
    const typing = this.editing === item.id;
    return h_flex().flex_none().items_center().gap(2).p(2).rounded(8).bg(t.raised).border_1().border_color(t.border)
      .child(stepper("minus", "−", -1, v <= item.min))
      .child(typing
        ? Input.new(this.typed).w(70).h(24).px(6).rounded(5).border_1().border_color(t.accent).bg(t.background).text_size(12).text_color(t.foreground)
        : h_flex().id(`${item.id}-value`).min_w(78).h(24).px(6).gap(4).items_center().justify_center().rounded(5).cursor_pointer()
          .hover((s) => s.bg(t.hover)).tooltip("Click to type a value").on_click(() => this.beginTyping(item, cx))
          .child(div().text_size(12.5).font_medium().text_color(t.foreground).child(shownNumber(v)))
          .when(Boolean(item.unit), (el) => el.child(div().text_size(11).text_color(t.dim).child(item.unit))))
      .child(stepper("plus", "+", 1, v >= item.max));
  }

  row(t, item, tab, cx) {
    const modified = this.changed(item);
    const clickable = item.type === "toggle";
    return h_flex().id(`row-${item.id}`).gap(16).items_center().px(12).py(10).rounded(9)
      .when(Boolean(item.sub), (el) => el.ml(18))
      .when(clickable, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover))
        .on_click(() => this.set(item, !this.value(item) === item.def ? undefined : !this.value(item), cx)))
      .child(v_flex().flex_1().min_w(0).gap(3)
        .child(h_flex().gap(8).items_center()
          .child(div().text_size(13).font_medium().text_color(t.foreground).child(item.label))
          .when(Boolean(item.needs), (el) => el.child(div().px(6).h(16).flex().items_center().rounded(4).text_size(10).text_color(t.dim).border_1().border_color(t.border).child(`needs ${item.needs}`)))
          .when(Boolean(item.later), (el) => el.child(div().px(6).h(16).flex().items_center().rounded(4).text_size(10).text_color(t.dim).border_1().border_color(t.border).child("applies on reopen")))
          .when(modified, (el) => el.child(div().id(`reset-${item.id}`).px(6).h(16).flex().items_center().rounded(4).text_size(10).text_color(t.accent).cursor_pointer()
            .hover((s) => s.bg(t.hover)).tooltip(`Back to the default (${item.type === "choice" ? item.options.find((o) => o.key === item.def)?.label : item.type === "toggle" ? (item.def ? "on" : "off") : `${shownNumber(item.def)} ${item.unit ?? ""}`})`)
            .on_click((_e, cx2) => { cx2.stop_propagation(); this.set(item, item.store.islands ? item.def : undefined, cx); })
            .child("Reset"))))
        .child(div().text_size(11.5).text_color(t.dim).child(item.desc)))
      .child(div().flex_none().child(this.control(t, item, cx)));
  }

  nav(t, cx) {
    const query = this.find.value().trim();
    const list = v_flex().w(200).flex_none().h_full().gap(1).px(8).py(10).border_r(1).border_color(t.border).bg(t.chrome ?? t.popover);
    list.child(div().px(8).pb(8).text_size(15).font_semibold().text_color(t.foreground).child("ADAM"));
    list.child(Input.new(this.find).h(30).px(9).rounded(8).border_1().border_color(t.input).bg(t.background).text_size(12).text_color(t.foreground));
    list.child(div().h(6).flex_none());
    const body = v_flex().id("adam-set-nav").flex_1().min_h(0).gap(1).overflow_y_scrollbar();
    for (const g of GROUPS) {
      body.child(div().px(8).pt(10).pb(4).text_size(10.5).font_semibold().text_color(t.dim).child(g.label.toUpperCase()));
      for (const tab of TABS.filter((x) => x.group === g.id)) {
        const on = !query && tab.id === this.tab;
        const dirty = tab.items.filter((i) => this.changed(i)).length;
        body.child(h_flex().id(`tab-${tab.id}`).h(28).px(10).gap(6).items_center().rounded(7).cursor_pointer().text_size(12.5)
          .when(on, (el) => el.bg(t.selected).text_color(t.foreground).font_medium())
          .when(!on, (el) => el.text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground)))
          .on_click(() => { this.tab = tab.id; if (this.find.value()) this.find.set_value(""); this.armed = null; cx.notify(); })
          .child(div().flex_1().truncate().child(tab.label))
          .when(dirty > 0, (el) => el.child(div().size(6).rounded_full().flex_none().bg(t.accent))));
      }
    }
    return list.child(body);
  }

  matches(query) {
    const q = query.toLowerCase();
    return TABS.map((tab) => ({ tab, items: tab.items.filter((i) => `${i.label} ${i.desc} ${tab.label}`.toLowerCase().includes(q)) })).filter((x) => x.items.length);
  }

  content(t, cx) {
    const query = this.find.value().trim();
    const box = v_flex().id("adam-set-content").flex_1().min_w(0).h_full().overflow_y_scrollbar().px(22).py(18).gap(2);
    if (query) {
      const hits = this.matches(query);
      box.child(div().pb(8).text_size(15).font_semibold().child(`Search: ${query}`));
      if (!hits.length) return box.child(div().text_size(12.5).text_color(t.dim).child("Nothing matches."));
      for (const { tab, items } of hits) {
        box.child(div().pt(10).pb(2).px(12).text_size(11).font_semibold().text_color(t.dim).child(tab.label.toUpperCase()));
        for (const item of items) box.child(this.row(t, item, tab, cx));
      }
      return box;
    }
    const tab = TABS.find((x) => x.id === this.tab) ?? TABS[0];
    const dirty = tab.items.filter((i) => this.changed(i)).length;
    const armed = this.armed === tab.id;
    box.child(h_flex().items_center().gap(10).pb(2)
      .child(div().flex_1().text_size(16).font_semibold().child(tab.label))
      .when(dirty > 0, (el) => el.child(this.button(t, "reset-tab", armed ? "Click again to reset" : `Reset tab (${dirty})`, () => {
        if (this.armed === tab.id) { this.resetTab(tab, cx); return; }
        this.armed = tab.id;
        cx.timer.after(3000, (cx2) => { if (this.armed === tab.id) { this.armed = null; cx2.notify(); } });
        cx.notify();
      }, !armed))));
    box.child(div().px(0).pb(10).text_size(12).text_color(t.dim).child(tab.about));
    for (const item of tab.items) box.child(this.row(t, item, tab, cx));
    return box;
  }

  render() {
    // The handlers use the context saved in init, the same one the timers and async work use.
    const cx = this.cx;
    const t = theme();
    return v_flex().id("adam-settings").track_focus(this.handle).size_full().bg(t.popover).text_color(t.foreground).text_size(12.5)
      .on_key_down((e, cx2) => { if (e.key === "escape" && !this.editing) { closeOverlay(props()?.overlay); cx2.stop_propagation(); } })
      .child(h_flex().flex_1().min_h(0)
        .child(this.nav(t, cx))
        .child(this.content(t, cx)))
      .child(h_flex().h(34).px(16).gap(10).items_center().border_t(1).border_color(t.border)
        .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(this.note ? t.blocked : t.dim)
          .child(this.note ?? "Changes are saved as you make them. Ones marked “applies on reopen” are picked up the next time that panel opens."))
        .child(this.button(t, "adam-settings-close", "Close", () => closeOverlay(props()?.overlay), true)));
  }
}
