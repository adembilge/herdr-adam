# Pane header

Know which agent is in which pane.

<img src="preview.png" alt="Pane header" width="100%">

A header for every pane of a layout that frames its panes: the program's icon, the agent's name or the terminal's title, the folder, and the agent's status (a ring while it works, **Needs you** when it is blocked). Buttons split, zoom and close the pane; clicking the header focuses it.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/pane
```

Or by hand: copy `mods/adam-pane` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-pane
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
