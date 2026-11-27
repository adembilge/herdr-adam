// ADAM Pomodoro: the shared keys and what the engine (pomodoro.js), the toasts (notify.js) and
// the panel (mods/adam-pomodoro, which keeps a copy of these few lines) all read.
import { shared } from "herdr";

export const KEY = {
  state: "adam.pomodoro.state", // { phase, status, endsAt | remaining, round }
  settings: "adam.pomodoro.settings",
  stats: "adam.pomodoro.stats", // { days: { "YYYY-MM-DD": { rounds, focusMs, spaces: { id: { name, ms } } } } }
  cmd: "adam.pomodoro.cmd", // the panel's request: { id, name, value }
  tip: "adam.pomodoro.tip", // the break's suggestion: { title, text }
  muted: "adam.pomodoro.muted", // true while Herdr's own sounds are off because of a focus round
};

export const DEFAULTS = { focus: 25, short: 5, long: 15, rounds: 4, mute: true };

export const settings = () => ({ ...DEFAULTS, ...(shared(KEY.settings) ?? {}) });
export const lengthMs = (phase) => settings()[phase] * 60000;
export const focusing = () => {
  const s = shared(KEY.state);
  return s?.phase === "focus" && s?.status === "running" && settings().mute !== false;
};
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
