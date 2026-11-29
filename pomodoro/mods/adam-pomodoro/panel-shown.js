// ADAM: whether this mod's panel is on screen, so a hidden panel can stop its timers. The block must be in the
// shown layout, with no hidden ancestor, and every stack on the way showing the branch that holds it. A mod
// that is not in the layout, or runs as an overlay (a dialog or popup), counts as shown.
import { layout, props } from "herdr";

function pathTo(node, mod, path = []) {
  if (!node) return null;
  const here = [...path, node];
  if (node.content?.mod === mod) return here;
  for (const child of node.children ?? []) {
    const found = pathTo(child, mod, here);
    if (found) return found;
  }
  return null;
}

export function panelShown(mod) {
  if (props()?.overlay) return true;
  const path = pathTo(layout(), mod);
  if (!path) return true;
  return path.every((node, i) => !node.hidden && (node.type !== "stack" || !node.active || node.active === path[i + 1]?.id));
}
