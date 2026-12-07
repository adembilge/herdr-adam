import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, theme, run, window, keys, focused, appHome, home, exec, readTextFile, openOverlay, shared, setShared, layout } from "herdr";

const islands = () => (layout()?.children ?? []).some((c) => c.id === "sidebar" && c.gap === 12); // ADAM: rounded cards when Islands is on

import { polished } from "./polish.js";
import { startOutsideToasts } from "./notify.js";
import { startPomodoro } from "./pomodoro.js";

// The Spotify mini player: shows what adam-spotify publishes, and its buttons send it commands.
const findNode = (n, id) => (n?.id === id ? n : (n?.children ?? []).map((c) => findNode(c, id)).find(Boolean) ?? null);
const spotifyCmd = (name) => {
  // The Spotify copy starts only once its panel has shown; if it isn't running (it stamps "alive" every 5 s),
  // the panel is shown for a moment and put back by the copy itself (see adam-spotify's init).
  const alive = Date.now() - (shared("adam.spotify.alive") ?? 0) < 15000;
  if (!alive) {
    const panel = findNode(layout(), "panel");
    const stack = findNode(layout(), "panel-body");
    if (panel && stack?.children?.some((c) => c.id === "spotify")) {
      setShared("adam.spotify.wake", { at: Date.now(), hidden: Boolean(panel.hidden), active: stack.active ?? null });
      run("layout.select", { stack: "panel-body", child: "spotify" });
      run("layout.show", { id: "panel" });
    }
  }
  setShared("adam.spotify.cmd", { id: `${Date.now()}-${Math.random()}`, name });
};
function toggleSpotifyPanel() {
  const root = layout();
  const panel = findNode(root, "panel");
  const stack = findNode(root, "panel-body");
  if (!panel || !stack?.children?.some((c) => c.id === "spotify")) return;
  if (!panel.hidden && stack.active === "spotify") return run("layout.hide", { id: "panel" });
  run("layout.select", { stack: "panel-body", child: "spotify" });
  run("layout.show", { id: "panel" });
}

// The palette chord as actually bound ("Ctrl+Shift+P"), or null when unbound.
function chord() {
  const mac = window()?.platform === "macos";
  const mod = { cmd: mac ? "⌘" : "Ctrl+", ctrl: mac ? "⌃" : "Ctrl+", shift: mac ? "⇧" : "Shift+", alt: mac ? "⌥" : "Alt+", option: mac ? "⌥" : "Alt+" };
  const b = keys().find((k) => k.section === "global" && k.action === "app.palette");
  const parts = b && b.keys.endsWith("--") ? [...b.keys.slice(0, -2).split("-"), "-"] : b?.keys.split("-");
  return parts ? parts.map((p) => mod[p.toLowerCase()] ?? p.toUpperCase()).join("") : null;
}

