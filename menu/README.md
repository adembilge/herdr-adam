# Menus

Right-click menus for spaces and agents.

<img src="preview.png" alt="Menus" width="100%">

The menus the sidebar and the tab bar open on right-click or on +. For a space: **Rename**, **Edit logo** (an emoji and a background colour with RGB sliders), **New worktree** and **Open worktree** (in a Git folder), **Close**, and **New Conversation**: a terminal, Claude Code, Cursor or Antigravity. For an agent or a tab: Rename (and Close). Notes can also open it to send a selection to an agent.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/menu
```

Or by hand: copy `mods/adam-menu` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-menu
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
