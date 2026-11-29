# Sessions

Pick up any earlier agent session.

<img src="preview.png" alt="Sessions" width="100%">

The earlier Claude Code and Cursor sessions of the folder you are working in, newest first, up to 20 of each. Press one and it resumes in a new tab of the same space (`claude --resume <id>`, or `agent --resume <id>` for Cursor). Search by title; right-click a session to rename it for real.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/sessions
```

Or by hand: copy `mods/adam-sessions` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-sessions
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
