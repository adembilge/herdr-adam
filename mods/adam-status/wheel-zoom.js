// ADAM: keeps wheel-zoom.ps1 running (Ctrl + mouse wheel resizes the terminals' text while Herdr is in
// front) and tells it whether the setting is on. Windows only; the process is started the way the toast
// host is: unless its heartbeat file is fresh.
import { exec, appHome, checking, shared, readTextFile, writeTextFile, window } from "herdr";

const DIR = () => `${appHome()}/data/adam-zoom`.split("\\").join("/");
let asked = 0;

async function ensureHost() {
  const alive = Number(await readTextFile(`${DIR()}/alive`).catch(() => null)) || 0;
  if (Date.now() - alive < 4000 || Date.now() - asked < 8000) return;
  asked = Date.now();
  exec("pwsh", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-File", `${appHome()}/mods/adam-status/wheel-zoom.ps1`], { timeout: 600000 }).catch(() => {});
}

// The setting as a file the process can read: 1 on (the default), 0 off.
async function syncEnabled() {
  const file = `${DIR()}/enabled`;
  const want = shared("adam.wheel-zoom") === false ? "0" : "1";
  const now = await readTextFile(file).catch(() => null);
  if (now === want) return;
  await writeTextFile(file, want, now).catch(() => {}); // no folder yet: the process makes it, and this tries again
}

export function startWheelZoom(cx) {
  if (checking() || window()?.platform !== "windows") return;
  const tick = () => {
    ensureHost();
    syncEnabled();
  };
  tick();
  cx.timer.every(5000, tick);
}
