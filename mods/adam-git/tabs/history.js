// A commit row (used by Changes > Commits): select it for its changes, copy hash, cherry-pick, revert.
import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { git } from "../core.js";
import { button, pill, row, twoLine, mono } from "../ui.js";

export function commitRow(app, t, c) {
  const id = `hi:${c.hash}`;
  const root = app.root;
  const actions = [
    button(t, `${id}:diff`, "Changes", () => app.openDiff(`${c.short} ${c.subject}`, { tool: "git", args: ["show", "--no-color", "--stat", "--patch", c.hash] }, { content: { kind: "rev", rev: c.hash } })),
    button(t, `${id}:copy`, "Copy hash", (cx) => cx.write_to_clipboard(c.hash)),
    button(t, `${id}:pick`, app.armed === `${id}:p` ? "Sure? Cherry-pick" : "Cherry-pick", (cx) => app.arm(cx, `${id}:p`, (cx) =>
      app.act(cx, id, () => git(root, "cherry-pick", c.hash), ["history", "changes"])), { armed: app.armed === `${id}:p` }),
    button(t, `${id}:revert`, app.armed === `${id}:r` ? "Sure? Revert" : "Revert", (cx) => app.arm(cx, `${id}:r`, (cx) =>
      app.act(cx, id, () => git(root, "revert", "--no-edit", c.hash), ["history", "changes"])), { armed: app.armed === `${id}:r` }),
    button(t, `${id}:branch`, "New branch here", (cx) => { app.newBranchFrom = c.hash; app.pick("branches", cx); }),
  ];
  const refs = c.refs.slice(0, 1);
  return row(t, id, app.sel === id, (cx) => app.select(id, cx),
    h_flex().w_full().gap(8).items_center()
      .child(div().w(52).flex_none().text_size(11).font_family(mono()).text_color(t.dim).child(c.short))
      .child(twoLine(t, c.subject, `${c.author} · ${c.when}`))
      .children(refs.map((r) => pill(t, r.replace("HEAD -> ", "").replace("tag: ", "⌂ "), r.startsWith("HEAD") ? t.accent : r.startsWith("tag: ") ? t.ansi3 : undefined))),
    actions);
}
