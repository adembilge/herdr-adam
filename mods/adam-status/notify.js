// ADAM: Herdr-style toasts while the Herdr window is hidden or minimized. Herdr's own toast is
// drawn inside the window, so with the window away nothing shows; this opens the same look in a
// small window of its own when an agent needs you or finishes. Herdr keeps playing its sounds;
// this only adds the picture. The window belongs to toast-host.ps1, a process kept running (its
// start-up took 2-3 s): a toast is a request file in data/adam-toast/, shown within ~0.1 s.
import { agents, spaces, window, theme, exec, appHome, checking, shared, readTextFile, writeTextFile } from "herdr";
import { focusing } from "./pomo-state.js";

let started = false;
const last = new Map();

const hex = (c) => String(c ?? "").slice(0, 7);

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
export function outsideToast({ title, body, dot, pane, icon, tint }) {
  const t = theme();
  ensureHost();
  const request = { title, body: body ?? "", dot: hex(dot ?? t.done), bg: hex(t.popover), border: hex(t.border), fg: hex(t.foreground), muted: hex(t.muted), pane: pane ?? "", icon: icon ?? "", tint: Boolean(tint) };
  writeTextFile(`${TOAST_DIR()}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.json`, JSON.stringify(request), null).catch(() => {});
}

function show(a) {
  const t = theme();
  const space = spaces().find((s) => s.id === a.space);
  const blocked = a.status === "blocked";
  outsideToast({
    title: a.tab_name || a.program?.name || "Agent",
    body: `${blocked ? "Needs you" : "Finished"}${space?.name ? ` · ${space.name}` : ""}`,
    dot: blocked ? t.blocked : t.done,
    pane: a.pane,
    // The agent's own icon (an SVG in the Herdr home), drawn by toast-host.ps1.
    icon: a.program?.icon ? `${appHome()}/${a.program.icon}`.split("\\").join("/") : "",
    tint: a.program?.tint,
  });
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
