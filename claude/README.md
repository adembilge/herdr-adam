# Claude cards

What is inside the status bar chips.

<img src="preview.png" alt="Claude cards" width="100%">

The three cards the status bar opens: **Context** (how full the window is, with cached, new and last-reply tokens and the session totals), **Prompt cache** (the time the cache stays warm, its hit ratio and what a cold cache would rewrite) and **Usage** (cost and the 5-hour and weekly limits, or Cursor's plan pools). A **Manager** button opens the Claude Manager. For Cursor, a button connects a token from the clipboard.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/claude
```

Or by hand: copy `mods/adam-claude` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-claude
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
