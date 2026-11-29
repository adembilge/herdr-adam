# Status bar

Know what your agent is doing.

<img src="preview.png" alt="Status bar" width="100%">

The bar at the bottom shows, for the focused Claude Code or Cursor agent, the model, the effort, how full the context window is and the 5-hour limit. Click context or usage for a card with the numbers. It also holds a Spotify mini player, a counter of working agents, a system monitor button and the command palette button. Each part can be hidden in ADAM Settings.

It also runs the Pomodoro clock and the Windows notifications for agents, so they keep working while panels are closed.

## Parts

### Claude cards (`adam-claude`)

<img src="preview-claude.png" alt="Claude cards" width="100%">

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/status
```

Or by hand: Copy `mods/adam-status` and `mods/adam-claude` (or symlink them) into `~/.config/herdr-app/mods/`, then check they load:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-status
herdr-app check ~/.config/herdr-app/mods/adam-claude
```

For Cursor, copy `cursor/hooks.json` and `cursor/hooks/` into `~/.cursor/`.

It is placed by the ADAM layout (`adam/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
