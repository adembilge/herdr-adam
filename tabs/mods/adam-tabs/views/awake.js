// ADAM keep-awake: a toolbar button ("awake" action) that keeps the computer from sleeping and the screen
// from turning off, using Windows' own power settings and nothing running in the background. On: the
// four timeouts ("Sleep after" and "Turn off the screen after", on mains and on battery) are set to
// never, after the person's own values are saved. Off: those values are put back.
// State: shared("adam.awake"); the saved values are data/adam-awake/power.json (present while it's on).
import { exec, appHome, shared, setShared, checking, readTextFile } from "herdr";
import * as fs from "fs/promises";

const DIR = () => `${appHome()}/data/adam-awake`.split("\\").join("/");
const SAVED = () => `${DIR()}/power.json`;

// `powercfg /change <key> <minutes>`: the key, and where its value is read from (0 minutes = never).
const SETTINGS = [
  { key: "standby-timeout-ac", sub: "SUB_SLEEP", set: "STANDBYIDLE", side: "ac" },
  { key: "standby-timeout-dc", sub: "SUB_SLEEP", set: "STANDBYIDLE", side: "dc" },
  { key: "monitor-timeout-ac", sub: "SUB_VIDEO", set: "VIDEOIDLE", side: "ac" },
  { key: "monitor-timeout-dc", sub: "SUB_VIDEO", set: "VIDEOIDLE", side: "dc" },
];

// A setting's two values in seconds, { ac, dc }. The last two hex numbers powercfg prints are the
// current ones (before them come the limits), whatever language Windows speaks.
async function readTimes(sub, set) {
  const r = await exec("powercfg", ["/query", "SCHEME_CURRENT", sub, set]);
  const hex = String(r.stdout ?? "").match(/0x[0-9a-fA-F]+/g) ?? [];
  if (r.code !== 0 || hex.length < 2) throw new Error(`Couldn't read the power setting ${set}`);
  return { ac: parseInt(hex[hex.length - 2], 16), dc: parseInt(hex[hex.length - 1], 16) };
}

async function change(key, minutes) {
  const r = await exec("powercfg", ["/change", key, String(minutes)]);
  if (r.code !== 0) throw new Error(`powercfg refused ${key}: ${String(r.stderr || r.stdout).trim()}`);
}

// Saves the person's values (once: if a save is already there, it holds the real originals), then sets never.
async function holdAwake() {
  if (!(await fs.exists(SAVED()))) {
    const times = { SUB_SLEEP: await readTimes("SUB_SLEEP", "STANDBYIDLE"), SUB_VIDEO: await readTimes("SUB_VIDEO", "VIDEOIDLE") };
    const saved = {};
    for (const s of SETTINGS) saved[s.key] = Math.ceil(times[s.sub][s.side] / 60);
    await fs.mkdir(DIR(), { recursive: true });
    await fs.writeFile(SAVED(), JSON.stringify(saved));
  }
  for (const s of SETTINGS) await change(s.key, 0);
}

// Puts the saved values back and removes the save.
async function releaseAwake() {
  const text = await readTextFile(SAVED()).catch(() => null);
  if (!text) return;
  const saved = JSON.parse(text);
  for (const s of SETTINGS) if (Number.isInteger(saved[s.key])) await change(s.key, saved[s.key]);
  await fs.unlink(SAVED()).catch(() => {});
}

export const awakeMethods = {
  // The button was pressed.
  async toggleAwake() {
    if (checking() || this.awakeBusy) return;
    this.awakeBusy = true;
    try {
      if (shared("adam.awake") === true) {
        await releaseAwake();
        setShared("adam.awake", false);
      } else {
        await holdAwake();
        setShared("adam.awake", true);
      }
    } catch (e) {
      // Half done: put back what was saved, and show it as off.
      await releaseAwake().catch(() => {});
      setShared("adam.awake", false);
    }
    this.awakeBusy = false;
  },
};