// ADAM: Claude Code's model, effort and context for the focused terminal. claude-statusline.js
// (Claude's statusLine command) writes data/adam-claude/<terminal>.json; this reads it.
const CLAUDE_DIR = () => `${appHome()}/data/adam-claude`;
const CURSOR_DIR = () => `${appHome()}/data/adam-cursor`;
// "grok-4.7" -> "Grok 4.7": words apart, each starting with a capital; "high" -> "High".
const cap = (text) => String(text ?? "").replace(/[-_]+/g, " ").trim().replace(/(^|\s)(\p{L})/gu, (_m, space, c) => space + c.toUpperCase());
const isCursor = (a) => a.app === "cursor-agent" || a.program?.key === "cursor";
const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}m` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n ?? 0));

// Cursor's plan usage for the billing cycle (Overall, Cursor models, other models) from the same
// API its CLI uses. The person connects once by copying their Cursor token and clicking "Use token
// from clipboard" in the Usage card (adam-claude); it is stored encrypted for this Windows account
// only (DPAPI) in data/adam-cursor/cursor-token.dat. Here it is decrypted into memory for the
// request, sent to api2.cursor.sh and nowhere else, and never logged or kept.
const cursorUsage = { at: 0, busy: false, rev: null, windows: null, error: null, connected: false };
// ADAM Settings (Status bar tab) writes shared("adam.cfg")["adam-status"].
const cfg = (key, fallback) => {
  const v = shared("adam.cfg")?.["adam-status"]?.[key];
  return typeof v === typeof fallback ? v : fallback;
};
const show = (part) => cfg(`show_${part}`, true) !== false;
const usageEveryMs = () => Math.max(1, cfg("cursor_usage_minutes", 5)) * 60 * 1000;
const READ_TOKEN = String.raw`& { param($f) $env:PSModulePath = [Environment]::GetEnvironmentVariable('PSModulePath', 'Machine'); if (Test-Path -LiteralPath $f) { $s = ConvertTo-SecureString ((Get-Content -LiteralPath $f -Raw).Trim()); [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)) } }`;

async function refreshCursorUsage() {
  const rev = shared("adam.cursor.token-rev") ?? null;
  if (rev !== cursorUsage.rev) { cursorUsage.rev = rev; cursorUsage.at = 0; } // connected or disconnected just now
  if (!cfg("cursor_usage", true) || cursorUsage.busy || Date.now() - cursorUsage.at < usageEveryMs()) return;
  cursorUsage.busy = true;
  cursorUsage.at = Date.now();
  try {
    const file = `${appHome()}/data/adam-cursor/cursor-token.dat`.split("\\").join("/");
    const read = await exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `${READ_TOKEN} '${file.split("'").join("''")}'`], { timeout: 15000 });
    let token = (read.stdout ?? "").trim();
    cursorUsage.connected = Boolean(token);
    if (!token) { cursorUsage.windows = null; cursorUsage.error = null; return; }
    const r = await fetch("https://api2.cursor.sh/aiserver.v1.DashboardService/GetCurrentPeriodUsage", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "connect-protocol-version": "1", "x-cursor-client-type": "cli" },
      body: "{}",
    });
    token = null;
    if (!r.ok) throw new Error(r.status === 401 ? "The saved token has expired. Connect a new one." : `Cursor answered ${r.status}.`);
    const body = await r.json();
    const plan = body?.planUsage ?? {};
    const reset = Number(body?.billingCycleEnd) || null;
    cursorUsage.windows = [["totalPercentUsed", "Overall"], ["autoPercentUsed", "Cursor models"], ["apiPercentUsed", "Other models"]]
      .filter(([key]) => Number.isFinite(Number(plan[key])))
      .map(([key, label]) => ({ label, used: Math.max(0, Math.min(100, Number(plan[key]))), resetsAt: reset }));
    cursorUsage.error = cursorUsage.windows.length ? null : "Cursor sent no plan usage.";
  } catch (error) {
    cursorUsage.error = String(error?.message ?? error);
  } finally {
    cursorUsage.busy = false;
  }
}

// ADAM: Cursor's numbers in Claude's shape, so the same bar draws them. The reply's model and
// tokens come from adam-usage.js (a Cursor hook); the model's name, effort and context size from
// Cursor's own cli-config.json (what is selected now). The fill itself is read from the chat store.
let fillJob = null;
let fillLast = null;
async function cursorFill(id) {
  if (!id) return null;
  if (fillJob) return fillJob;
  const script = `${appHome()}/mods/adam-status/cursor-context.js`.split("\\").join("/");
  fillJob = exec("node", [script, id], { timeout: 2000 })
    .then((r) => {
      const n = JSON.parse((r.stdout ?? "").trim() || "null");
      const ok = n && Number.isFinite(n.used) && n.max > 0 ? n : null;
      if (ok) fillLast = { id, n: ok };
      return ok || (fillLast?.id === id ? fillLast.n : null);
    })
    .catch(() => (fillLast?.id === id ? fillLast.n : null))
    .finally(() => { fillJob = null; });
  return fillJob;
}

