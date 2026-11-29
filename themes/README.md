# Themes

Change the whole look in one click.

<img src="preview.png" alt="Themes" width="100%">

A popup from the toolbar lists every theme Herdr can use (its presets and the `themes/*.json` of the ADAM layout), with a colour strip for each. **System / Dark / Light** at the top sets the appearance and brings back the theme you last used in that kind.

**Create a theme** opens an editor: pick a base, change any colour (surfaces, text, accent, status) and watch a live preview. Save writes `themes/<name>.json` and switches to it; Cancel changes nothing.

## Parts

### Theme editor (`adam-theme-editor`)

<img src="preview-editor.png" alt="Theme editor" width="100%">

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/themes
```

Or by hand: Copy `mods/adam-themes` and `mods/adam-theme-editor` (or symlink them) into `~/.config/herdr-app/mods/`, then check they load:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-themes
herdr-app check ~/.config/herdr-app/mods/adam-theme-editor
```

It is placed by the ADAM layout (`adam/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
