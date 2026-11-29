# Brand row

The top and the bottom of the sidebar.

<img src="preview.png" alt="Brand row" width="100%">

The row at the top of the sidebar with the app's logo and name, a search button (opens the picker) and a button that folds the sidebar to a slim rail. At the bottom, the **ADAM** button opens ADAM Settings and the **Herdr** button opens Herdr's own settings, with a dot when an update is ready.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/chrome
```

Or by hand: copy `mods/adam-chrome` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-chrome
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
