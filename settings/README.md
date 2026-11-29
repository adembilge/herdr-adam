# ADAM Settings

Every setting of every mod, in one window.

<img src="preview.png" alt="ADAM Settings" width="100%">

Press the **ADAM** button at the bottom of the sidebar. The window has a tab for each mod, a search box that looks through every setting, and a description under every row. A row that differs from its default says so and can be reset on its own; a tab can be reset as a whole.

Values are saved as you change them in Herdr's own persisted shared state (`adam.cfg`). The mods read them from there, so nothing is written into the mods' files and a sync never wipes them. Rows marked *applies on reopen* are read when that panel is opened again.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/settings
```

Or by hand: copy `mods/adam-settings` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-settings
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
