// ADAM Pomodoro engine. Runs inside the always-shown status bar mod so the clock keeps going
// whether or not the panel is open. State lives in shared values (so it survives a restart: a
// running phase is an absolute end time). The panel only draws it and sends requests (KEY.cmd).
//
//   Focus -> short break (long after every `rounds` focus rounds). A break starts by itself, a
//   focus round waits for Start. At a phase's end Herdr's own sound plays and a toast shows.
//   While a focus round runs: our outside-window toasts stay quiet, and (setting) Herdr's own
//   sounds are switched off in settings.json, then back on.
//   Time of a focus round is counted per space (the one shown).
import { spaces, shared, setShared, playSound, notify, appHome, readTextFile, writeTextFile, checking, window } from "herdr";
import { KEY, settings, lengthMs, dayKey } from "./pomo-state.js";
import { outsideToast } from "./notify.js";

const TIPS = {
  short: [
    { title: "Stretch", text: "Roll your shoulders, stretch your neck and wrists, reach overhead for 30 seconds each." },
    { title: "Stand up", text: "Stand up, walk to a window, look far away. Sit again only when the timer ends." },
    { title: "Drink water", text: "Fill a glass and finish it. Your next focus round will thank you." },
    { title: "Breathwork", text: "Box breathing: in 4, hold 4, out 4, hold 4. Repeat six times." },
    { title: "Push-ups", text: "One set of push-ups, as many as feel good. Chest to the floor, slow on the way down." },
    { title: "Rest your eyes", text: "20-20-20: look at something 20 feet away for 20 seconds, then blink slowly ten times." },
    { title: "Foam roller", text: "Roll your calves, quads and upper back, 30 seconds a spot. Slow down where it feels tight." },
    { title: "Squats", text: "Fifteen bodyweight squats, knees over toes, then shake out your legs." },
  ],
  long: [
    { title: "Take a walk", text: "Leave the desk. Ten minutes outside beats any screen break." },
    { title: "Full stretch", text: "Hamstrings, hips, back, chest and shoulders: hold each for 30-45 seconds." },
    { title: "Breathwork", text: "Five minutes of slow breathing: in through the nose for 4, out through the mouth for 6." },
    { title: "Move and fuel", text: "Two sets of push-ups, a glass of water and a small snack." },
    { title: "Foam roller", text: "Five minutes: calves, quads, glutes, then upper back. Breathe out as you roll." },
    { title: "Stand and reset", text: "Tidy your desk, refill your water, stand up and rest your eyes away from every screen." },
  ],
};

let ctx = null;
let lastCmd = null;
let lastTick = Date.now();
let pendingMs = 0; // focus time not yet written to the stats
let pendingSpace = null; // { id, name } it belongs to
let lastFlush = Date.now();

const now = () => Date.now();
const state = () => shared(KEY.state) ?? { phase: "focus", status: "idle", remaining: lengthMs("focus"), round: 0 };
const put = (patch) => setShared(KEY.state, { ...state(), ...patch });
const isBreak = (p) => p === "short" || p === "long";

// Sound: Herdr's own sounds are switched off in settings.json for a focus round and back on.
async function setMuted(on) {
  if (checking()) return;
  const file = `${appHome()}/settings.json`;
  const text = await readTextFile(file).catch(() => null);
  if (text == null) return;
  let json;
  try { json = JSON.parse(text); } catch { return; }
  json.sounds = json.sounds ?? {};
  if (on) {
    if (shared(KEY.muted) || json.sounds.enabled === false) return; // already off: not ours to turn on later
    json.sounds.enabled = false;
    await writeTextFile(file, JSON.stringify(json, null, 2) + "\n", text).then(() => setShared(KEY.muted, true)).catch(() => {});
  } else {
    if (!shared(KEY.muted)) return;
    json.sounds.enabled = true;
    await writeTextFile(file, JSON.stringify(json, null, 2) + "\n", text).then(() => setShared(KEY.muted, false)).catch(() => {});
  }
}

function pickTip(phase) {
  const pool = TIPS[phase === "long" ? "long" : "short"];
  const prev = shared(KEY.tip)?.title;
  const options = pool.filter((t) => t.title !== prev);
  setShared(KEY.tip, options[Math.floor(Math.random() * options.length)] ?? pool[0]);
}

