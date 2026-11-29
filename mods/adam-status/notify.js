// ADAM: Herdr-style toasts while the Herdr window is hidden or minimized. Herdr's own toast is
// drawn inside the window, so with the window away nothing shows; this opens the same look in a
// small window of its own when an agent needs you or finishes. Herdr keeps playing its sounds;
// this only adds the picture. The window belongs to toast-host.ps1, a process kept running (its
// start-up took 2-3 s): a toast is a request file in data/adam-toast/, shown within ~0.1 s.
import { agents, spaces, playSound, focused, window, theme, exec, appHome, checking, shared, setShared, readTextFile, writeTextFile } from "herdr";
import { focusing } from "./pomo-state.js";

let started = false;
const last = new Map();

// A theme color as #rrggbb: one with an alpha (#rrggbbaa) is blended over `under`, not just cut,
// since cutting a see-through border gives a solid light line.
const hex = (c, under = "#1e1e2e") => {
  const s = String(c ?? "");
  if (s.length !== 9) return s.slice(0, 7);
  const a = parseInt(s.slice(7, 9), 16) / 255;
  const mix = (i) => Math.round(parseInt(s.slice(i, i + 2), 16) * a + parseInt(under.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, "0");
  return `#${mix(1)}${mix(3)}${mix(5)}`;
};

const TOAST_DIR = () => `${appHome()}/data/adam-toast`;
let hostAsked = 0;

// Starts the host unless its heartbeat file is fresh.
async function ensureHost() {
  if (checking()) return;
  const alive = Number(await readTextFile(`${TOAST_DIR()}/alive`).catch(() => null)) || 0;
  if (Date.now() - alive < 4000 || Date.now() - hostAsked < 8000) return;
  hostAsked = Date.now();
  exec("pwsh", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-File", `${appHome()}/mods/adam-status/toast-host.ps1`], { timeout: 600000 }).catch(() => {});
}

// The toast; also used by the Pomodoro engine for the end of a phase.
export function outsideToast({ title, body, dot, pane, icon, tint, go }) {
  const t = theme();
  ensureHost();
  const request = { title, body: body ?? "", dot: hex(dot ?? t.done), bg: hex(t.popover), border: hex(t.border, hex(t.popover)), fg: hex(t.foreground, hex(t.popover)), muted: hex(t.muted, hex(t.popover)), pane: pane ?? "", icon: icon ?? "", tint: Boolean(tint), go: go ?? null };
  writeTextFile(`${TOAST_DIR()}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.json`, JSON.stringify(request), null).catch(() => {});
}

function show(a) {
  // The in-window toast (mods/adam-toast) already sent this one: not twice.
  if (Date.now() - (Number(shared("adam.bridge-toast-at")) || 0) < 3000) return;
  setShared("adam.outside-toast-at", Date.now());
  const t = theme();
  const space = spaces().find((s) => s.id === a.space);
  const blocked = a.status === "blocked";
  outsideToast({
    title: ((shared("adam.sessions") ?? {})[a.address]?.name || (shared("adam.sessions") ?? {})[a.address]?.title || a.tab_name || a.program?.name || "Agent"),
    body: space?.name ?? "",
    go: { space: a.space, tab: a.tab, pane: a.pane },
    dot: blocked ? t.blocked : t.done,
    pane: a.pane,
    // The agent's own icon (an SVG in the Herdr home), drawn by toast-host.ps1.
    icon: a.program?.icon ? `${appHome()}/${a.program.icon}`.split("\\").join("/") : "",
    tint: a.program?.tint,
  });
}

// Herdr's own attention sound (its settings pick the file); not when sounds are switched off.
async function beep(kind) {
  const settings = JSON.parse((await readTextFile(`${appHome()}/settings.json`).catch(() => "{}")) || "{}");
  if (settings.sounds?.enabled === false) return;
  playSound(kind);
}

function tick() {
  // Not in use = hidden, minimized, or simply not the focused window.
  const w = window();
  const hidden = w && (w.visible === false || w.active === false) && (shared("adam.outside-toasts") ?? true) !== false;
  const seen = new Set();
  for (const a of agents()) {
    seen.add(a.address);
    const was = last.get(a.address);
    last.set(a.address, a.status);
    if (was === undefined || was === a.status) continue;
    // Quiet during a focus round (the break summary lists what finished).
    if (hidden && !focusing() && (a.status === "blocked" || a.status === "done")) show(a);
    // Herdr stays silent when you are looking at that very terminal; the sound is still wanted.
    // While you look at it "done" turns to idle at once, so working -> idle counts as done too.
    else if (w?.visible !== false && w?.active !== false && (a.status === "blocked" || a.status === "done" || (was === "working" && a.status === "idle")) && (a.focused || focused()?.pane === a.pane)) beep(a.status === "blocked" ? "blocked" : "done");
  }
  for (const k of [...last.keys()]) if (!seen.has(k)) last.delete(k);
}

export function startOutsideToasts(cx) {
  if (started || checking()) return;
  started = true;
  for (const a of agents()) last.set(a.address, a.status);
  ensureHost();
  cx.timer.every(250, () => tick()); // quick, so a toast follows Herdr's sound at once
  cx.timer.every(5000, () => ensureHost());
}
