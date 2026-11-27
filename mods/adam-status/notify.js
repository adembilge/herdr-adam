// ADAM: Herdr-style toasts while the Herdr window is hidden or minimized. Herdr's own toast is
// drawn inside the window, so with the window away nothing shows; this opens the same look in a
// small window of its own (toast.ps1) when an agent needs you or finishes. Herdr keeps playing
// its sounds; this only adds the picture.
import { agents, spaces, window, theme, exec, appHome, checking, shared } from "herdr";

let started = false;
const last = new Map();

const hex = (c) => String(c ?? "").slice(0, 7);

function show(a) {
  const t = theme();
  const space = spaces().find((s) => s.id === a.space);
  const name = a.tab_name || a.program?.name || "Agent";
  const blocked = a.status === "blocked";
  const body = `${blocked ? "Needs you" : "Finished"}${space?.name ? ` · ${space.name}` : ""}`;
  exec("pwsh", [
    "-NoProfile", "-NonInteractive", "-File", `${appHome()}/mods/adam-status/toast.ps1`,
    "-Title", name, "-Body", body, "-Dot", hex(blocked ? t.blocked : t.done),
    "-Bg", hex(t.popover), "-Border", hex(t.border), "-Fg", hex(t.foreground), "-Muted", hex(t.muted),
    "-Pane", a.pane ?? "",
  ], { timeout: 30000 }).catch(() => {});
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
    if (hidden && (a.status === "blocked" || a.status === "done")) show(a);
  }
  for (const k of [...last.keys()]) if (!seen.has(k)) last.delete(k);
}

export function startOutsideToasts(cx) {
  if (started || checking()) return;
  started = true;
  for (const a of agents()) last.set(a.address, a.status);
  cx.timer.every(1000, () => tick());
}
