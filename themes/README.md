# Themes

Change the whole look in one click.

<img src="preview.png" alt="Themes" width="100%">

A popup from the toolbar lists every theme Herdr can use (its presets and the `themes/*.json` of the ADAM layout), with a colour strip for each. **System / Dark / Light** at the top sets the appearance and brings back the theme you last used in that kind.

**Create a theme** at the bottom opens the theme editor (the `theme-editor` folder).

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/themes
```

Or by hand: copy `mods/adam-themes` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-themes
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
