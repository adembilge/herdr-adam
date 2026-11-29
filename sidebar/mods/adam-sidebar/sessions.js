// ADAM: what each Claude Code agent is on. A background reader (sessions.ps1, every few seconds)
// matches live Claude sessions to the agents Herdr lists and shares, per agent address:
//   { title, name, prompt, task }  under shared("adam.sessions")
// The sidebar shows `task` while an agent works and its last `prompt` otherwise; the tab bar
// names agent tabs after `title`.
import { exec, appHome, agents, panes, terminals, setShared, shared, checking, readTextFile } from "herdr";

export const SESSIONS_KEY = "adam.sessions";
// Each reading starts PowerShell (about a second of CPU), so it runs only when there is something to learn:
// every 5 s while an agent works (its task changes), at once when an agent appears or changes state (a turn
// ends: new name and prompt), and once a minute otherwise.
// ADAM Settings (Sidebar tab) writes shared("adam.cfg")["adam-sidebar"]; read at each tick.
const cfgSeconds = (key, fallback) => {
  const v = shared("adam.cfg")?.["adam-sidebar"]?.[key];
  return (typeof v === "number" && v >= 1 ? v : fallback) * 1000;
};
const BUSY_MS = () => cfgSeconds("session_busy_seconds", 5);
const IDLE_MS = () => cfgSeconds("session_idle_seconds", 60);
const MIN_GAP_MS = 3000;
let started = false;
let busy = false;

const norm = (p) => String(p ?? "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
const isClaude = (a) => a.program?.key === "claude" || a.app === "claude-code";
const isCursor = (a) => a.program?.key === "cursor" || a.app === "cursor-agent";

// A Cursor agent takes the title of its chat: the chat in its folder updated last. When two
// Cursor agents share a folder there is no telling which chat is whose, so neither is named.
// chatIds: agent address -> the conversation id Cursor's hook last reported for it (exact).
function matchCursor(list, chats, chatIds = {}) {
  const out = {};
  const cwdOf = (a) => norm(panes().find((p) => p.pane === a.pane)?.cwd);
  for (const a of list) {
    const cwd = cwdOf(a);
    let chat = chatIds[a.address] ? chats.find((c) => c.id === chatIds[a.address]) : null;
    if (!chat && cwd && list.filter((b) => cwdOf(b) === cwd).length === 1) {
      chat = chats.filter((c) => norm(c.cwd) === cwd).sort((x, y) => (y.updatedAt ?? 0) - (x.updatedAt ?? 0))[0];
    }
    if (chat) out[a.address] = { title: chat.title, name: null, prompt: chat.prompt ?? null, task: null };
  }
  return out;
}

// The chat each Cursor agent is in, from adam-usage.js's file for its terminal.
async function chatIdsOf(list) {
  const ids = {};
  for (const a of list) {
    const text = await readTextFile(`${appHome()}/data/adam-cursor/${a.address}.json`).catch(() => null);
    try { if (text) ids[a.address] = JSON.parse(text).conversation_id; } catch { /* not written yet */ }
  }
  return ids;
}

// The agent's session name: the one it was given (/rename), else Claude's own title for it.
export function sessionName(a) {
  const info = (shared(SESSIONS_KEY) ?? {})[a.address];
  return info?.name || info?.title || null;
}

// What the sidebar writes under an agent's name.
export function sessionLine(a) {
  const info = (shared(SESSIONS_KEY) ?? {})[a.address];
  if (!info) return null;
  return (a.status === "working" ? (info.task ?? info.prompt) : info.prompt) ?? null;
}

// Pairs live sessions with agents: by the terminal's foreground process when Herdr tells it,
// else by folder (an agent whose status matches the session's wins, then the most recent).
function match(list, sessions) {
  const terms = terminals();
  const taken = new Set();
  const out = {};
  for (const a of list) {
    const pid = terms.find((t) => t.address === a.address)?.foreground?.pid;
    let hit = pid ? sessions.find((s) => s.pid === pid) : null;
    if (!hit) {
      const cwd = norm(panes().find((p) => p.pane === a.pane)?.cwd);
      const same = sessions.filter((s) => norm(s.cwd) === cwd && !taken.has(s.pid));
      hit = same.find((s) => s.status === a.status) ?? same.sort((x, y) => (y.updatedAt ?? 0) - (x.updatedAt ?? 0))[0];
    }
    if (!hit) continue;
    taken.add(hit.pid);
    out[a.address] = { title: hit.title ?? null, name: hit.name ?? null, prompt: hit.prompt ?? null, task: hit.task ?? null };
  }
  return out;
}

async function poll() {
  if (busy) return;
  const list = agents().filter(isClaude);
  const cursors = agents().filter(isCursor);
  if (!list.length && !cursors.length) return;
  busy = true;
  try {
    let next = {};
    if (list.length) {
      const r = await exec("pwsh", ["-NoProfile", "-NonInteractive", "-File", `${appHome()}/mods/adam-sidebar/sessions.ps1`], { timeout: 20000 });
      if (r.code === 0 && r.stdout?.trim()) {
        const parsed = JSON.parse(r.stdout);
        next = match(list, Array.isArray(parsed) ? parsed : [parsed]);
      }
    }
    if (cursors.length) {
      const r = await exec("pwsh", ["-NoProfile", "-NonInteractive", "-File", `${appHome()}/mods/adam-sidebar/cursor-sessions.ps1`], { timeout: 20000 });
      if (r.code === 0 && r.stdout?.trim()) {
        const parsed = JSON.parse(r.stdout);
        next = { ...next, ...matchCursor(cursors, Array.isArray(parsed) ? parsed : [parsed], await chatIdsOf(cursors)) };
      }
    }
    if (JSON.stringify(next) !== JSON.stringify(shared(SESSIONS_KEY) ?? {})) setShared(SESSIONS_KEY, next);
  } catch {
    /* No pwsh or a session file mid-write: try again on the next tick. */
  } finally {
    busy = false;
  }
}

let lastRun = 0;
let lastSignature = "";

export function startSessionReader(cx) {
  if (started || checking()) return;
  started = true;
  const tick = () => {
    const mine = agents().filter((a) => isClaude(a) || isCursor(a));
    if (!mine.length) { lastSignature = ""; return; }
    const signature = mine.map((a) => `${a.address}|${a.status}`).join("\n");
    const age = Date.now() - lastRun;
    const working = mine.some((a) => a.status === "working");
    if (age < MIN_GAP_MS) return;
    if (signature !== lastSignature || age > (working ? BUSY_MS() : IDLE_MS())) {
      lastSignature = signature;
      lastRun = Date.now();
      poll();
    }
  };
  tick();
  cx.timer.every(1000, tick);
}
