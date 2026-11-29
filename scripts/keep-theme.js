// node keep-theme.js <previous layout file> <layout file>: puts what the person set in the layout
// back into the freshly copied one: the root "theme" (picked with the theme menu) and the Islands
// switch (ADAM Settings edits the layout file itself, so a plain copy would turn it off).
const fs = require("fs");
const find = (n, id) => (n.id === id ? n : (n.children || []).map((c) => find(c, id)).find(Boolean));
// The same edit as setIslands(true) in settings/mods/adam-settings/main.js.
const CARDS = ["brand", "spaces", "sidebar-footer", "tabs", "status"];
function islandsOn(doc) {
  const at = (id) => find(doc, id);
  if (!at("sidebar") || !at("work") || !at("work-body")) return;
  delete doc.divider;
  doc.padding = 12;
  doc.gap = 12;
  delete at("sidebar").background;
  at("sidebar").gap = 12;
  for (const id of CARDS) if (at(id)) Object.assign(at(id), { border: { width: 1, color: "border" }, radius: 14 });
  at("work").gap = 12;
  Object.assign(at("work-body"), { padding: 0, gap: 12 });
  const pane = at("main")?.content?.pane;
  if (pane) Object.assign(pane, { radius: 14, gap: 12 });
}
try {
  const old = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const next = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
  if (old.theme) next.theme = old.theme;
  if (find(old, "sidebar")?.gap === 12 && find(next, "sidebar")?.gap !== 12) islandsOn(next);
  fs.writeFileSync(process.argv[3], JSON.stringify(next, null, 2) + "\n");
} catch {}
