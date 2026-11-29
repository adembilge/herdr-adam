// ADAM Git: a small syntax colourer for diff lines. One line at a time (no state across lines): comments to the end
// of the line, strings, numbers and keywords. Returns [start, end, kind] ranges; the diff window turns kinds into colours.

const WORDS = {
  js: "const let var function return if else for while do switch case break continue new class extends import export from default async await try catch finally throw typeof instanceof in of this super null undefined true false void yield static get set delete",
  py: "def class return if elif else for while in not and or is import from as with try except finally raise pass break continue lambda yield None True False global nonlocal async await self",
  sh: "if then else elif fi for while do done case esac function return in export local echo exit set unset source",
  ps: "function param if else elseif foreach for while do switch return break continue try catch finally throw begin process end true false null",
  css: "important",
  json: "true false null",
  yaml: "true false null yes no on off",
  toml: "true false",
  rs: "fn let mut const if else for while loop match struct enum impl trait pub use mod return self Self true false None Some Ok Err async await move ref where as in",
  go: "func var const if else for range switch case default return package import type struct interface map chan go defer select break continue nil true false",
};
const EXT = {
  js: "js", mjs: "js", cjs: "js", jsx: "js", ts: "js", tsx: "js", json: "json", py: "py", sh: "sh", bash: "sh", zsh: "sh", ps1: "ps", css: "css", scss: "css",
  yml: "yaml", yaml: "yaml", toml: "toml", rs: "rs", go: "go",
};
const COMMENT = { js: "//", rs: "//", go: "//", css: null, py: "#", sh: "#", ps: "#", yaml: "#", toml: "#", json: null };
const SETS = {};
const setOf = (lang) => (SETS[lang] ??= new Set((WORDS[lang] ?? "").split(" ")));

export const langOf = (name) => EXT[String(name).split(".").pop().toLowerCase()] ?? null;

export function tokenize(text, lang) {
  if (!lang || text.length > 600) return [];
  const out = [];
  const words = setOf(lang);
  const comment = COMMENT[lang];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (comment && text.startsWith(comment, i)) { out.push([i, text.length, "comment"]); break; }
    if (lang === "js" && text.startsWith("/*", i)) {
      const end = text.indexOf("*/", i + 2);
      const stop = end < 0 ? text.length : end + 2;
      out.push([i, stop, "comment"]);
      i = stop;
      continue;
    }
    if (c === '"' || c === "'" || (c === "`" && lang === "js")) {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
      const stop = Math.min(text.length, j + 1);
      out.push([i, stop, lang === "json" && text.slice(stop).trimStart().startsWith(":") ? "key" : "string"]);
      i = stop;
      continue;
    }
    if (/[0-9]/.test(c) && !/[A-Za-z_$]/.test(text[i - 1] ?? " ")) {
      let j = i + 1;
      while (j < text.length && /[0-9a-fA-FxX._]/.test(text[j])) j++;
      out.push([i, j, "number"]);
      i = j;
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i + 1;
      while (j < text.length && /[A-Za-z0-9_$]/.test(text[j])) j++;
      const word = text.slice(i, j);
      if (words.has(word)) out.push([i, j, "keyword"]);
      else if (text[j] === "(" && lang !== "json") out.push([i, j, "call"]);
      i = j;
      continue;
    }
    i++;
  }
  return out;
}

// The part of a changed line that differs from its partner: [from, to) in `text`, or null.
export function wordRange(text, other) {
  let p = 0;
  const max = Math.min(text.length, other.length);
  while (p < max && text[p] === other[p]) p++;
  let s = 0;
  while (s < max - p && text[text.length - 1 - s] === other[other.length - 1 - s]) s++;
  if (p === 0 && s === 0) return null;          // nothing shared: the whole line is the change
  if (p + s >= text.length) return null;        // nothing of this side differs
  return [p, text.length - s];
}