async function readCursor(terminal) {
  const text = await readTextFile(`${CURSOR_DIR()}/${terminal}.json`).catch(() => null);
  if (!text) return null;
  const hook = JSON.parse(text);
  let model = null;
  let params = [];
  try {
    const cfg = JSON.parse((await readTextFile(`${String(home()).split("\\").join("/")}/.cursor/cli-config.json`)) ?? "{}");
    const pick = (v) => (typeof v === "string" ? JSON.parse(v) : v);
    const shown = pick(cfg.model);
    const chosen = pick(cfg.selectedModel);
    // The reply's id can carry the effort ("grok-4.7-high"); the setting's doesn't.
    const same = (id) => id && (hook.model === id || hook.model?.startsWith(id + "-"));
    if (same(shown?.modelId)) model = shown;
    if (same(chosen?.modelId)) params = chosen.parameters ?? [];
  } catch { /* the id below is enough */ }
  const param = (id) => params.find((p) => p.id === id)?.value;
  const EFFORTS = /-(minimal|low|medium|high|xhigh|max)$/i;
  const name = (model?.displayName ?? String(hook.model ?? "Cursor").replace(EFFORTS, "")).replace(/\s+\d+[KM]\b.*$/i, "");
  const effort = hook.model?.match(EFFORTS)?.[1] ?? param("reasoning_effort") ?? param("reasoning") ?? (param("thinking") === "true" ? "thinking" : null);
  const sized = String(param("context") ?? model?.displayName ?? "").match(/(\d+)\s*([km])/i);
  const fallback = sized ? Number(sized[1]) * (sized[2].toLowerCase() === "m" ? 1e6 : 1e3) : 200000;
  // The terminal draws tokenDetails from the chat store. The hook's input plus cache is the
  // last call's bill, a different and larger number, so the bar would not match the terminal.
  const live = await cursorFill(hook.conversation_id);
  const size = live?.max ?? fallback;
  const used = live?.used ?? hook.input_tokens;
  refreshCursorUsage(); // not awaited: the bar shows what it has and updates when the numbers arrive
  return {
    cursor_windows: cursorUsage.windows,
    cursor_error: cursorUsage.error,
    cursor_token: cursorUsage.connected,
    model: { id: hook.model, display_name: name },
    effort: effort ? { level: effort } : null,
    context_window: {
      context_window_size: size,
      context_used_tokens: used,
      used_percentage: size ? Math.max(0, Math.min(100, Math.round((used / size) * 1000) / 10)) : 0,
      total_input_tokens: hook.total_input,
      total_output_tokens: hook.total_output,
      current_usage: { input_tokens: hook.input_tokens, output_tokens: hook.output_tokens, cache_creation_input_tokens: hook.cache_write_tokens, cache_read_input_tokens: hook.cache_read_tokens },
    },
    cursor: true,
    _at: hook._at,
  };
}

