// ADAM: popups of the Claude Code status bar (adam-status), display only.
// props: { kind: "context" | "cache" | "usage", data }; data is what Claude reports about the session.
//   cache     the prompt cache: time left, hit ratio, what a cold one rewrites.
//   context   how full the window is, and what the last request was made of.
//   usage     cost and the 5 hour / weekly limits.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, theme, exec, appHome, setShared, closeOverlay, openOverlay } from "herdr";

const tokens = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}m` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}k` : String(n ?? 0));

// Claude Code can report a 1m window while it works out the percentage against a smaller one (400k),
// so the size shown is the one that agrees with that percentage.
const windowSize = (reported, used, percent) => {
  if (!reported || !used || percent == null) return reported;
  const off = (size) => Math.abs(Math.min(100, (used / size) * 100) - percent);
  return [400000, reported, 200000].filter((n) => n <= reported).reduce((best, n) => (off(n) < off(best) ? n : best));
};

const until = (sec) => {
  const m = Math.max(0, Math.round((sec * 1000 - Date.now()) / 60000));
  return m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.round(m / 1440)} days`;
};

// Cursor's token: taken from the clipboard when the button is clicked, checked for the shape of a
// token, and stored encrypted for this Windows account (DPAPI). It is never shown or logged.
const TOKEN_FILE = () => `${appHome()}/data/adam-cursor/cursor-token.dat`.split("\\").join("/");
const quote = (text) => `'${text.split("'").join("''")}'`;
const CONNECT = String.raw`& { param($f)
$env:PSModulePath = [Environment]::GetEnvironmentVariable('PSModulePath', 'Machine'); 
$t = Get-Clipboard -Raw
if (-not $t) { 'empty'; return }
$t = ($t.Trim() -split '%3A%3A|::')[-1]
if ($t -notmatch '^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$') { 'invalid'; return }
New-Item -ItemType Directory -Force (Split-Path $f) | Out-Null
ConvertTo-SecureString $t -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $f
'ok' }`;
const FORGET = String.raw`& { param($f) Remove-Item -LiteralPath $f -ErrorAction SilentlyContinue; 'ok' }`;

export default class AdamClaude extends View {
  note = "";

