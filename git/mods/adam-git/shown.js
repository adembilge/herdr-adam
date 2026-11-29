// ADAM Git: whether this block is on screen, so a hidden panel can poll less. Every ancestor must be visible and
// every stack on the way must show the branch that holds it. Not in the layout, or an overlay: counts as shown.
import { layout, props } from "herdr";

function pathTo(node, mod, path = []) {
  if (!node) return null;
  const here = [...path, node];
  if (node.content?.mod === mod && (node.content?.props?.role ?? "panel") === "panel") return here;
  for (const child of node.children ?? []) {
    const found = pathTo(child, mod, here);
    if (found) return found;
  }
  return null;
}

export function panelShown() {
  if (props()?.overlay) return true;
  const path = pathTo(layout(), "adam-git");
  if (!path) return true;
  return path.every((node, i) => !node.hidden && (node.type !== "stack" || !node.active || node.active === path[i + 1]?.id));
}
