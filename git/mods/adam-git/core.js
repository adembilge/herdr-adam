// ADAM Git: running git and gh, and reading what they print. Nothing here draws.
import { exec, focused, spaces } from "herdr";

const fail = (e) => ({ code: -1, stdout: "", stderr: String(e?.message ?? e) });
export const sh = (cmd, args, cwd, timeout = 30000) => exec(cmd, args, { cwd, timeout }).catch(fail);
export const git = (cwd, ...args) => sh("git", ["-c", "core.quotepath=false", ...args], cwd);
export const gh = (cwd, ...args) => sh("gh", args, cwd, 60000);
export const failure = (r) => (String(r?.stderr || r?.stdout || "").trim().split("\n").slice(-3).join(" ").slice(0, 240) || `exit ${r?.code}`);

// The folder to look at: where the focused terminal is, else the shown space's folder.
export function wantedDirs() {
  const out = [];
  const f = focused();
  if (f?.cwd) out.push(f.cwd);
  const space = spaces().find((s) => s.active);
  if (space?.folder) out.push(space.folder);
  return out;
}
export async function repoRoot(dirs) {
  for (const dir of dirs) {
    const r = await git(dir, "rev-parse", "--show-toplevel");
    if (r.code === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

// "owner/repo" from a GitHub remote URL, or "".
export function slugOf(url) {
  const m = String(url ?? "").trim().match(/github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?$/);
  return m ? `${m[1]}/${m[2]}` : "";
}

// ---- time ----
export function ago(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "";
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return "now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h`;
  const d = Math.round(h / 24);
  return d < 60 ? `${d}d` : `${Math.round(d / 30)}mo`;
}

// ---- git status ----
// `git status --porcelain=v1 -b -z`: a "## branch" header, then "XY path" entries (a rename carries its old path next).
export function parseStatus(text) {
  const parts = text.split("\0").filter((x, i) => x !== "" || i === 0);
  const out = { branch: "", upstream: "", ahead: 0, behind: 0, staged: [], unstaged: [], untracked: [], conflicts: [] };
  const head = (parts.shift() ?? "").replace(/^## /, "");
  const track = head.match(/\[(.*)\]$/);
  const names = head.replace(/ \[.*\]$/, "");
  if (track) {
    out.ahead = Number(track[1].match(/ahead (\d+)/)?.[1] ?? 0);
    out.behind = Number(track[1].match(/behind (\d+)/)?.[1] ?? 0);
  }
  if (names.startsWith("No commits yet on ")) out.branch = names.slice(18);
  else if (names.startsWith("HEAD (no branch)")) out.branch = "HEAD (detached)";
  else {
    const [local, remote] = names.split("...");
    out.branch = local;
    out.upstream = remote ?? "";
  }
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i];
    if (entry.length < 4) continue;
    const x = entry[0], y = entry[1], path = entry.slice(3);
    if (x === "R" || x === "C" || y === "R" || y === "C") i++; // skip the old path
    if (x === "?" && y === "?") out.untracked.push({ path, code: "?" });
    else if (x === "U" || y === "U" || (x === "A" && y === "A") || (x === "D" && y === "D")) out.conflicts.push({ path, code: "!" });
    else {
      if (x !== " ") out.staged.push({ path, code: x });
      if (y !== " ") out.unstaged.push({ path, code: y });
    }
  }
  return out;
}

// ---- git log / refs ----
export function parseLog(text) {
  return text.split("\x1e").map((r) => r.trim()).filter(Boolean).map((r) => {
    const [hash, short, author, when, subject, refs] = r.split("\x1f");
    return { hash, short, author, when, subject, refs: (refs ?? "").split(", ").filter(Boolean) };
  });
}
export function parseBranches(text) {
  const rows = text.split("\n").filter(Boolean).map((line) => {
    const [full, name, head, upstream, track, when, subject, sha] = line.split("\x1f");
    return {
      full, name, current: head === "*", upstream, when, subject, sha,
      remote: full.startsWith("refs/remotes/"),
      ahead: Number(track?.match(/ahead (\d+)/)?.[1] ?? 0),
      behind: Number(track?.match(/behind (\d+)/)?.[1] ?? 0),
      gone: /gone/.test(track ?? ""),
    };
  });
  return rows.filter((b) => !b.full.endsWith("/HEAD"));
}
export function parseStash(text) {
  return text.split("\n").filter(Boolean).map((line) => {
    const [ref, subject, when] = line.split("\x1f");
    return { ref, subject, when };
  });
}
export function parseTags(text) {
  return text.split("\n").filter(Boolean).map((line) => {
    const [name, kind, when, subject, short] = line.split("\x1f");
    return { name, annotated: kind === "tag", when, subject, short };
  });
}

// ---- pull requests: how its checks add up ----
export function checksOf(pr) {
  const list = pr.statusCheckRollup ?? [];
  if (!list.length) return "none";
  let pending = false;
  for (const c of list) {
    const state = (c.conclusion || c.state || "").toUpperCase();
    const status = (c.status || "").toUpperCase();
    if (["FAILURE", "ERROR", "TIMED_OUT", "STARTUP_FAILURE", "ACTION_REQUIRED"].includes(state)) return "fail";
    if ((status && status !== "COMPLETED") || state === "PENDING" || state === "") pending = true;
  }
  return pending ? "pending" : "pass";
}
export function runState(run) {
  if (run.status !== "completed") return run.status === "queued" || run.status === "waiting" || run.status === "pending" ? "queued" : "running";
  return run.conclusion === "success" ? "pass" : run.conclusion === "cancelled" || run.conclusion === "skipped" ? "skip" : run.conclusion === "neutral" ? "skip" : "fail";
}

// ---- diffs: split into typed lines ----
export function diffLines(text, limit = 2500) {
  const lines = text.split("\n");
  const cut = lines.length > limit;
  return {
    cut,
    total: lines.length,
    lines: lines.slice(0, limit).map((l) => {
      let kind = "ctx";
      if (l.startsWith("@@")) kind = "hunk";
      else if (l.startsWith("+++") || l.startsWith("---") || l.startsWith("diff ") || l.startsWith("index ") || l.startsWith("commit ") || l.startsWith("new file") || l.startsWith("deleted file") || l.startsWith("similarity") || l.startsWith("rename ")) kind = "meta";
      else if (l.startsWith("+")) kind = "add";
      else if (l.startsWith("-")) kind = "del";
      return { kind, text: l.length > 400 ? `${l.slice(0, 400)}…` : l };
    }),
  };
}
export function plainLines(text, limit = 1500) {
  const all = text.replace(/\x1b\[[0-9;]*m/g, "").split("\n");
  const cut = all.length > limit;
  const lines = (cut ? all.slice(-limit) : all).map((l) => ({ kind: /error|fail|✗|X /i.test(l) ? "del" : "ctx", text: l.length > 400 ? `${l.slice(0, 400)}…` : l }));
  return { cut, total: all.length, lines, tail: cut };
}

// `git worktree list --porcelain`: [{ path, branch }] (branch without refs/heads/, "" when detached).
export function parseWorktrees(text) {
  const out = [];
  let cur = null;
  for (const line of text.split(String.fromCharCode(10))) {
    if (line.startsWith("worktree ")) { cur = { path: line.slice(9).trim(), branch: "" }; out.push(cur); }
    else if (line.startsWith("branch ") && cur) cur.branch = line.slice(7).trim().replace("refs/heads/", "");
  }
  return out;
}
