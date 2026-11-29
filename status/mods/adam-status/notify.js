// ADAM: a Windows notification while the Herdr window is hidden or minimized. Herdr's own toast is drawn inside
// the window, so with the window away nothing shows; this sends one through Windows when an agent needs you or
// finishes. Herdr keeps playing its sounds; this only adds the picture.
import { agents, spaces, playSound, focused, window, exec, appHome, checking, shared, setShared, readTextFile } from "herdr";
import { focusing } from "./pomo-state.js";

let started = false;
const last = new Map();

// A notification is one Windows toast, made by win-toast.ps1 and then gone: nothing stays running. Pressing it opens
// an adam-herdr: link that toast-go.ps1 answers (Herdr comes forward and goes to the agent). Herdr plays its own sound.
const WIN_TOAST = () => `${appHome()}/mods/adam-status/win-toast.ps1`;
function launchLink({ go, pane, action }) {
  const enc = encodeURIComponent;
  if (go) return `adam-herdr://go?space=${enc(go.space ?? "")}&tab=${enc(go.tab ?? "")}&pane=${enc(go.pane ?? "")}`;
  if (action?.name) return `adam-herdr://do?name=${enc(action.name)}&args=${enc(JSON.stringify(action.args ?? {}))}`;
  if (pane) return `adam-herdr://go?pane=${enc(pane)}`;
  return "adam-herdr://go";
}
function windowsToast({ title, body, detail, pane, icon, tint, go, action }) {
  const args = ["-STA", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-File", WIN_TOAST(), "-Title", String(title ?? "Herdr")];
  if (body) args.push("-Body", String(body));
  if (detail) args.push("-Detail", String(detail));
  if (icon) args.push("-Icon", String(icon));
  if (tint) args.push("-Tint");
  args.push("-Launch", launchLink({ go, pane, action }), "-Tag", String(go?.pane ?? pane ?? title ?? "herdr"));
  exec("powershell.exe", args, { timeout: 20000 }).catch(() => {});
}

// The notification; also used by the Pomodoro engine for the end of a phase.
export function outsideToast({ title, body, detail, pane, icon, tint, go, action }) {
  windowsToast({ title, body, detail, pane, icon, tint, go, action });
}

function show(a) {
  // The in-window toast (mods/adam-toast) already sent this one: not twice.
  if (Date.now() - (Number(shared("adam.bridge-toast-at")) || 0) < 3000) return;
  setShared("adam.outside-toast-at", Date.now());
  const space = spaces().find((s) => s.id === a.space);
  const blocked = a.status === "blocked";
  outsideToast({
    title: ((shared("adam.sessions") ?? {})[a.address]?.name || (shared("adam.sessions") ?? {})[a.address]?.title || a.tab_name || a.program?.name || "Agent"),
    body: space?.name ?? "",
    detail: blocked ? "Needs you" : "Finished",
    go: { space: a.space, tab: a.tab, pane: a.pane },
    pane: a.pane,
    // The agent's own icon (an SVG in the Herdr home), drawn once into a PNG by win-toast.ps1.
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
  cx.timer.every(250, () => tick()); // quick, so a notification follows Herdr's sound at once
}
