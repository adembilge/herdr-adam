# Tabs

A tab bar that wraps and remembers.

<img src="preview.png" alt="Tabs" width="100%">

Tabs you can drag, on as many lines as needed, and a toolbar at the right for the panels (Files, Changes, Notes, Pomodoro, Themes…) with a ⋮ menu. A tab running Claude Code or Cursor is named after its session. A small number on the Changes icon counts changed files, and a keep-awake switch keeps the screen on.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/tabs
```

Or by hand: copy `mods/adam-tabs` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-tabs
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
