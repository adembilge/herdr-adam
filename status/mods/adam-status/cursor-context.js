// Prints the context fill Cursor shows in the terminal: used_tokens / max_tokens from the
// chat's store, as one JSON line. The status bar reads that instead of the hook's token bill,
// which counts a different total.
const fs = require("fs");
const path = require("path");
const os = require("os");
const { DatabaseSync } = require("node:sqlite");

const id = process.argv[2];
if (!id || !/^[0-9a-f-]{36}$/i.test(id)) process.exit(0);

const chats = path.join(os.homedir(), ".cursor", "chats");
let dbPath = null;
try {
  for (const dir of fs.readdirSync(chats)) {
    const candidate = path.join(chats, dir, id, "store.db");
    if (fs.existsSync(candidate)) { dbPath = candidate; break; }
  }
} catch { process.exit(0); }
if (!dbPath) process.exit(0);

function varint(buf, i) {
  let n = 0;
  let s = 0;
  while (i < buf.length && s <= 63) {
    const b = buf[i++];
    n += (b & 0x7f) * 2 ** s;
    if ((b & 0x80) === 0) return [n, i];
    s += 7;
  }
  return null;
}

function fieldsOf(buf) {
  const out = [];
  let i = 0;
  while (i < buf.length) {
    const key = varint(buf, i);
    if (!key) return null;
    i = key[1];
    const fn = key[0] >> 3;
    const wt = key[0] & 7;
    if (fn === 0) return null;
    if (wt === 0) {
      const v = varint(buf, i);
      if (!v) return null;
      i = v[1];
      out.push([fn, v[0]]);
    } else if (wt === 2) {
      const ln = varint(buf, i);
      if (!ln || ln[1] + ln[0] > buf.length) return null;
      i = ln[1];
      out.push([fn, buf.subarray(i, i + ln[0])]);
      i += ln[0];
    } else if (wt === 1) {
      i += 8;
    } else if (wt === 5) {
      i += 4;
    } else return null;
    if (i > buf.length) return null;
  }
  return out;
}

function details(buf) {
  const fields = fieldsOf(buf);
  if (!fields) return null;
  for (const [fn, val] of fields) {
    if (fn !== 5 || typeof val === "number") continue;
    const inner = fieldsOf(val);
    if (!inner) continue;
    let used = null;
    let max = null;
    for (const [n, v] of inner) {
      if (typeof v !== "number") continue;
      if (n === 1) used = v;
      if (n === 2) max = v;
    }
    if (used != null && max > 0) return { used, max };
  }
  return null;
}

let db;
try {
  db = new DatabaseSync(dbPath, { readOnly: true, timeout: 300 });
  const meta = db.prepare("SELECT value FROM meta LIMIT 1").get();
  if (!meta) process.exit(0);
  const info = JSON.parse(Buffer.from(meta.value, "hex").toString("utf8"));
  const row = db.prepare("SELECT data FROM blobs WHERE id = ?").get(info.latestRootBlobId);
  const found = row && details(row.data);
  if (found) process.stdout.write(JSON.stringify(found));
} catch { /* the agent may be writing the store */ }
finally { try { db?.close(); } catch { /* already closed */ } }
