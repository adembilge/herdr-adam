// ADAM Spotify: sign-in (OAuth Authorization Code + PKCE, no secret) and the Web API calls.
// Spotify plays nothing here; this remote-controls a Spotify app open on some device (Premium).
import { exec, appHome, readTextFile } from "herdr";
import * as fs from "fs/promises";
import { sha256 } from "./sha256.js";

// A client ID is public (not a secret). Change it in the panel's sign-in card if you use your own app.
export const DEFAULT_CLIENT_ID = "cb6efd0c71a349ba87e50036d76e460b";
export const PORT = 43821;
export const REDIRECT_URI = `http://127.0.0.1:${PORT}/callback`;
const AUTHORIZE = "https://accounts.spotify.com/authorize";
const TOKEN = "https://accounts.spotify.com/api/token";
const API = "https://api.spotify.com/v1";
const SCOPES = [
  "user-read-playback-state", "user-modify-playback-state", "user-read-currently-playing",
  "playlist-read-private", "playlist-read-collaborative", "user-library-read",
].join(" ");

const dir = () => `${appHome()}/data/adam-spotify`;
const authFile = () => `${dir()}/auth.json`;

// Stored auth: { clientId, access, refresh, expires }
export async function loadAuth() {
  try { return JSON.parse((await readTextFile(authFile())) ?? "{}"); } catch { return {}; }
}
async function saveAuth(a) {
  await fs.mkdir(dir(), { recursive: true });
  await fs.writeFile(authFile(), JSON.stringify(a));
}
export const signedIn = (a) => Boolean(a?.refresh);
export async function setClientId(clientId) { await saveAuth({ ...(await loadAuth()), clientId }); }
export async function signOut() { const a = await loadAuth(); await saveAuth({ clientId: a.clientId }); }

// PKCE helpers
const b64url = (bytes) => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += chars[(n >> 18) & 63] + chars[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += chars[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += chars[n & 63];
  }
  return out;
};
const randomBytes = (n) => {
  const b = new Uint8Array(n);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(b);
  else for (let i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256);
  return b;
};
const form = (o) => Object.entries(o).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");

const openUrl = (url) => exec("rundll32.exe", ["url.dll,FileProtocolHandler", url]).catch(() => exec("open", [url]).catch(() => {}));

// Signs in: opens the browser, catches the redirect with listener.ps1, trades the code for tokens.
export async function signIn(clientId) {
  const verifier = b64url(randomBytes(48));
  const state = b64url(randomBytes(12));
  const challenge = b64url(sha256(Uint8Array.from(verifier, (c) => c.charCodeAt(0))));
  const url = `${AUTHORIZE}?${form({
    client_id: clientId, response_type: "code", redirect_uri: REDIRECT_URI, scope: SCOPES,
    code_challenge_method: "S256", code_challenge: challenge, state,
  })}`;
  // The listener starts first (the login page takes longer than that), then the browser opens.
  const listening = exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File",
    `${appHome()}/mods/adam-spotify/listener.ps1`, "-Port", String(PORT), "-Timeout", "180"], { timeout: 190000 });
  openUrl(url);
  const r = await listening;
  if (r.code === 2) throw new Error(`Port ${PORT} is busy. Close what uses it and try again.`);
  if (r.code !== 0) throw new Error("Sign-in timed out. Try again.");
  const query = new URLSearchParams(String(r.stdout).trim().split("?")[1] ?? "");
  if (query.get("error")) throw new Error(query.get("error") === "access_denied" ? "Spotify sign-in was cancelled." : query.get("error"));
  if (query.get("state") !== state) throw new Error("Sign-in answer didn't match. Try again.");
  const tokens = await tokenRequest({ grant_type: "authorization_code", code: query.get("code"), redirect_uri: REDIRECT_URI, client_id: clientId, code_verifier: verifier });
  const next = { clientId, access: tokens.access_token, refresh: tokens.refresh_token, expires: Date.now() + tokens.expires_in * 1000 };
  await saveAuth(next);
  return next;
}

async function tokenRequest(body) {
  const r = await fetch(TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error_description || data.error || `Spotify said ${r.status}`);
  return data;
}

