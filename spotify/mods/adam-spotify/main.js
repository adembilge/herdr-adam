// ADAM Spotify panel: now playing, playlists and devices for the Spotify app on any of your devices.
// It plays no audio itself; it remote-controls through the Spotify Web API (Premium). spotify.js has the
// sign-in and the calls; this file only draws and sends requests.
import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, layout, setShared, shared, exec, run } from "herdr";
import {
  DEFAULT_CLIENT_ID, REDIRECT_URI, loadAuth, signedIn, signIn, signOut, setClientId, forgetCache,
  call, errorOf, isHarmless, artFile,
} from "./spotify.js";
import { DEVICE_NAME, installed, running, start, daysLeft, install, stopIfRunning } from "./soloist.js";
import { panelShown } from "./panel-shown.js";

// Spotify green, whatever the theme.
const GREEN = "#1db954";
// ADAM Settings (Spotify tab): minutes of paused music before the panel's own Spotify copy is stopped (0 = never).
const idleStopMs = () => {
  const m = shared("adam.cfg")?.["adam-spotify"]?.idle_stop_minutes;
  return (typeof m === "number" && m >= 0 ? m : 30) * 60 * 1000;
};
const TABS = [["now", "Now"], ["playlists", "Playlists"], ["devices", "Devices"]];
const REPEAT_NEXT = { off: "context", context: "track", track: "off" };
const islands = () => (layout()?.children ?? []).some((c) => c.id === "sidebar" && c.gap === 12);
const icon = (name, size = 16) => svg(`mods/adam-spotify/icons/${name}.svg`).size(size).flex_none();
const clock = (ms) => {
  const s = Math.max(0, Math.floor((ms ?? 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const open = (u) => exec("rundll32.exe", ["url.dll,FileProtocolHandler", u]).catch(() => {});

export default class AdamSpotify extends View {
  init(_props, cx) {
    this.cx = cx;
    this.width = 330;
    const saved = localStorage.getItem("tab");
    this.tab = TABS.some(([id]) => id === saved) ? saved : "now";
    this.auth = null;       // null = loading
    this.player = null;     // GET /me/player (null = nothing playing)
    this.fetchedAt = 0;
    this.art = null; this.artUrl = null;
    this.playlists = null; this.devices = null;
    this.pl = null;         // the playlist opened to show its tracks
    this.covers = new Map(); this.coverQueue = []; this.coverBusy = false;
    this.error = null; this.signing = false; this.tick = 0; this.busy = false;
    this.clientIn = DEFAULT_CLIENT_ID;
    loadAuth().then((a) => { this.auth = a; this.clientIn = a.clientId ?? DEFAULT_CLIENT_ID; if (signedIn(a)) this.refresh(); cx.notify(); });
    // The mini player starts this copy (a copy starts the first time the panel shows): it shows the panel for a
    // moment, so the button that did it is still waiting (lastCmd null) and the panel goes back as it was.
    const wake = shared("adam.spotify.wake");
    const woken = Boolean(wake && Date.now() - wake.at < 5000);
    this.lastCmd = woken ? null : shared("adam.spotify.cmd")?.id ?? null;
    if (woken) {
      cx.timer.after(500, () => {
        if (wake.active && wake.active !== "spotify") run("layout.select", { stack: "panel-body", child: wake.active });
        if (wake.hidden) run("layout.hide", { id: "panel" });
        setShared("adam.spotify.wake", null);
      });
    }
    setShared("adam.spotify.alive", Date.now());
    cx.timer.every(1000, () => {
      this.tick++;
      if (this.tick % 5 === 0) setShared("adam.spotify.alive", Date.now());
      const shown = panelShown("adam-spotify");
      // The mini player's buttons: { id, name } in shared; each id runs once.
      const c = shared("adam.spotify.cmd");
      if (c && c.id !== this.lastCmd) {
        this.lastCmd = c.id;
        if (c.name === "toggle") this.playPause();
        else if (c.name === "next") this.send("POST", "/me/player/next");
        else if (c.name === "prev") this.send("POST", "/me/player/previous");
      }
      const playing = Boolean(this.player?.is_playing);
      // Hidden, only what the status bar's mini player shows is kept fresh, and less often.
      const every = shown ? (playing ? 5 : 15) : (playing ? 10 : 60);
      if (signedIn(this.auth) && this.tick % every === 0) this.refresh();
      if (shown && (playing || this.tick % 15 === 0)) cx.notify();
      // No music for half an hour: Soloist (about 70 MB) is stopped; the next Play starts it again.
      if (playing || Date.now() < (this.pendingPlay ?? 0)) this.idleSince = null;
      else this.idleSince ??= Date.now();
      if (this.idleSince && idleStopMs() > 0 && Date.now() - this.idleSince > idleStopMs() && !this.idleChecking) {
        this.idleChecking = true;
        stopIfRunning().catch(() => {}).finally(() => { this.idleChecking = false; this.idleSince = Date.now(); });
      }
    });
  }

  // Small pictures (playlists): downloaded one at a time, drawn once the file is there.
  coverOf(url) {
    if (!url) return null;
    const have = this.covers.get(url);
    if (have === undefined) { this.covers.set(url, null); this.coverQueue.push(url); this.pumpCovers(); }
    return have || null;
  }
  async pumpCovers() {
    if (this.coverBusy) return;
    this.coverBusy = true;
    while (this.coverQueue.length) {
      const url = this.coverQueue.shift();
      const path = await artFile(url).catch(() => null);
      if (path) { this.covers.set(url, path); this.cx.notify(); }
    }
    this.coverBusy = false;
  }

  // What the status bar's mini player shows (it reads this; the panel may be closed).
  // "playing" counts a Play you just pressed (the player may still be starting), so the button turns to Pause at once.
  publish() {
    if (!signedIn(this.auth)) return setShared("adam.spotify", null);
    const t = this.track;
    const playing = Boolean(this.player?.is_playing) || Date.now() < (this.pendingPlay ?? 0);
    setShared("adam.spotify", { title: t?.name ?? null, artist: t ? (t.artists ?? [{ name: t.show?.name ?? "" }]).map((a) => a.name).join(", ") : null, playing });
  }

  // State
  get track() { return this.player?.item ?? null; }
  get progress() {
    const p = this.player;
    if (!p?.item) return 0;
    const extra = p.is_playing ? Date.now() - this.fetchedAt : 0;
    return Math.min(p.item.duration_ms ?? 0, (p.progress_ms ?? 0) + extra);
  }

  async refresh() {
    if (!signedIn(this.auth)) return;
    try {
      const r = await call("GET", "/me/player?additional_types=episode");
      if (r.status === 0) { this.auth = await loadAuth(); }
      else if (r.status === 204) { this.player = null; this.error = null; }
      else if (r.status === 200) { this.player = r.data; this.fetchedAt = Date.now(); this.error = null; if (r.data?.is_playing) this.pendingPlay = 0; }
      else this.error = errorOf(r);
    } catch (e) { this.error = String(e?.message ?? e); }
    const url = this.track?.album?.images?.[0]?.url ?? this.track?.images?.[0]?.url ?? null;
    if (url !== this.artUrl) {
      this.artUrl = url;
      this.art = null;
      artFile(url).then((p) => { if (url === this.artUrl) { this.art = p; this.publish(); this.cx.notify(); } });
    }
    const t = this.track;
    this.publish();
    this.cx.notify();
  }

  // Sends one command, with the change shown at once; a refresh follows to show what Spotify did.
  async send(method, path, body, optimistic) {
    if (optimistic && this.player) { optimistic(this.player); this.fetchedAt = Date.now(); this.cx.notify(); }
    this.publish();
    let r = await call(method, path, body).catch((e) => ({ status: -1, data: { error: { message: String(e?.message ?? e) } } }));
    if (r.status === 404 && path.startsWith("/me/player") && !path.startsWith("/me/player/devices")) {
      // No active device: take one Spotify knows (starting the Spotify app if none), then try again.
      if (await this.wakeDevice()) r = await call(method, path, body);
    }
    this.error = (r.status >= 200 && r.status < 300) || isHarmless(r) ? null : errorOf(r);
    if (this.error) this.pendingPlay = 0;
    this.publish();
    this.cx.timer.after(450, () => this.refresh());
    this.cx.notify();
  }

  // Makes a device active: the active or first one Spotify lists; when there is none, the Spotify app
  // is started and waited for (it shows up a few seconds later). Returns whether a device is ready.
  async wakeDevice() {
    const pick = async () => {
      const d = await call("GET", "/me/player/devices");
      const list = (d.data?.devices ?? []).filter((x) => !x.is_restricted);
      return list.find((x) => x.is_active) ?? list.find((x) => x.name === DEVICE_NAME) ?? list[0] ?? null;
    };
    let dev = await pick();
    if (!dev) {
      // Nothing to play on. The player is Soloist (hidden, speakers of this computer) when it's set up here;
      // otherwise the Spotify app, started minimized (the Store edition has no exe there and opens by its spotify: link).
      const haveSoloist = await installed();
      this.error = haveSoloist ? "Starting the player..." : "Starting Spotify...";
      this.cx.notify();
      if (haveSoloist) {
        if (!(await running())) {
          // A build past its 90 days won't run: fetch the new one first.
          if (((await daysLeft()) ?? 99) <= 3) await install().catch((e) => { this.error = String(e?.message ?? e); });
          await start().catch(() => {});
        }
      } else {
        exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command",
          "$p = Join-Path $env:APPDATA 'Spotify\\Spotify.exe'; if (Test-Path $p) { Start-Process $p -ArgumentList '--minimized' } else { Start-Process 'spotify:' }"]).catch(() => {});
      }
      for (let i = 0; i < 14 && !dev; i++) {
        await new Promise((resolve) => this.cx.timer.after(1500, () => resolve()));
        dev = await pick();
      }
      this.error = dev ? null : haveSoloist
        ? "The player didn't start. Soloist needs its API key and a one-time pairing (see its folder's run.log)."
        : "Couldn't start Spotify. Open it yourself and try again.";
    }
    if (!dev) return false;
    if (!dev.is_active) await call("PUT", "/me/player", { device_ids: [dev.id], play: false });
    return true;
  }

  playPause() {
    const playing = Boolean(this.player?.is_playing) || Date.now() < (this.pendingPlay ?? 0);
    this.pendingPlay = playing ? 0 : Date.now() + 25000;
    this.publish();
    this.send("PUT", playing ? "/me/player/pause" : "/me/player/play", undefined, (p) => { p.is_playing = !playing; });
  }
  seekTo(frac) {
    const t = this.track;
    if (!t) return;
    const to = Math.round(Math.max(0, Math.min(t.duration_ms - 1000, frac * t.duration_ms)));
    this.send("PUT", `/me/player/seek?position_ms=${to}`, undefined, (p) => { p.progress_ms = to; });
  }
  // Where the pointer is on a bar, 0 to 1.
  static along(e, width) {
    const w = e.bounds?.width || width;
    return Math.max(0, Math.min(1, (e.local_position?.x ?? 0) / w));
  }
  // A bar you press or drag on: the fill follows the pointer at once, and the choice is sent when you press,
  // while you drag (at most every 250 ms for `live` bars) and when you let go.
  scrubBar(t, id, kind, fraction, color, width, apply, live) {
    const shown = this.scrub?.kind === kind && Date.now() - this.scrub.at < 1500 ? this.scrub.frac : fraction;
    const set = (e, final) => {
      const frac = AdamSpotify.along(e, width);
      const now = Date.now();
      const first = this.scrub?.kind !== kind || now - this.scrub.at > 1500;
      this.scrub = { kind, frac, at: now, sent: final || first || (live && now - (this.scrub.sent ?? 0) > 250) ? now : this.scrub.sent };
      if (final || first || (live && this.scrub.sent === now)) apply(frac);
      this.cx.notify();
    };
    return div().id(id).h(16).w(width).flex_none().flex().items_center().cursor_pointer()
      .on_mouse_down("left", (e) => set(e, false))
      .on_mouse_move((e) => { if (e.pressed_button === "left") set(e, false); })
      .on_mouse_up("left", (e) => set(e, true))
      .child(this.bar(t, shown, color, width, 4));
  }
  setVolume(v) {
    const vol = Math.max(0, Math.min(100, v));
    this.send("PUT", `/me/player/volume?volume_percent=${vol}`, undefined, (p) => { if (p.device) p.device.volume_percent = vol; });
  }

  async connect() {
    if (this.signing) return;
    this.signing = true; this.error = null; this.cx.notify();
    try {
      const id = (this.clientIn || "").trim();
      if (!/^[0-9a-f]{32}$/i.test(id)) throw new Error("A Spotify Client ID has 32 letters and digits.");
      await setClientId(id);
      forgetCache();
      this.auth = await signIn(id);
      await this.refresh();
    } catch (e) { this.error = String(e?.message ?? e); }
    this.signing = false; this.cx.notify();
  }

  async disconnect() {
    await signOut();
    forgetCache();
    this.auth = await loadAuth();
    this.player = null; this.playlists = null; this.devices = null; this.art = null; this.artUrl = null;
    this.publish();
    this.cx.notify();
  }

  // A playlist's tracks, 100 at a time. (Spotify lists them for playlists you own or collaborate on.)
  async openPlaylist(p) {
    this.pl = { id: p.id, name: p.name, uri: p.uri, total: p.items?.total ?? p.tracks?.total ?? 0, tracks: [], offset: 0, more: true, loading: false, error: null };
    this.cx.notify();
    await this.moreTracks();
  }
  async moreTracks() {
    const pl = this.pl;
    if (!pl || pl.loading || !pl.more) return;
    pl.loading = true; this.cx.notify();
    const r = await call("GET", `/playlists/${pl.id}/items?limit=100&offset=${pl.offset}`).catch((e) => ({ status: -1, data: { error: { message: String(e?.message ?? e) } } }));
    if (this.pl !== pl) return;
    pl.loading = false;
    if (r.status === 200) {
      const raw = r.data?.items ?? [];
      pl.tracks.push(...raw.map((x) => x?.item).filter(Boolean));
      pl.offset += raw.length;
      pl.more = Boolean(r.data?.next) && raw.length > 0;
      pl.error = null;
    } else { pl.more = false; pl.error = errorOf(r); }
    this.cx.notify();
  }
  playFrom(pl, track) {
    this.send("PUT", "/me/player/play", track ? { context_uri: pl.uri, offset: { uri: track.uri } } : { context_uri: pl.uri });
    this.setTab("now");
  }

  async loadTab(id) {
    try {
      if (id === "playlists") {
        const r = await call("GET", "/me/playlists?limit=50");
        if (r.status === 200) { this.playlists = r.data.items ?? []; this.error = null; } else this.error = errorOf(r);
      } else if (id === "devices") {
        const r = await call("GET", "/me/player/devices");
        if (r.status === 200) { this.devices = r.data.devices ?? []; this.error = null; } else this.error = errorOf(r);
      }
    } catch (e) { this.error = String(e?.message ?? e); }
    this.cx.notify();
  }

  // Pieces
  card(t) { return v_flex().gap(10).p(14).rounded(12).border_1().border_color(t.border).bg(t.raised); }

  segmented(t, items, current, pick) {
    return h_flex().p(3).gap(2).rounded(10).bg(t.raised).border_1().border_color(t.border).children(items.map(([id, text]) =>
      h_flex().id(`sp-tab-${id}`).flex_1().h(26).px(10).rounded(8).items_center().justify_center().text_size(12).cursor_pointer().whitespace_nowrap()
        .when(current === id, (el) => el.bg(t.background).text_color(t.foreground).font_medium())
        .when(current !== id, (el) => el.text_color(t.muted).hover((s) => s.text_color(t.foreground)))
        .on_click(() => pick(id)).child(text)));
  }

  round(t, id, size, name, onClick, { fill = null, fg = null, tip = "", on = false } = {}) {
    return h_flex().id(id).size(size).rounded_full().flex_none().items_center().justify_center().cursor_pointer()
      .when(Boolean(tip), (el) => el.tooltip(tip))
      .when(Boolean(fill), (el) => el.bg(fill))
      .text_color(fg ?? (on ? GREEN : t.foreground))
      .hover((s) => s.opacity(0.8)).on_click(() => onClick()).child(icon(name, size > 40 ? 20 : 16));
  }

  bar(t, fraction, color, width, h = 4) {
    return h_flex().h(h).w(width).rounded(h / 2).bg(t.border).overflow_hidden()
      .child(div().h(h).rounded(h / 2).bg(color).w(Math.max(fraction > 0 ? h : 0, width * Math.min(1, fraction))));
  }

  button(t, id, text, onClick, primary = false) {
    return h_flex().id(id).h(32).px(14).rounded(8).items_center().justify_center().text_size(12.5).font_medium().cursor_pointer()
      .when(primary, (el) => el.bg(GREEN).text_color(t.background))
      .when(!primary, (el) => el.border_1().border_color(t.border).text_color(t.foreground).hover((s) => s.bg(t.hover)))
      .on_click(() => onClick()).child(text);
  }

  note(t, text, color = null) { return div().text_size(11.5).text_color(color ?? t.dim).child(text); }

  // Sign in
  signInView(t) {
    const step = (n, text) => h_flex().gap(8).items_start()
      .child(div().size(18).rounded_full().flex_none().bg(t.border).text_size(10.5).font_medium().text_color(t.foreground).items_center().justify_center().child(String(n)))
      .child(div().flex_1().min_w(0).text_size(12).text_color(t.muted).child(text));
    return v_flex().gap(14).p(16)
      .child(this.card(t)
        .child(h_flex().gap(10).items_center().child(icon("music", 20).text_color(GREEN)).child(div().text_size(15).font_semibold().child("Connect Spotify")))
        .child(div().text_size(12.5).text_color(t.muted).child("Control the Spotify app on any of your devices from here. Needs Spotify Premium."))
        .child(step(1, "Open the Spotify developer dashboard and open your app."))
        .child(step(2, `In its settings add this Redirect URI: ${REDIRECT_URI}`))
        .child(step(3, "Press Connect and allow access in the browser."))
        .child(h_flex().gap(8)
          .child(this.button(t, "sp-dash", "Dashboard", () => open("https://developer.spotify.com/dashboard")))
          .child(this.button(t, "sp-connect", this.signing ? "Waiting for the browser..." : "Connect", () => this.connect(), true)))
        .child(this.note(t, `Client ID: ${this.clientIn}`)));
  }

  // Now
  nowView(t) {
    const p = this.player;
    const item = this.track;
    const art = Math.max(120, Math.min(230, this.width - 64));
    const inner = this.width - 32;
    if (!item) {
      return v_flex().gap(10).p(24).items_center().justify_center()
        .child(icon("music", 28).text_color(t.dim))
        .child(div().text_size(13.5).font_medium().child("Nothing playing"))
        .child(this.note(t, "Start Spotify on a device, or pick one in Devices."))
        .child(h_flex().gap(8)
          .child(this.button(t, "sp-start", "Open Spotify", async () => { await this.wakeDevice(); this.refresh(); }, true))
          .child(this.button(t, "sp-devices", "Devices", () => this.setTab("devices"))));
    }
    const artists = (item.artists ?? [{ name: item.show?.name ?? "" }]).map((a) => a.name).join(", ");
    const total = item.duration_ms ?? 0;
    const frac = total ? this.progress / total : 0;
    const seeking = this.scrub?.kind === "seek" && Date.now() - this.scrub.at < 1500;
    const seekFrac = seeking ? this.scrub.frac : frac;
    const vol = p.device?.volume_percent ?? 0;
    const volShown = this.scrub?.kind === "vol" && Date.now() - this.scrub.at < 1500 ? Math.round(this.scrub.frac * 100) : vol;
    const cover = this.art
      ? image(this.art).size(art).rounded(12).flex_none()
      : div().size(art).rounded(12).flex_none().bg(t.raised).border_1().border_color(t.border).items_center().justify_center().child(icon("music", 36).text_color(t.dim));
    return v_flex().gap(14).p(16)
      .child(h_flex().justify_center().child(cover))
      .child(v_flex().gap(2).items_center()
        .child(div().max_w(inner).truncate().text_size(16).font_semibold().child(item.name))
        .child(div().max_w(inner).truncate().text_size(12.5).text_color(t.muted).child(artists)))
      .child(v_flex().gap(4)
        .child(this.scrubBar(t, "sp-seek", "seek", frac, GREEN, inner, (f) => this.seekTo(f), false))
        .child(h_flex().text_size(11).text_color(t.dim)
          .child(div().child(clock(seeking ? seekFrac * total : this.progress)))
          .child(div().flex_1())
          .child(div().child(clock(total)))))
      .child(h_flex().gap(14).items_center().justify_center()
        .child(this.round(t, "sp-shuffle", 32, "shuffle", () => this.send("PUT", `/me/player/shuffle?state=${!p.shuffle_state}`, undefined, (x) => { x.shuffle_state = !x.shuffle_state; }), { on: p.shuffle_state, tip: "Shuffle" }))
        .child(this.round(t, "sp-prev", 36, "prev", () => this.send("POST", "/me/player/previous"), { tip: "Previous" }))
        .child(this.round(t, "sp-play", 52, p.is_playing ? "pause" : "play", () => this.playPause(), { fill: GREEN, fg: t.background, tip: p.is_playing ? "Pause" : "Play" }))
        .child(this.round(t, "sp-next", 36, "next", () => this.send("POST", "/me/player/next"), { tip: "Next" }))
        .child(this.round(t, "sp-repeat", 32, "repeat", () => this.send("PUT", `/me/player/repeat?state=${REPEAT_NEXT[p.repeat_state ?? "off"]}`, undefined, (x) => { x.repeat_state = REPEAT_NEXT[x.repeat_state ?? "off"]; }), { on: p.repeat_state && p.repeat_state !== "off", tip: `Repeat: ${p.repeat_state ?? "off"}` })))
      .child(h_flex().gap(10).items_center()
        .child(icon("volume", 15).text_color(t.muted))
        .child(this.scrubBar(t, "sp-vol", "vol", vol / 100, t.muted, Math.max(40, inner - 70), (f) => this.setVolume(Math.round(f * 100)), true))
        .child(div().w(30).text_right().text_size(11).text_color(t.dim).child(`${volShown}%`)))
      .child(p.device ? h_flex().gap(6).items_center().justify_center().child(icon("device", 13).text_color(t.dim)).child(this.note(t, `Playing on ${p.device.name}`)) : div());
  }

  // Lists
  row(t, id, title, sub, onClick, active = false, cover = null) {
    return h_flex().id(id).gap(10).h(46).px(8).rounded(8).items_center().cursor_pointer()
      .when(active, (el) => el.bg(t.hover))
      .hover((s) => s.bg(t.hover)).on_click(() => onClick())
      .child(cover ? image(cover).size(32).rounded(5).flex_none() : div().size(32).rounded(5).flex_none().bg(t.raised).items_center().justify_center().child(icon("list", 14).text_color(t.dim)))
      .child(v_flex().flex_1().min_w(0)
        .child(div().truncate().text_size(12.5).font_medium().child(title))
        .child(div().truncate().text_size(11).text_color(t.dim).child(sub)));
  }

  // One playlist: a way back, a Play button, and its tracks. Pressing a track plays the playlist from it.
  playlistView(t) {
    const pl = this.pl;
    const nowUri = this.track?.uri;
    const head = h_flex().gap(8).h(40).px(8).items_center()
      .child(h_flex().id("sp-pl-back").h(28).px(8).gap(4).rounded(6).items_center().text_size(12).text_color(t.muted).cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => { this.pl = null; this.cx.notify(); }).child("‹").child("Playlists"))
      .child(div().flex_1())
      .child(this.button(t, "sp-pl-play", "Play", () => this.playFrom(pl, null), true));
    const list = v_flex().px(8).pb(8).gap(1)
      .child(v_flex().px(8).pb(8).gap(2)
        .child(div().truncate().text_size(15).font_semibold().child(pl.name))
        .child(this.note(t, `${pl.total || pl.tracks.length} tracks`)));
    pl.tracks.forEach((tr, i) => {
      const active = tr.uri === nowUri;
      list.child(h_flex().id(`sp-tr-${i}`).gap(10).h(40).px(8).rounded(8).items_center().cursor_pointer()
        .when(active, (el) => el.bg(t.hover)).hover((s) => s.bg(t.hover)).on_click(() => this.playFrom(pl, tr))
        .child(div().w(24).flex_none().text_right().text_size(11).text_color(active ? GREEN : t.dim).child(String(i + 1)))
        .child(v_flex().flex_1().min_w(0)
          .child(div().truncate().text_size(12.5).font_medium().text_color(active ? GREEN : t.foreground).child(tr.name ?? ""))
          .child(div().truncate().text_size(11).text_color(t.dim).child((tr.artists ?? []).map((a) => a.name).join(", "))))
        .child(div().w(36).flex_none().text_right().text_size(11).text_color(t.dim).child(clock(tr.duration_ms))));
    });
    if (pl.loading) list.child(div().p(12).child(this.note(t, "Loading...")));
    else if (pl.error) list.child(div().p(12).child(this.note(t, pl.error, t.blocked)));
    else if (pl.more) list.child(h_flex().p(8).child(this.button(t, "sp-pl-more", "Load more", () => this.moreTracks())));
    else if (!pl.tracks.length) list.child(div().p(12).child(this.note(t, "No tracks to show.")));
    return v_flex().child(head).child(list);
  }

  playlistsView(t) {
    if (this.pl) return this.playlistView(t);
    if (!this.playlists) return div().p(20).child(this.note(t, "Loading..."));
    if (!this.playlists.length) return div().p(20).child(this.note(t, "No playlists."));
    return v_flex().p(8).gap(2).children(this.playlists.filter(Boolean).map((pl) =>
      this.row(t, `sp-pl-${pl.id}`, pl.name, `${pl.tracks?.total ?? pl.items?.total ?? ""} tracks${pl.owner?.display_name ? ` · ${pl.owner.display_name}` : ""}`,
        () => this.openPlaylist(pl),
        this.player?.context?.uri === pl.uri, this.coverOf((pl.images ?? []).at(-1)?.url))));
  }

  devicesView(t) {
    if (!this.devices) return div().p(20).child(this.note(t, "Loading..."));
    if (!this.devices.length) return v_flex().gap(8).p(20).child(this.note(t, "No devices. Open Spotify on your computer or phone, then look again.")).child(h_flex().gap(8).child(this.button(t, "sp-start-dev", "Open Spotify", async () => { await this.wakeDevice(); this.loadTab("devices"); }, true)).child(this.button(t, "sp-refresh-dev", "Look again", () => this.loadTab("devices"))));
    return v_flex().p(8).gap(2).children(this.devices.map((d) =>
      this.row(t, `sp-dev-${d.id}`, d.name, `${d.type}${d.is_active ? " · active" : ""}${d.is_restricted ? " · restricted" : ""}`,
        async () => { await this.send("PUT", "/me/player", { device_ids: [d.id], play: Boolean(this.player?.is_playing) }); this.loadTab("devices"); },
        d.is_active)));
  }

  setTab(id) {
    this.tab = id;
    localStorage.setItem("tab", id);
    this.loadTab(id);
    this.cx.notify();
  }

  render() {
    const t = theme();
    const connected = signedIn(this.auth);
    const body = this.auth === null ? div().p(20).child(this.note(t, "Loading..."))
      : !connected ? this.signInView(t)
        : this.tab === "playlists" ? this.playlistsView(t) : this.tab === "devices" ? this.devicesView(t) : this.nowView(t);
    return v_flex().id("adam-spotify").size_full().min_w(0).min_h(0).overflow_hidden().bg(t.background)
      .text_color(t.foreground).text_size(13).rounded(islands() ? 14 : 10).border_1().border_color(t.border)
      .on_size_change((size, cx) => { if (this.width !== size.width) { this.width = size.width; cx.notify(); } })
      .child(h_flex().flex_none().h(52).px(16).items_center().gap(12)
        .child(div().font_semibold().text_size(14).child("Spotify"))
        .child(div().flex_1())
        .when(connected, (el) => el.child(div().w(250).child(this.segmented(t, TABS, this.tab, (id) => this.setTab(id)))))
        .when(connected, (el) => el.child(h_flex().id("sp-out").size(26).rounded(6).items_center().justify_center().text_size(11).text_color(t.dim)
          .cursor_pointer().tooltip("Sign out").hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => this.disconnect()).child("x"))))
      .when(Boolean(this.error), (el) => el.child(div().flex_none().mx(16).mb(8).px(10).py(6).rounded(8).bg(t.raised).border_1().border_color(t.border)
        .text_size(11.5).text_color(t.blocked).child(this.error)))
      .child(v_flex().id("sp-body").flex_1().min_h(0).overflow_y_scrollbar().child(body));
  }
}
