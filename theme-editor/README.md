# Theme editor

Make a theme that feels like yours.

<img src="preview.png" alt="Theme editor" width="100%">

Create or edit a theme in a dialog: surfaces, text, accent and status colours, each with a swatch and a hex field, a name, a list of themes to start from, and a live preview. **Create theme** writes `themes/<name>.json` and switches to it. Cancel or `Esc` changes nothing; edits show only in the preview until you save. **Import from JSON** takes a theme you pasted.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/theme-editor
```

Or by hand: copy `mods/adam-theme-editor` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-theme-editor
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