// Stats: focus time is gathered in memory and written every 15 s and at every change.
function flush() {
  lastFlush = now();
  if (pendingMs <= 0 && !flush.rounds) return;
  const stats = shared(KEY.stats) ?? { days: {} };
  const days = { ...stats.days };
  const key = dayKey();
  const day = { rounds: 0, focusMs: 0, spaces: {}, ...(days[key] ?? {}) };
  day.focusMs += pendingMs;
  day.rounds += flush.rounds ?? 0;
  if (pendingSpace && pendingMs > 0) {
    const was = day.spaces[pendingSpace.id] ?? { name: pendingSpace.name, ms: 0 };
    day.spaces = { ...day.spaces, [pendingSpace.id]: { name: pendingSpace.name, ms: was.ms + pendingMs } };
  }
  days[key] = day;
  for (const k of Object.keys(days)) if (k < dayKey(new Date(now() - 90 * 86400000))) delete days[k];
  pendingMs = 0;
  flush.rounds = 0;
  setShared(KEY.stats, { days });
}

function announce(title, body) {
  const win = window();
  if (win && (win.visible === false || win.active === false)) outsideToast({ title, body, dot: "#98ad8f" });
  else notify({ title, body, level: "info", timeout: 6000 });
}

function begin(phase, round) {
  const len = lengthMs(phase);
  setShared(KEY.state, { phase, status: "running", endsAt: now() + len, round });
  lastTick = now();
  if (phase === "focus") setMuted(settings().mute !== false);
  else {
    setMuted(false);
    pickTip(phase);
  }
}

function idle(phase, round) {
  setShared(KEY.state, { phase, status: "idle", remaining: lengthMs(phase), round });
  setMuted(false);
}

function next(afterFocus, round) {
  const nextBreak = round > 0 && round % settings().rounds === 0 ? "long" : "short";
  return afterFocus ? nextBreak : "focus";
}

function complete() {
  const s = state();
  if (s.phase === "focus") {
    flush.rounds = (flush.rounds ?? 0) + 1;
    flush();
    const round = (s.round ?? 0) + 1;
    const phase = next(true, round);
    setMuted(false).then(() => {
      playSound("done");
      announce("Focus round done", `${phase === "long" ? "Long" : "Short"} break: ${shared(KEY.tip)?.title ?? "rest"}`);
    });
    begin(phase, round);
  } else {
    playSound("done");
    announce("Break over", "Ready for the next focus round.");
    idle("focus", s.phase === "long" ? 0 : s.round);
  }
}

function command(c) {
  const s = state();
  const running = s.status === "running";
  switch (c.name) {
    case "start":
      if (s.status === "idle") begin(s.phase, s.round ?? 0);
      break;
    case "pause":
      if (running) {
        accrue();
        flush();
        put({ status: "paused", remaining: Math.max(0, s.endsAt - now()), endsAt: undefined });
        setMuted(false);
      }
      break;
    case "resume":
      if (s.status === "paused") {
        put({ status: "running", endsAt: now() + s.remaining, remaining: undefined });
        lastTick = now();
        if (s.phase === "focus") setMuted(settings().mute !== false);
      }
      break;
    case "skip":
      if (s.status === "idle" && s.phase === "focus") break;
      flush();
      if (s.phase === "focus") begin("short", s.round ?? 0); // skipped, so it does not count as a round
      else idle("focus", s.phase === "long" ? 0 : s.round);
      break;
    case "reset":
      flush();
      idle("focus", 0);
      break;
    case "phase":
      if (!running && s.status !== "paused" && ["focus", "short", "long"].includes(c.value)) idle(c.value, s.round ?? 0);
      break;
    case "tip":
      pickTip(s.phase);
      break;
    case "clear-stats":
      setShared(KEY.stats, { days: {} });
      break;
  }
}

function accrue() {
  const t = now();
  const s = state();
  if (s.phase === "focus" && s.status === "running") {
    const step = Math.min(t - lastTick, 2500);
    if (step > 0) {
      pendingMs += step;
      const active = spaces().find((x) => x.active);
      if (active) {
        if (pendingSpace && pendingSpace.id !== active.id) flush();
        pendingSpace = { id: active.id, name: active.name || active.id };
      }
    }
  }
  lastTick = t;
}

function tick() {
  const c = shared(KEY.cmd);
  if (c && c.id !== lastCmd) {
    lastCmd = c.id;
    command(c);
  }
  const s = state();
  if (s.status === "running") {
    accrue();
    if (now() >= s.endsAt) complete();

    if (now() - lastFlush > 15000) flush();
  } else {
    lastTick = now();
    // Idle shows the length that is set now.
    if (s.status === "idle" && s.remaining !== lengthMs(s.phase)) put({ remaining: lengthMs(s.phase) });
  }
}

export function startPomodoro(cx) {
  if (ctx || checking()) return;
  ctx = cx;
  lastCmd = shared(KEY.cmd)?.id ?? null; // a request from before this start is not run again
  // Sounds left off by a focus round that never got to end (Herdr closed): back on.
  const s = state();
  if (shared(KEY.muted) && !(s.status === "running" && s.phase === "focus")) setMuted(false);
  cx.timer.every(1000, () => tick());
}
