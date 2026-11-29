// ADAM Spotify panel: now playing, playlists and devices for the Spotify app on any of your devices.
// It plays no audio itself; it remote-controls through the Spotify Web API (Premium). spotify.js has the
// sign-in and the calls; this file only draws and sends requests.
import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, layout, setShared, shared, exec } from "herdr";
import {
  DEFAULT_CLIENT_ID, REDIRECT_URI, loadAuth, signedIn, signIn, signOut, setClientId, forgetCache,
  call, errorOf, artFile,
} from "./spotify.js";
import { DEVICE_NAME, installed, running, start, daysLeft, install } from "./soloist.js";

const TABS = [["playlists", "Playlists"], ["devices", "Devices"]];
const REPEAT_NEXT = { off: "context", context: "track", track: "off" };
// A colour part-way to another (both "#rrggbb"): the tinted top of the panel.
const rgb = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));
const mix = (a, b, k) => {
  const x = rgb(a), y = rgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
};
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
    this.tab = TABS.some(([id]) => id === saved) ? saved : "playlists";
    this.auth = null;       // null = loading
    this.player = null;     // GET /me/player (null = nothing playing)
    this.fetchedAt = 0;
    this.art = null; this.artUrl = null;
    this.playlists = null; this.devices = null;
    this.liked = new Map(); this.likeId = null; this.covers = new Map(); this.coverQueue = []; this.coverBusy = false;
    this.error = null; this.signing = false; this.tick = 0; this.busy = false;
    this.clientIn = DEFAULT_CLIENT_ID;
    loadAuth().then((a) => { this.auth = a; this.clientIn = a.clientId ?? DEFAULT_CLIENT_ID; if (signedIn(a)) { this.refresh(); this.loadTab(this.tab); } cx.notify(); });
    this.lastCmd = shared("adam.spotify.cmd")?.id ?? null;
    cx.timer.every(1000, () => {
      this.tick++;
      // The mini player's buttons: { id, name } in shared; each id runs once.
      const c = shared("adam.spotify.cmd");
      if (c && c.id !== this.lastCmd) {
        this.lastCmd = c.id;
        if (c.name === "toggle") this.playPause();
        else if (c.name === "next") this.send("POST", "/me/player/next");
        else if (c.name === "prev") this.send("POST", "/me/player/previous");
      }
      const playing = Boolean(this.player?.is_playing);
      if (signedIn(this.auth) && this.tick % (playing ? 5 : 15) === 0) this.refresh();
      if (playing || this.tick % 15 === 0) cx.notify();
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
    const tr = this.track;
    if (tr?.id !== this.likeId) { this.likeId = tr?.id ?? null; if (tr?.id && tr.type === "track") this.fetchLike(tr.id); }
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
    this.error = r.status >= 200 && r.status < 300 ? null : errorOf(r);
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

  async fetchLike(id) {
    const r = await call("GET", `/me/library/contains?uris=spotify:track:${id}`).catch(() => null);
    if (r?.status === 200 && Array.isArray(r.data)) { this.liked.set(id, Boolean(r.data[0])); this.cx.notify(); }
  }
  async toggleLike() {
    const id = this.track?.id;
    if (!id || this.track.type !== "track") return;
    const on = !this.liked.get(id);
    this.liked.set(id, on); this.cx.notify();
    const r = await call(on ? "PUT" : "DELETE", `/me/library?uris=spotify:track:${id}`).catch(() => ({ status: -1 }));
    if (r.status < 200 || r.status >= 300) {
      this.liked.set(id, !on);
      this.error = r.status === 403 ? "Likes need one more permission: sign out (x) and connect again." : errorOf(r);
    } else this.error = null;
    this.cx.notify();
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
      .text_color(fg ?? (on ? t.accent : t.foreground))
      .hover((s) => s.opacity(0.8)).on_click(() => onClick()).child(icon(name, size > 40 ? 20 : 16));
  }

  bar(t, fraction, color, width, h = 4) {
    return h_flex().h(h).w(width).rounded(h / 2).bg(t.border).overflow_hidden()
      .child(div().h(h).rounded(h / 2).bg(color).w(Math.max(fraction > 0 ? h : 0, width * Math.min(1, fraction))));
  }

  button(t, id, text, onClick, primary = false) {
    return h_flex().id(id).h(32).px(14).rounded(8).items_center().justify_center().text_size(12.5).font_medium().cursor_pointer()
      .when(primary, (el) => el.bg(t.accent).text_color(t.background))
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
        .child(h_flex().gap(10).items_center().child(icon("music", 20).text_color(t.accent)).child(div().text_size(15).font_semibold().child("Connect Spotify")))
        .child(div().text_size(12.5).text_color(t.muted).child("Control the Spotify app on any of your devices from here. Needs Spotify Premium."))
        .child(step(1, "Open the Spotify developer dashboard and open your app."))
        .child(step(2, `In its settings add this Redirect URI: ${REDIRECT_URI}`))
        .child(step(3, "Press Connect and allow access in the browser."))
        .child(h_flex().gap(8)
          .child(this.button(t, "sp-dash", "Dashboard", () => open("https://developer.spotify.com/dashboard")))
          .child(this.button(t, "sp-connect", this.signing ? "Waiting for the browser..." : "Connect", () => this.connect(), true)))
        .child(this.note(t, `Client ID: ${this.clientIn}`)));
  }

  // The top of the panel: tinted, with the cover, what is playing, the bar, the buttons and the volume.
  heroView(t) {
    const p = this.player ?? {};
    const item = this.track;
    const inner = this.width - 32;
    const tint = mix(t.background, t.accent, 0.16);
    const artists = item ? (item.artists ?? [{ name: item.show?.name ?? "" }]).map((x) => x.name).join(", ") : "";
    const album = item?.album?.name ?? "";
    const total = item?.duration_ms ?? 0;
    const frac = total ? this.progress / total : 0;
    const seeking = this.scrub?.kind === "seek" && Date.now() - this.scrub.at < 1500;
    const seekFrac = seeking ? this.scrub.frac : frac;
    const vol = p.device?.volume_percent ?? 0;
    const volShown = this.scrub?.kind === "vol" && Date.now() - this.scrub.at < 1500 ? Math.round(this.scrub.frac * 100) : vol;
    const playing = Boolean(p.is_playing) || Date.now() < (this.pendingPlay ?? 0);
    const liked = item?.id ? this.liked.get(item.id) === true : false;
    const COVER = 84;
    const cover = this.art && item
      ? image(this.art).size(COVER).rounded(6).flex_none()
      : div().size(COVER).rounded(6).flex_none().bg(mix(tint, t.foreground, 0.07)).flex().items_center().justify_center().child(icon("music", 28).text_color(t.dim));
    const barW = Math.max(60, inner - 2 * 34 - 16);
    const iconBtn = (id, name, onClick, on, tip, size = 30) => this.round(t, id, size, name, onClick, { on, tip });
    return v_flex().flex_none().gap(14).p(16).bg(tint)
      .child(h_flex().gap(14).items_center()
        .child(cover)
        .child(v_flex().flex_1().min_w(0).gap(3)
          .child(div().truncate().text_size(18).font_semibold().child(item?.name ?? "Nothing playing"))
          .child(div().truncate().text_size(13).text_color(t.foreground).child(item ? artists : "Press play to start"))
          .when(Boolean(album), (el) => el.child(div().truncate().text_size(11.5).text_color(t.muted).child(album)))))
      .child(h_flex().gap(8).items_center().text_size(11).text_color(t.muted)
        .child(div().w(34).child(clock(seeking ? seekFrac * total : this.progress)))
        .child(this.scrubBar(t, "sp-seek", "seek", frac, t.accent, barW, (f) => this.seekTo(f), false))
        .child(div().w(34).text_right().child(clock(total))))
      .child(h_flex().gap(10).items_center().justify_center()
        .child(iconBtn("sp-shuffle", "shuffle", () => this.send("PUT", `/me/player/shuffle?state=${!p.shuffle_state}`, undefined, (x) => { x.shuffle_state = !x.shuffle_state; }), p.shuffle_state, "Shuffle"))
        .child(iconBtn("sp-prev", "prev", () => this.send("POST", "/me/player/previous"), false, "Previous", 36))
        .child(this.round(t, "sp-play", 46, playing ? "pause" : "play", () => this.playPause(), { fill: t.accent, fg: t.background, tip: playing ? "Pause" : "Play" }))
        .child(iconBtn("sp-next", "next", () => this.send("POST", "/me/player/next"), false, "Next", 36))
        .child(iconBtn("sp-repeat", "repeat", () => this.send("PUT", `/me/player/repeat?state=${REPEAT_NEXT[p.repeat_state ?? "off"]}`, undefined, (x) => { x.repeat_state = REPEAT_NEXT[x.repeat_state ?? "off"]; }), p.repeat_state && p.repeat_state !== "off", `Repeat: ${p.repeat_state ?? "off"}`))
        .child(this.round(t, "sp-like", 30, liked ? "heart-fill" : "heart", () => this.toggleLike(), { on: liked, tip: liked ? "Remove from Liked Songs" : "Save to Liked Songs" })))
      .child(h_flex().gap(10).items_center().text_size(11).text_color(t.muted)
        .child(icon("volume", 15))
        .child(this.scrubBar(t, "sp-vol", "vol", vol / 100, t.foreground, Math.max(40, inner - 15 - 36 - 20), (f) => this.setVolume(Math.round(f * 100)), true))
        .child(div().w(36).text_right().child(`${volShown}%`)))
      .when(Boolean(p.device), (el) => el.child(h_flex().gap(6).items_center().justify_center().child(icon("device", 12).text_color(t.dim)).child(this.note(t, `Playing on ${p.device?.name}`))));
  }

  // The little dancing bars: moving while it plays, resting low when it doesn't.
  equalizer(t, playing, size = 12) {
    return h_flex().w(size).h(size).gap(2).items_end().flex_none()
      .children([[4, 560], [8, 430], [6, 690]].map(([rest, period]) => {
        const bar = div().w(3).rounded(1).flex_none().bg(playing ? t.accent : t.dim);
        return playing ? bar.h(rest).loop("height", { from: 3, to: size, period }) : bar.h(rest);
      }));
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

  playlistsView(t) {
    if (!this.playlists) return div().p(20).child(this.note(t, "Loading..."));
    if (!this.playlists.length) return div().p(20).child(this.note(t, "No playlists."));
    return v_flex().p(8).gap(2).children(this.playlists.filter(Boolean).map((pl) =>
      this.row(t, `sp-pl-${pl.id}`, pl.name, `${pl.tracks?.total ?? pl.items?.total ?? ""} tracks${pl.owner?.display_name ? ` · ${pl.owner.display_name}` : ""}`,
        () => this.send("PUT", "/me/player/play", { context_uri: pl.uri }),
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
    const playing = Boolean(this.player?.is_playing) || Date.now() < (this.pendingPlay ?? 0);
    const list = this.tab === "devices" ? this.devicesView(t) : this.playlistsView(t);
    const link = (id, text, url) => h_flex().id(id).h(26).px(8).gap(5).items_center().rounded(6).text_size(11.5).text_color(t.muted).cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => open(url)).child(text).child(icon("external", 11));
    const shell = v_flex().id("adam-spotify").size_full().min_w(0).min_h(0).overflow_hidden().bg(t.background)
      .text_color(t.foreground).text_size(13).rounded(islands() ? 14 : 10).border_1().border_color(t.border)
      .on_size_change((size, cx) => { if (this.width !== size.width) { this.width = size.width; cx.notify(); } });
    if (this.auth === null) return shell.child(div().p(20).child(this.note(t, "Loading...")));
    if (!connected) return shell.child(v_flex().id("sp-body").flex_1().min_h(0).overflow_y_scrollbar().child(this.signInView(t)));
    return shell
      .child(h_flex().flex_none().h(44).px(16).items_center().gap(8).bg(mix(t.background, t.accent, 0.16))
        .child(icon("music", 17).text_color(t.accent))
        .child(div().font_semibold().text_size(14).child("Spotify"))
        .child(div().flex_1())
        .child(this.equalizer(t, playing))
        .child(div().text_size(11.5).text_color(t.muted).child(playing ? "Now playing" : this.track ? "Paused" : "Idle"))
        .child(h_flex().id("sp-out").size(24).rounded(6).items_center().justify_center().text_size(12).text_color(t.dim)
          .cursor_pointer().tooltip("Sign out").hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(() => this.disconnect()).child("x")))
      .child(this.heroView(t))
      .when(Boolean(this.error), (el) => el.child(div().flex_none().mx(16).mt(10).px(10).py(6).rounded(8).bg(t.raised).border_1().border_color(t.border)
        .text_size(11.5).text_color(t.blocked).child(this.error)))
      .child(h_flex().flex_none().px(16).pt(12).pb(4).items_center().child(div().w(210).child(this.segmented(t, TABS, this.tab, (id) => this.setTab(id)))))
      .child(v_flex().id("sp-body").flex_1().min_h(0).overflow_y_scrollbar().child(list))
      .child(h_flex().flex_none().h(36).px(8).items_center().border_t(1).border_color(t.border)
        .child(link("sp-search", "Spotify Search", "https://open.spotify.com/search"))
        .child(div().flex_1())
        .child(link("sp-library", "My Playlists", "https://open.spotify.com/collection/playlists")));
  }
}
