// ADAM Git: the commit graph. `parseGraphLog` reads `git log --topo-order` output; `layoutGraph` gives every commit a
// lane and says which lines to draw in its row: lanes passing through, the line down to its parent(s), merges in.
const RS = String.fromCharCode(30);
const US = String.fromCharCode(31);

export const GRAPH_FORMAT = ["%H", "%P", "%h", "%an", "%ar", "%s", "%D"].join("%x1f") + "%x1e";

export function parseGraphLog(text) {
  return text.split(RS).map((r) => r.trim()).filter(Boolean).map((r) => {
    const [hash, parents, short, author, when, subject, refs] = r.split(US);
    return { hash, parents: parents ? parents.split(" ") : [], short, author, when, subject, refs: parseRefs(refs ?? "") };
  });
}

// Decorations from `git log --decorate=full` ("HEAD -> refs/heads/main, refs/remotes/origin/main, tag: refs/tags/v1")
// as [{ kind: "head" | "detached" | "local" | "remote" | "tag", name, synced? }]. A local branch that sits where its remote
// branch is shows once, with `synced`.
function parseRefs(text) {
  const refs = [];
  for (const raw of text.split(", ").filter(Boolean)) {
    let name = raw, kind = "local";
    if (name === "HEAD") { refs.push({ kind: "detached", name: "HEAD" }); continue; }
    if (name.startsWith("HEAD -> ")) { name = name.slice(8); kind = "head"; }
    if (name.startsWith("tag: ")) { refs.push({ kind: "tag", name: name.slice(5).replace("refs/tags/", "") }); continue; }
    if (name.startsWith("refs/remotes/")) { kind = "remote"; name = name.slice(13); }
    else if (name.startsWith("refs/heads/")) name = name.slice(11);
    refs.push({ kind, name });
  }
  const out = [];
  for (const r of refs) {
    if (r.kind === "remote") {
      if (r.name.endsWith("/HEAD")) continue;
      const short = r.name.slice(r.name.indexOf("/") + 1);
      const local = refs.find((x) => (x.kind === "head" || x.kind === "local") && x.name === short);
      if (local) { local.synced = true; continue; }
    }
    out.push(r);
  }
  return out;
}

// Rows: { col, color, before: [lane...], after: [lane...], mergeFrom: [lane...], to: [lane...] }; a lane is { hash, color } or null.
export function layoutGraph(commits) {
  let lanes = [];
  let nextColor = 0;
  const rows = [];
  let width = 1;
  for (const c of commits) {
    const before = lanes.slice();
    const idxs = [];
    lanes.forEach((l, i) => { if (l && l.hash === c.hash) idxs.push(i); });
    let col;
    if (idxs.length) col = idxs[0];
    else {
      col = lanes.findIndex((l) => !l);
      if (col < 0) col = lanes.length;
      lanes[col] = { hash: c.hash, color: nextColor++ };
    }
    const color = lanes[col].color;
    const mergeFrom = idxs.slice(1);
    const after = lanes.slice();
    for (const i of mergeFrom) after[i] = null;
    const to = [];
    const [p0, ...others] = c.parents;
    if (p0) { after[col] = { hash: p0, color }; to.push(col); } else after[col] = null;
    for (const p of others) {
      let at = after.findIndex((l) => l && l.hash === p);
      if (at < 0) {
        at = after.findIndex((l, i) => !l && i !== col);
        if (at < 0) at = after.length;
        after[at] = { hash: p, color: nextColor++ };
      }
      to.push(at);
    }
    rows.push({ col, color, before, after, mergeFrom, to, merge: c.parents.length > 1, root: c.parents.length === 0 });
    width = Math.max(width, before.length, after.length, col + 1);
    lanes = after;
    while (lanes.length && !lanes.at(-1)) lanes.pop();
  }
  return { rows, width };
}
