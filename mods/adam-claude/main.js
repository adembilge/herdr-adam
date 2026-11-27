// ADAM: popups of the Claude Code status bar (adam-status), display only.
// props: { kind: "context" | "usage", data }; data is what Claude reports about the session.
//   context   how full the window is, and what the last request was made of.
//   usage     cost and the 5 hour / weekly limits.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, theme } from "herdr";

const tokens = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}m` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}k` : String(n ?? 0));

const until = (sec) => {
  const m = Math.max(0, Math.round((sec * 1000 - Date.now()) / 60000));
  return m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.round(m / 1440)} days`;
};

export default class AdamClaude extends View {
  context(t) {
    const d = props().data ?? {};
    const w = d.context_window ?? {};
    const u = w.current_usage ?? {};
    const size = w.context_window_size ?? 0;
    const used = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    const pct = Math.round(w.used_percentage ?? (size ? (used / size) * 100 : 0));
    const row = (label, value, dim) => h_flex().h(22).items_center().text_size(12)
      .child(div().flex_1().text_color(dim ? t.dim : t.muted).child(label))
      .child(div().text_color(t.foreground).child(value));
    const part = (label, n) => row(label, `${tokens(n)}${used ? ` · ${Math.round((n / used) * 100)}%` : ""}`);
    const fill = pct >= 80 ? t.blocked : pct >= 60 ? t.ansi3 : t.accent;
    return v_flex().p(12).gap(6)
      .child(h_flex().items_center().child(div().flex_1().font_semibold().text_size(13).child("Context"))
        .child(div().text_size(12).text_color(t.muted).child(`${tokens(used)} / ${tokens(size)} · ${pct}%`)))
      .child(h_flex().h(6).w(226).rounded(3).bg(t.border).child(div().h(6).rounded(3).bg(fill).w(Math.max(3, (226 * Math.min(100, pct)) / 100))))
      .child(div().h(4))
      .child(part("Cached (read)", u.cache_read_input_tokens ?? 0))
      .child(part("Cached (written)", u.cache_creation_input_tokens ?? 0))
      .child(part("New input", u.input_tokens ?? 0))
      .child(row("Last reply", tokens(u.output_tokens ?? 0), true))
      .child(div().h(1).my(4).bg(t.border))
      .child(row("Session input", tokens(w.total_input_tokens ?? 0), true))
      .child(row("Session output", tokens(w.total_output_tokens ?? 0), true));
  }

  usage(t) {
    const d = props().data ?? {};
    const rl = d.rate_limits ?? {};
    const block = (label, o) => {
      const p = Math.round(o?.used_percentage ?? 0);
      const fill = p >= 80 ? t.blocked : p >= 60 ? t.ansi3 : t.accent;
      return v_flex().gap(5)
        .child(h_flex().items_center().text_size(12)
          .child(div().flex_1().child(label))
          .child(div().text_color(t.muted).child(`${p}%`)))
        .child(h_flex().h(6).w(252).rounded(3).bg(t.border).child(div().h(6).rounded(3).bg(fill).w(Math.max(3, (252 * Math.min(100, p)) / 100))))
        .child(div().text_size(11).text_color(t.dim).child(o?.resets_at ? `Resets in ${until(o.resets_at)}` : "No reset time yet"));
    };
    // Cursor reports no cost or limits: the tokens of the chat so far.
    if (!d.rate_limits && !d.cost) {
      const w = d.context_window ?? {};
      const row = (label, value) => h_flex().h(24).items_center().text_size(12.5)
        .child(div().flex_1().text_color(t.muted).child(label)).child(div().child(value));
      return v_flex().p(14).gap(6)
        .child(div().font_semibold().text_size(13).child("Usage"))
        .child(row("Input tokens", tokens(w.total_input_tokens ?? 0)))
        .child(row("Output tokens", tokens(w.total_output_tokens ?? 0)))
        .child(div().pt(6).text_size(11).text_color(t.dim).child("This chat so far. Cursor gives no cost or limits here."));
    }
    return v_flex().p(14).gap(12)
      .child(h_flex().items_center()
        .child(div().flex_1().font_semibold().text_size(13).child("Usage"))
        .child(div().text_size(12).text_color(t.muted).child(d.cost?.total_cost_usd != null ? `$${d.cost.total_cost_usd.toFixed(2)} this session` : "")))
      .child(block("5 hour limit", rl.five_hour))
      .child(block("Weekly limit", rl.seven_day));
  }

  render() {
    const t = theme();
    const kind = props()?.kind;
    return v_flex().id("adam-claude").w_full().min_h(0).bg(t.popover).text_size(12.8).text_color(t.foreground)
      .child(kind === "context" ? this.context(t) : this.usage(t));
  }
}