  async tokenAction(script, cx) {
    const r = await exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `${script} ${quote(TOKEN_FILE())}`], { timeout: 15000 }).catch(() => null);
    const out = (r?.stdout ?? "").trim();
    if (out === "ok") {
      setShared("adam.cursor.token-rev", Date.now()); // the status bar reads the numbers again
      closeOverlay(props().overlay);
      return;
    }
    this.note = out === "empty" ? "The clipboard is empty. Copy your Cursor token first."
      : out === "invalid" ? "That doesn't look like a Cursor token."
      : "Couldn't save the token.";
    cx.notify();
  }

  context(t) {
    const d = props()?.data ?? {};
    const w = d.context_window ?? {};
    const u = w.current_usage ?? {};
    const summed = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    const used = w.context_used_tokens ?? summed;
    const size = d.cursor ? w.context_window_size ?? 0 : windowSize(w.context_window_size ?? 0, used, w.used_percentage);
    const pct = d.cursor ? Number(w.used_percentage ?? 0) : Math.round(w.used_percentage ?? (size ? (used / size) * 100 : 0));
    const pctText = d.cursor && !Number.isInteger(pct) ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`;
    const row = (label, value, dim) => h_flex().h(22).items_center().text_size(12)
      .child(div().flex_1().text_color(dim ? t.dim : t.muted).child(label))
      .child(div().text_color(t.foreground).child(value));
    const part = (label, n) => row(label, `${tokens(n)}${summed ? ` · ${Math.round((n / summed) * 100)}%` : ""}`);
    const fill = pct >= 80 ? t.blocked : pct >= 60 ? t.ansi3 : t.accent;
    return v_flex().p(12).gap(6)
      .child(h_flex().items_center().child(div().flex_1().font_semibold().text_size(13).child("Context"))
        .child(div().text_size(12).text_color(t.muted).child(`${tokens(used)} / ${tokens(size)} · ${pctText}`)))
      .child(h_flex().h(6).w(226).rounded(3).bg(t.border).child(div().h(6).rounded(3).bg(fill).w(Math.max(3, (226 * Math.min(100, pct)) / 100))))
      .child(div().h(4))
      .child(part("Cached (read)", u.cache_read_input_tokens ?? 0))
      .child(part("Cached (written)", u.cache_creation_input_tokens ?? 0))
      .child(part("New input", u.input_tokens ?? 0))
      .child(row("Last reply", tokens(u.output_tokens ?? 0), true))
      .child(div().h(1).my(4).bg(t.border))
      .child(row("Session input", tokens(w.total_input_tokens ?? 0), true))
      .child(row("Session output", tokens(w.total_output_tokens ?? 0), true))
      // Claude Manager (mods/adam-claude-manager): every skill, command, agent, MCP server, hook and plugin, each with a switch.
      .when(!d.cursor, (el) => el.child(div().h(1).my(4).bg(t.border)).child(
        h_flex().id("adam-claude-manager").h(28).rounded(7).items_center().justify_center().text_size(12).font_medium()
          .border_1().border_color(t.input).bg(t.raised).cursor_pointer().hover((s) => s.opacity(0.88))
          .on_click(() => {
            closeOverlay(props()?.overlay);
            openOverlay({ mod: "adam-claude-manager", kind: "dialog", width: 1040, height: 585 });
          })
          .child("Manager")));
  }

  // The prompt cache: how long it stays warm, how well it has been hit, and what a cold one costs.
  // Display only; the countdown is worked out from expires_at, so nothing is sent to Claude.
  cache(t) {
    const d = props()?.data ?? {};
    const p = d.prompt_cache ?? {};
    // A 1 hour cache is counted as 40 minutes, to be on the safe side.
    const ttlMs = p.ttl === "1h" ? 2400000 : 300000;
    const early = p.ttl === "1h" ? 1200000 : 0;
    const left = p.expires_at ? p.expires_at * 1000 - early - Date.now() : 0;
    const warm = p.warm !== false && left > 0;
    const share = warm ? Math.min(1, left / ttlMs) : 0;
    const blue = t.ansi4 ?? t.accent;
    const fill = !warm ? blue : left <= 60000 ? t.blocked : share < 0.5 ? t.ansi3 : t.accent;
    const s = Math.max(0, Math.ceil(left / 1000));
    const clock = s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    const row = (label, value, dim) => h_flex().h(22).items_center().text_size(12)
      .child(div().flex_1().text_color(dim ? t.dim : t.muted).child(label))
      .child(div().text_color(t.foreground).child(value));
    const ratio = p.hit_ratio == null ? "none yet" : `${Math.round(p.hit_ratio * 100)}%`;
    const u = d.context_window?.current_usage ?? {};
    const rewrite = p.recache_tokens_if_cold ?? null;
    return v_flex().p(12).gap(6)
      .child(h_flex().items_center()
        .child(div().flex_1().font_semibold().text_size(13).child("Prompt cache"))
        .child(div().text_size(12).text_color(fill).font_medium().child(warm ? "Warm" : "Cold")))
      .child(h_flex().items_center().gap(8)
        .child(div().text_size(22).font_semibold().text_color(warm ? t.foreground : t.dim).child(warm ? clock : "--:--"))
        .child(div().text_size(11).text_color(t.dim).child(warm ? "left" : "")))
      .child(h_flex().h(6).w(238).rounded(3).bg(t.border).child(div().h(6).rounded(3).bg(fill).w(warm ? Math.max(3, 238 * share) : 0)))
      .child(div().h(2))
      .child(row("Cache length", p.ttl === "1h" ? "40 minutes" : p.ttl === "5m" ? "5 minutes" : "unknown"))
      .child(row("Hit ratio", ratio))
      .child(row("Requests · misses", `${p.requests ?? 0} · ${p.misses ?? 0}`))
      .child(row("Read last reply", tokens(u.cache_read_input_tokens ?? 0)))
      .child(row(warm ? "A cold cache would rewrite" : "Next message rewrites", rewrite == null ? "unknown" : `~${tokens(rewrite)}`, warm));
  }

  usage(t) {
    const d = props()?.data ?? {};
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
    // Cursor: the plan's pools for the billing cycle once a token is connected; otherwise the tokens
    // of the chat so far and a way to connect.
    if (d.cursor) {
      const button = (id, label, onClick) => h_flex().id(id).h(28).px(12).rounded(7).items_center().justify_center().text_size(12)
        .border_1().border_color(t.input).bg(t.raised).cursor_pointer().hover((s) => s.opacity(0.88)).on_click((_e, cx) => onClick(cx)).child(label);
      const view = v_flex().p(14).gap(10).child(div().font_semibold().text_size(13).child("Usage"));
      if (d.cursor_windows?.length) {
        for (const w of d.cursor_windows) view.child(block(w.label, { used_percentage: w.used, resets_at: w.resetsAt ? w.resetsAt / 1000 : null }));
      } else {
        const w = d.context_window ?? {};
        const row = (label, value) => h_flex().h(22).items_center().text_size(12.5)
          .child(div().flex_1().text_color(t.muted).child(label)).child(div().child(value));
        view.child(row("Input tokens", tokens(w.total_input_tokens ?? 0))).child(row("Output tokens", tokens(w.total_output_tokens ?? 0)));
        view.child(div().text_size(11).text_color(d.cursor_error ? t.blocked : t.dim).child(d.cursor_error ? d.cursor_error : d.cursor_token ? "Connected. Reading your plan usage, open this again in a moment." : "This chat so far. Connect a Cursor token to see your plan's usage."));
      }
      if (this.note) view.child(div().text_size(11).text_color(t.blocked).child(this.note));
      view.child(h_flex().gap(8).pt(4)
        .child(button("adam-cursor-connect", d.cursor_token ? "Use a new token from clipboard" : "Use token from clipboard", (cx) => this.tokenAction(CONNECT, cx)))
        .when(Boolean(d.cursor_token), (el) => el.child(button("adam-cursor-forget", "Disconnect", (cx) => this.tokenAction(FORGET, cx)))));
      if (!d.cursor_token) {
        view.child(div().text_size(10.5).text_color(t.dim)
          .child("Copy the WorkosCursorSessionToken cookie value from cursor.com (DevTools > Application > Cookies), then click. It is stored encrypted for this Windows account only."));
      }
      return view;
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
      .child(kind === "context" ? this.context(t) : kind === "cache" ? this.cache(t) : this.usage(t));
  }

  // The card's countdown moves once a second while it is open.
  init(_props, cx) {
    if (props()?.kind === "cache") cx.timer.every(1000, () => cx.notify());
  }
}
