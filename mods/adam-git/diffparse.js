// ADAM Git: a unified diff as files > hunks > lines, with the numbers the diff window and hunk staging need.
import { wordRange } from "./syntax.js";

// file: { name, head: ["diff --git ...", "index ...", "--- ...", "+++ ..."], hunks, add, del, sig }
// hunk: { head, ctx, aStart, aLen, bStart, bLen, lines }; line: { t: "ctx" | "add" | "del", text, a?, b?, eol?, w? }
export function parseDiff(text) {
  const files = [];
  const pre = [];
  let file = null, hunk = null, a = 0, b = 0;
  for (const raw of text.split("\n")) {
    if (raw.startsWith("diff --git ")) {
      const m = raw.match(/ b\/(.*)$/);
      file = { name: m ? m[1].replace(/^"|"$/g, "") : raw.slice(11), head: [raw], hunks: [], add: 0, del: 0, sig: "" };
      files.push(file);
      hunk = null;
    } else if (raw.startsWith("@@") && file) {
      const m = raw.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/);
      a = Number(m?.[1] ?? 0);
      b = Number(m?.[3] ?? 0);
      hunk = { head: raw, ctx: m?.[5] ?? "", aStart: a, aLen: Number(m?.[2] ?? 1), bStart: b, bLen: Number(m?.[4] ?? 1), lines: [] };
      file.hunks.push(hunk);
    } else if (hunk) {
      const last = hunk.lines.at(-1);
      if (raw.startsWith("+")) { hunk.lines.push({ t: "add", text: raw.slice(1), b: b++ }); file.add++; }
      else if (raw.startsWith("-")) { hunk.lines.push({ t: "del", text: raw.slice(1), a: a++ }); file.del++; }
      else if (raw.startsWith(" ")) hunk.lines.push({ t: "ctx", text: raw.slice(1), a: a++, b: b++ });
      else if (raw.startsWith("\\") && last) last.eol = raw;       // "\ No newline at end of file"
    } else if (file) file.head.push(raw);
    else pre.push(raw);
  }
  while (pre.length && !pre.at(-1).trim()) pre.pop();
  for (const f of files) {
    let sig = f.add * 31 + f.del;
    for (const h of f.hunks) for (const l of h.lines) if (l.t !== "ctx") for (let i = 0; i < l.text.length; i++) sig = (sig * 33 + l.text.charCodeAt(i)) % 1000003;
    f.sig = String(sig);
    for (const h of f.hunks) markWords(h);
  }
  return { pre, files };
}

// In each run of removed lines followed by added lines, pair them in order and note what differs inside the pair.
function markWords(hunk) {
  let dels = [], adds = [];
  const flush = () => {
    const n = Math.min(dels.length, adds.length);
    for (let i = 0; i < n; i++) {
      dels[i].w = wordRange(dels[i].text, adds[i].text);
      adds[i].w = wordRange(adds[i].text, dels[i].text);
    }
    dels = []; adds = [];
  };
  for (const line of hunk.lines) {
    if (line.t === "del") { if (adds.length) flush(); dels.push(line); }
    else if (line.t === "add") adds.push(line);
    else flush();
  }
  flush();
}

// Side by side: each hunk's changes lined up in pairs (a removed line beside the added one that replaces it).
export function splitRows(hunk) {
  const rows = [];
  let dels = [], adds = [];
  const flush = () => {
    const n = Math.max(dels.length, adds.length);
    for (let i = 0; i < n; i++) rows.push({ l: dels[i] ?? null, r: adds[i] ?? null });
    dels = []; adds = [];
  };
  for (const line of hunk.lines) {
    if (line.t === "del") { if (adds.length) flush(); dels.push(line); }
    else if (line.t === "add") adds.push(line);
    else { flush(); rows.push({ l: line, r: line }); }
  }
  flush();
  return rows;
}

// A patch holding one hunk, for `git apply --cached` (to stage it) or `--reverse` (to unstage it).
export function hunkPatch(file, hunk) {
  const body = hunk.lines.map((l) => `${l.t === "add" ? "+" : l.t === "del" ? "-" : " "}${l.text}${l.eol ? `\n${l.eol}` : ""}`);
  return `${file.head.join("\n")}\n${hunk.head}\n${body.join("\n")}\n`;
}
