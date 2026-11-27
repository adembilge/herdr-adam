// ADAM: what each Claude Code agent is on. A background reader (sessions.ps1, every few seconds)
// matches live Claude sessions to the agents Herdr lists and shares, per agent address:
//   { title, name, prompt, task }  under shared("adam.sessions")
// The sidebar shows `task` while an agent works and its last `prompt` otherwise; the tab bar
// names agent tabs after `title`.
import { exec, appHome, agents, panes, terminals, setShared, shared, checking } from "herdr";

export const SESSIONS_KEY = "adam.sessions";
const EVERY_MS = 5000;
let started = false;
let busy = false;

const norm = (p) => String(p ?? "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
const isClaude = (a) => a.program?.key === "claude" || a.app === "claude-code";
const isCursor = (a) => a.program?.key === "cursor" || a.app === "cursor-agent";

// A Cursor agent takes the title of its chat: the chat in its folder updated last. When two
// Cursor agents share a folder there is no telling which chat is whose, so neither is named.
function matchCursor(list, chats) {
  const out = {};
  const cwdOf = (a) => norm(panes().find((p) => p.pane === a.pane)?.cwd);
  for (const a of list) {
    const cwd = cwdOf(a);
    if (!cwd || list.filter((b) => cwdOf(b) === cwd).length > 1) continue;
    const mine = chats.filter((c) => norm(c.cwd) === cwd).sort((x, y) => (y.updatedAt ?? 0) - (x.updatedAt ?? 0));
    if (mine[0]) out[a.address] = { title: mine[0].title, name: null, prompt: null, task: null };
  }
  return out;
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
        next = { ...next, ...matchCursor(cursors, Array.isArray(parsed) ? parsed : [parsed]) };
      }
    }
    if (JSON.stringify(next) !== JSON.stringify(shared(SESSIONS_KEY) ?? {})) setShared(SESSIONS_KEY, next);
  } catch {
    /* No pwsh or a session file mid-write: try again on the next tick. */
  } finally {
    busy = false;
  }
}

export function startSessionReader(cx) {
  if (started || checking()) return;
  started = true;
  poll();
  cx.timer.every(EVERY_MS, () => poll());
}
