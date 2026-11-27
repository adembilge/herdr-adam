// ADAM: Herdr-style toasts while the Herdr window is hidden or minimized. Herdr's own toast is
// drawn inside the window, so with the window away nothing shows; this opens the same look in a
// small window of its own (toast.ps1) when an agent needs you or finishes. Herdr keeps playing
// its sounds; this only adds the picture.
import { agents, spaces, window, theme, exec, appHome, checking, shared } from "herdr";
import { focusing } from "./pomo-state.js";

let started = false;
const last = new Map();

const hex = (c) => String(c ?? "").slice(0, 7);

// The toast window itself; also used by the Pomodoro engine for the end of a phase.
export function outsideToast({ title, body, dot, pane }) {
  const t = theme();
  exec("pwsh", [
    "-NoProfile", "-NonInteractive", "-File", `${appHome()}/mods/adam-status/toast.ps1`,
    "-Title", title, "-Body", body ?? "", "-Dot", hex(dot ?? t.done),
    "-Bg", hex(t.popover), "-Border", hex(t.border), "-Fg", hex(t.foreground), "-Muted", hex(t.muted),
    "-Pane", pane ?? "",
  ], { timeout: 30000 }).catch(() => {});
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
  cx.timer.every(1000, () => tick());
}
