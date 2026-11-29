# Sidebar

Spaces and agents at a glance.

<img src="preview.png" alt="Sidebar" width="100%">

Spaces on the left with their agents beneath them. A space takes the colour of its pull request (open, draft, merged, failing checks); each agent row shows the task it is working on, or its last prompt, and its status: a ring while it works, **Needs you** when it is blocked.

Right-click a space to rename it, set its logo and colour, open a worktree or start a new conversation (Claude Code, Cursor, Antigravity or a plain terminal). The sidebar collapses to a slim rail.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/sidebar
```

Or by hand: copy `mods/adam-sidebar` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-sidebar
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
