# Status bar

Know what your agent is doing.

<img src="preview.png" alt="Status bar" width="100%">

The bar at the bottom shows, for the focused Claude Code or Cursor agent, the model, the effort, how full the context window is, how long Claude's prompt cache stays warm and the 5-hour limit. Click context, the cache timer or usage for a card with the numbers (see `claude`). It also holds a Spotify mini player, a counter of working agents, a system monitor button and the command palette button. Each part can be hidden in ADAM Settings.

It also runs the Pomodoro clock and the Windows notifications for agents, so they keep working while panels are closed.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/status
```

Or by hand: copy `mods/adam-status` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-status
```

For Cursor, copy `cursor/hooks.json` and `cursor/hooks/` into `~/.cursor/`.

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
