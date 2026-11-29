// ADAM Git: the repositories near a folder, for the header's repository list: ones inside it (nested, submodules,
// up to five folders down), and the ones it is itself inside of. Folders of installed packages and uploads, and a home
// folder, are not looked into.
import * as fs from "fs/promises";
import { home } from "herdr";

const SKIP = new Set(["node_modules", "vendor", ".venv", "venv", "target", "uploads", "dist", "build", ".cache", ".git", "__pycache__"]);
const MAX_DEPTH = 5;
const MAX_FOUND = 40;
const MAX_VISITED = 1500;

const slash = (p) => String(p ?? "").split(String.fromCharCode(92)).join("/").replace(/\/+$/, "");
const hasGit = async (dir) => { try { await fs.stat(`${dir}/.git`); return true; } catch { return false; } };
const baseName = (p) => slash(p).split("/").pop();

// Repositories inside `dir` (not `dir` itself).
export async function reposInside(dir) {
  const found = [];
  let visited = 0;
  const walk = async (path, depth) => {
    if (depth > MAX_DEPTH || found.length >= MAX_FOUND || visited++ > MAX_VISITED) return;
    let entries = [];
    try { entries = await fs.readdir(path, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (!e.isDirectory() || SKIP.has(e.name)) continue;
      const child = `${path}/${e.name}`;
      if (await hasGit(child)) found.push(child);
      await walk(child, depth + 1);
    }
  };
  if (slash(dir) === slash(home())) return [];
  await walk(slash(dir), 1);
  return found;
}

// The repositories above `dir`.
export async function reposAbove(dir) {
  const out = [];
  let path = slash(dir);
  for (let i = 0; i < 8; i++) {
    const cut = path.lastIndexOf("/");
    if (cut <= 2) break;
    path = path.slice(0, cut);
    if (await hasGit(path)) out.push(path);
  }
  return out;
}

// Everything the header should list for a repository at `root`: itself first.
export async function nearbyRepos(root) {
  const [inside, above] = await Promise.all([reposInside(root), reposAbove(root)]);
  const rel = (p) => (slash(p).startsWith(`${slash(root)}/`) ? slash(p).slice(slash(root).length + 1) : p);
  return [{ path: slash(root), name: baseName(root), rel: "" }]
    .concat(inside.map((p) => ({ path: p, name: baseName(p), rel: rel(p) })))
    .concat(above.map((p) => ({ path: p, name: baseName(p), rel: "parent" })));
}
