// ADAM Sessions: renames one Cursor chat for real.
//   node rename-cursor.mjs <chat id> <new name>   ->   {"ok":true}  or  {"error":"..."}
// Cursor keeps a chat's name in its store: ~/.cursor/chats/<project>/<id>/store.db, table `meta`, key "0",
// a JSON document written as hex text, with a `name`. That is what Cursor shows (its terminal title, its
// chat list). The chat's meta.json holds a `title` too, which the Sessions list reads, so both are set.
import { DatabaseSync } from "node:sqlite";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const [id, rawTitle] = process.argv.slice(2);
const say = (value) => { process.stdout.write(JSON.stringify(value) + "\n"); process.exit(0); };

try {
  const title = String(rawTitle ?? "").replace(/\s+/g, " ").trim();
  if (!title) say({ error: "The name is empty." });
  if (!/^[0-9A-Za-z-]+$/.test(String(id))) say({ error: "Not a chat id." });
  const root = join(homedir(), ".cursor", "chats");
  const dir = readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => join(root, e.name, id))
    .find((d) => existsSync(join(d, "meta.json")));
  if (!dir) say({ error: "The chat is gone." });

  const db = new DatabaseSync(join(dir, "store.db"));
  try {
    db.exec("PRAGMA busy_timeout = 4000");
    const columns = db.prepare("PRAGMA table_info(meta)").all().map((c) => c.name);
    const [keyColumn, valueColumn] = columns;
    const row = db.prepare(`SELECT ${valueColumn} AS v FROM meta WHERE ${keyColumn} = '0'`).get();
    if (!row) say({ error: "The chat has no name record." });
    const asText = typeof row.v === "string";
    const text = asText ? Buffer.from(row.v, "hex").toString("utf8") : Buffer.from(row.v).toString("utf8");
    const doc = JSON.parse(text);
    doc.name = title;
    const hex = Buffer.from(JSON.stringify(doc), "utf8");
    db.prepare(`UPDATE meta SET ${valueColumn} = ? WHERE ${keyColumn} = '0'`).run(asText ? hex.toString("hex") : hex);
  } finally {
    db.close();
  }

  const metaFile = join(dir, "meta.json");
  const meta = JSON.parse(readFileSync(metaFile, "utf8"));
  meta.title = title;
  writeFileSync(metaFile, JSON.stringify(meta));
  say({ ok: true });
} catch (error) {
  say({ error: String(error?.message ?? error) });
}