let cached = null;
let refreshing = null;
async function accessToken() {
  const a = cached ?? (cached = await loadAuth());
  if (!signedIn(a)) return null;
  if (a.access && a.expires - Date.now() > 60000) return a.access;
  refreshing ??= tokenRequest({ grant_type: "refresh_token", refresh_token: a.refresh, client_id: a.clientId ?? DEFAULT_CLIENT_ID })
    .then(async (t) => {
      // Spotify often sends no new refresh token: the old one stays.
      cached = { ...a, access: t.access_token, refresh: t.refresh_token ?? a.refresh, expires: Date.now() + t.expires_in * 1000 };
      await saveAuth(cached);
      return cached.access;
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}
export const forgetCache = () => { cached = null; };

// { status, data }. status 0 = signed out, 204 = nothing there. Commands without a body send "".
export async function call(method, path, body) {
  const token = await accessToken();
  if (!token) return { status: 0, data: null };
  const init = { method, headers: { Authorization: `Bearer ${token}` } };
  if (method !== "GET") {
    init.headers["Content-Type"] = "application/json";
    init.body = body === undefined ? "" : JSON.stringify(body);
  }
  const r = await fetch(`${API}${path}`, init);
  if (r.status === 204 || r.status === 202) return { status: r.status, data: null };
  const text = await r.text().catch(() => "");
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  return { status: r.status, data };
}

// Why Spotify refuses a player command (403), by the `reason` it sends, in words that say what to do.
const REFUSED = {
  PREMIUM_REQUIRED: "Spotify Premium is needed to control playback from here.",
  VOLUME_CONTROL_DISALLOW: "This device's volume can't be changed from here. Use the device itself.",
  DEVICE_NOT_CONTROLLABLE: "This device can't be controlled remotely. Pick another one in Devices.",
  REMOTE_CONTROL_DISALLOW: "This device doesn't allow remote control. Pick another one in Devices.",
  NO_PREV_TRACK: "There is no previous track.",
  NO_NEXT_TRACK: "There is no next track.",
  NOT_PLAYING_LOCALLY: "Nothing is playing on this device.",
  NOT_PLAYING_TRACK: "No track is playing.",
  NOT_PLAYING_CONTEXT: "Nothing is playing to skip through.",
  ENDLESS_CONTEXT: "This playlist can't be skipped that way.",
  CONTEXT_DISALLOW: "Spotify doesn't allow that in this playlist.",
  RATE_LIMITED: "Spotify says slow down. Try again in a moment.",
  UNKNOWN: "Spotify didn't allow that right now (an ad, a restricted device or a track that can't be skipped). Try again in a moment.",
};
// Refusals that only mean "it already is that way": not an error to show.
export const HARMLESS = new Set(["ALREADY_PAUSED", "ALREADY_PLAYING", "NOT_PAUSED"]);
export const isHarmless = ({ status, data }) => status === 403 && HARMLESS.has(data?.error?.reason);

export const errorOf = ({ status, data }) =>
  data?.error?.reason === "NO_ACTIVE_DEVICE" || status === 404 ? "No active Spotify device. Open Spotify somewhere, or pick a device."
    : status === 403 ? (REFUSED[data?.error?.reason] || (/restriction violated/i.test(data?.error?.message ?? "") ? REFUSED.UNKNOWN : data?.error?.message) || "Spotify refused this (Premium needed for controls).")
      : status === 429 ? "Spotify says slow down. Try again in a moment."
        : data?.error?.message || `Spotify said ${status}`;

// Album art goes to disk (curl), one file per image. Returns the path image() wants: relative to the Herdr home.
export async function artFile(url) {
  if (!url) return null;
  const id = url.split("/").pop();
  const path = `${dir()}/art/${id}.jpg`;
  const have = await fs.exists(path).catch(() => false);
  const rel = `data/adam-spotify/art/${id}.jpg`;
  if (have) return rel;
  await fs.mkdir(`${dir()}/art`, { recursive: true });
  const r = await exec("curl.exe", ["-sS", "-L", "-o", path, url], { timeout: 15000 }).catch(() => ({ code: 1 }));
  return r.code === 0 ? rel : null;
}
