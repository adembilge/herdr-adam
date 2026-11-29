# Claude Manager

Switch Claude Code's parts on and off.

<img src="preview.png" alt="Claude Manager" width="100%">

Every skill, command, agent, MCP server, hook and plugin that Claude Code loads from `~/.claude`, on or off. Type to filter, `Tab` for the kind, `↑`/`↓` and `Enter` (or click) to flip. Save a set of switches as a profile and bring it back with `⌘1-9` / `Ctrl+1-9`. New Claude Code sessions pick a change up; a session already running keeps what it loaded.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/claude-manager
```

Or by hand: copy `mods/adam-claude-manager` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-claude-manager
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