// ADAM: the prompt cache chip. Claude Code reports `prompt_cache` (warm, ttl, expires_at in epoch
// seconds) in the same JSON as the context; the countdown is worked out here from expires_at, so
// nothing is sent to Claude and no tokens are spent. It shows for Claude Code only.
const cacheOf = (d) => {
  const p = d?.prompt_cache;
  if (!p || d.cursor || !p.caching_observed) return null;
  // A 1 hour cache is counted as 40 minutes, to be on the safe side.
  const ttlMs = p.ttl === "1h" ? 2400000 : 300000;
  const early = p.ttl === "1h" ? 1200000 : 0;
  const left = p.expires_at ? p.expires_at * 1000 - early - Date.now() : 0;
  return { p, ttlMs, left, warm: p.warm !== false && left > 0 };
};
// Changes once a minute while there is more than 10 minutes left, then once a second, so the bar
// is redrawn only when its text would change.
const cacheTick = (d) => {
  const c = cacheOf(d);
  if (!c) return null;
  return c.warm ? (c.left > 600000 ? Math.floor(c.left / 60000) : Math.ceil(c.left / 1000)) : "cold";
};
const clockText = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s > 600 ?`${Math.ceil(s / 60)}m` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export default class AdamStatus extends View {
  init(_props, cx) {
    startOutsideToasts(cx);
    startPomodoro(cx);
    this.claude = null;
    cx.timer.every(1000, () => this.readClaude(cx));
  }

  async readClaude(cx) {
    const f = focused();
    const agent = f?.terminal && agents().find((a) => a.address === f.terminal && a.app === "claude-code");
    let next = null;
    const cursor = !agent && f?.terminal && agents().find((a) => a.address === f.terminal && isCursor(a));
    if (cursor) {
      try {
        const data = await readCursor(f.terminal);
        if (data) next = { terminal: f.terminal, blocked: cursor.status === "blocked", data };
      } catch { /* no Cursor numbers yet */ }
    }
    if (agent) {
      const text = await readTextFile(`${CLAUDE_DIR()}/${f.terminal}.json`).catch(() => null);
      try { next = text ? { terminal: f.terminal, blocked: agent.status === "blocked", data: JSON.parse(text) } : null; } catch {}
    }
    const key = next && JSON.stringify([next.terminal, next.blocked, next.data._at, next.data.model?.display_name, next.data.effort?.level, JSON.stringify(next.data.cursor_windows), next.data.cursor_token, next.data.context_window?.context_used_tokens, next.data.context_window?.context_window_size, cacheTick(next.data)]);
    if (key !== this.claudeKey) { this.claudeKey = key; this.claude = next; cx.notify(); }
  }

  claudeBar(t) {
    const c = this.claude;
    if (!c) return null;
    const d = c.data;
    const w = d.context_window ?? {};
    const pct = d.cursor ? Number(w.used_percentage ?? 0) : Math.round(w.used_percentage ?? 0);
    const pctText = d.cursor && !Number.isInteger(pct) ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`;
    const SIZE = { context: [250, 290], cache: [262, 244], usage: [282, 215] };
    const open = (kind) => openOverlay({
      mod: "adam-claude", kind: "popup", width: SIZE[kind][0], height: kind === "usage" && d.cursor ? (d.cursor_windows?.length ? 130 + 66 * d.cursor_windows.length : 300) : SIZE[kind][1],
      props: { kind, terminal: c.terminal, blocked: c.blocked, data: d },
    });
    // The usage chip's bar: Claude's 5 hour window, or Cursor's Overall pool.
    const overall = d.cursor_windows?.find((x) => x.label === "Overall") ?? d.cursor_windows?.[0];
    const five = d.cursor_windows ? Math.round(overall?.used ?? 0) : Math.round(d.rate_limits?.five_hour?.used_percentage ?? 0);
    const fiveFill = five >= 80 ? t.blocked : five >= 60 ? t.ansi3 : t.accent;
    // Model and effort only show; context and usage open a card.
    const label = (id, icon, text) => h_flex().id(id).h(22).px(7).gap(6).items_center().text_color(t.muted)
      .child(svg(`mods/adam-status/${icon}.svg`).size(13).flex_none()).child(text);
    const fill = pct >= 80 ? t.blocked : pct >= 60 ? t.ansi3 : t.accent;
    const cache = cacheOf(d);
    // ADAM: the items are separated by thin dividers.
    const rule = () => div().w(1).h(12).mx(4).bg(t.border).flex_none();
    return h_flex().gap(2).items_center()
      .child(label("adam-claude-model", "model", cap(d.model?.display_name ?? "Model")))
      .when(Boolean(d.effort?.level || !d.cursor), (el) => el.child(rule()).child(label("adam-claude-effort", "effort", cap(d.effort?.level ?? "effort"))))
      .child(rule())
      .child(h_flex().id("adam-claude-context").h(22).px(7).gap(6).rounded(5).items_center().text_color(t.muted).cursor_pointer()
        .tooltip("Context").hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => open("context"))
        .child(svg("mods/adam-status/context.svg").size(13).flex_none())
        .child(h_flex().w(48).h(4).rounded(2).bg(t.border).child(div().h(4).rounded(2).bg(fill).w(Math.max(2, (48 * Math.min(100, pct)) / 100))))
        .child(pctText))
      .when(Boolean(cache) && show("cache"), (el) => el.child(rule()).child(this.cacheChip(t, cache, open)))
      .child(rule())
      .child(h_flex().id("adam-claude-usage").h(22).px(7).gap(6).rounded(5).items_center().text_color(t.muted).cursor_pointer()
        .tooltip("Usage").hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => open("usage"))
        .child(svg("mods/adam-status/usage.svg").size(13).flex_none())
        .when(Boolean(d.rate_limits || d.cursor_windows?.length), (el) => el.child(h_flex().w(28).h(4).rounded(2).bg(t.border).child(div().h(4).rounded(2).bg(fiveFill).w(Math.max(2, (28 * Math.min(100, five)) / 100)))))
        .when(!d.rate_limits && !d.cursor_windows?.length, (el) => el.child(short((w.total_input_tokens ?? 0) + (w.total_output_tokens ?? 0)))));
  }

  // Prompt cache: a clock, a bar of what is left of the cache's life and the time. Green while there
  // is plenty, amber under half, red in the last minute, blue once it has gone cold. A click opens the card.
  cacheChip(t, c, open) {
    const share = c.warm ? Math.min(1, c.left / c.ttlMs) : 0;
    const color = !c.warm ? (t.ansi4 ?? t.accent) : c.left <= 60000 ? t.blocked : share < 0.5 ? t.ansi3 : t.accent;
    const text = c.warm ? clockText(c.left) : "Cold";
    return h_flex().id("adam-claude-cache").h(22).px(7).gap(6).rounded(5).items_center().text_color(t.muted).cursor_pointer()
      .tooltip(c.warm ? `Prompt cache warm · ${clockText(c.left)} left` : "Prompt cache cold: the next message re-reads the whole chat at full price")
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => open("cache"))
      .child(svg("mods/adam-status/cache.svg").size(13).flex_none().text_color(color))
      .child(h_flex().w(28).h(4).rounded(2).bg(t.border).child(div().h(4).rounded(2).bg(color).w(c.warm ? Math.max(2, 28 * share) : 28).opacity(c.warm ? 1 : 0.35)))
      .child(div().text_color(c.warm ? t.muted : color).child(text));
  }

  // Spotify mini player: the logo is its own button and folds the title and controls away.
  // The title stays a separate button and opens the Spotify panel. Waves breathe while music plays.
  spotifyDock(t) {
    const s = shared("adam.spotify");
    const playing = Boolean(s?.playing);
    const collapsed = shared("adam.spotify.collapsed") === true;
    const btn = (id, name, tip, onClick) => div().id(id).size(22).flex().items_center().justify_center().rounded(5).flex_none().text_color(t.muted)
      .cursor_pointer().tooltip(tip).hover((x) => x.bg(t.hover).text_color(t.foreground))
      .on_click(() => onClick()).child(svg(`mods/adam-status/${name}.svg`).size(13));
    // While music plays the circle stays solid green and each sound wave fades on its own beat. Dim and still when it doesn't.
    const wave = (name, period, from, to) => div().absolute().inset_0().flex().items_center().justify_center()
      .loop("opacity", { from, to, period })
      .child(svg(`mods/adam-status/${name}.svg`).size(16));
    const live = playing
      ? div().relative().size(16).flex_none().text_color("#1db954")
        .child(div().absolute().inset_0().flex().items_center().justify_center().child(svg("mods/adam-status/spotify-ring.svg").size(16)))
        .child(wave("spotify-wave-1", 900, 0.35, 1))
        .child(wave("spotify-wave-2", 1200, 1, 0.35))
        .child(wave("spotify-wave-3", 1500, 0.55, 1))
      : svg("mods/adam-status/spotify.svg").size(16).flex_none().text_color(t.dim);
    const text = s?.title ? `${s.title}${s.artist ? ` · ${s.artist}` : ""}` : "Spotify";
    const mark = div().id("adam-spotify-mark").size(22).flex().items_center().justify_center().rounded(5).flex_none().cursor_pointer()
      .tooltip(collapsed ? "Show player" : "Hide player").hover((x) => x.bg(t.hover))
      .on_click(() => setShared("adam.spotify.collapsed", !collapsed))
      .child(live);
    const title = h_flex().id("adam-spotify-open").h(22).px(7).items_center().rounded(5).cursor_pointer().max_w(300).min_w(0)
      .tooltip(s?.title ? text : "Spotify").hover((x) => x.bg(t.hover))
      .on_click(() => toggleSpotifyPanel())
      .child(div().min_w(0).truncate().text_color(s?.title ? t.foreground : t.dim).child(text));
    // Folded: the logo is the only thing left. Open: the title and the transport sit beside it.
    const tail = h_flex().h(22).gap(2).items_center().flex_none()
      .child(title)
      .when(Boolean(s), (el) => el
        .child(btn("adam-sp-prev", "sp-prev", "Previous", () => spotifyCmd("prev")))
        .child(btn("adam-sp-play", playing ? "sp-pause" : "sp-play", playing ? "Pause" : "Play", () => spotifyCmd("toggle")))
        .child(btn("adam-sp-next", "sp-next", "Next", () => spotifyCmd("next"))));
    return h_flex().h(22).items_center().flex_none()
      .child(mark)
      .when(!collapsed, (el) => el.child(tail));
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
    return h_flex().size_full().px(14).items_center().bg(t.chrome).when(islands(), (el) => el.rounded(14).overflow_hidden()).when(!islands(), (el) => el.border_t(1).border_color(t.border)).text_size(polished() ? 11.5 : 11.8).text_color(t.muted)
      .when(Boolean(this.claude) && show("claude"), (el) => el.child(this.claudeBar(t)))
      .child(div().flex_1())
      .when(Boolean(findNode(layout(), "spotify")) && show("spotify"), (el) => el.child(this.spotifyDock(t)).child(div().w(1).h(12).mx(8).bg(t.border).flex_none()))
      .when(show("agents"), (el) => el.child(h_flex().id("adam-working").h(22).px(9).gap(6).items_center().rounded(11).bg(working || needs ? t.raised : t.chrome).tooltip(words).child(ring).child(div().font_medium().text_color(working || needs ? t.foreground : t.dim).child(String(working)))))
      .when(show("monitor"), (el) => el.child(div().w(1).h(12).mx(8).bg(t.border).flex_none())
        .child(div().id("adam-monitor").size(22).flex().items_center().justify_center().rounded(5).text_color(t.dim).cursor_pointer()
          .tooltip("System monitor").hover((x) => x.bg(t.hover).text_color(t.foreground))
          .on_click(() => openOverlay({ mod: "adam-monitor", kind: "popup", width: 300, height: 204 }))
          .child(svg("mods/adam-status/monitor.svg").size(14))))
      .when(show("palette"), (el) => el.child(div().w(1).h(12).mx(8).bg(t.border).flex_none())
        .child(div().id("adam-palette").size(22).flex().items_center().justify_center().rounded(5).text_color(t.dim).cursor_pointer()
          .tooltip(key ? `Command palette · ${key}` : "Command palette")
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_click(() => run("app.palette"))
          .child(svg("mods/adam-status/command.svg").size(14))));
  }
}
