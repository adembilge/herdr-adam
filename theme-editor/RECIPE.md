# Theme editor

Make a theme that feels like yours. Create or edit a theme in a dialog: surfaces, text, accent and status colours, each with a swatch and a hex field, a name, a list of themes to start from, and a live preview. **Create theme** writes `themes/<name>.json` and switches to it. Cancel or `Esc` changes nothing; edits show only in the preview until you save. **Import from JSON** takes a theme you pasted.

![Theme editor](preview.png)

## What you see

- An 880 × 640 dialog: colour fields on the left, name, base themes and a preview on the right.

## How it behaves

- Starts from the theme that is shown; picking another base reloads the fields.
- Saving switches the app to the new theme.

## Built from

- `mods/adam-theme-editor/main.js`: the dialog.
- `theme-file.js`: reading and writing the theme file; `check-theme.cjs`: a check for a theme file.
- `mod.json`: the mod's name (`adam-theme-editor`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- It runs no programs and makes no network requests.

## Watch out

- Writes into the Herdr home's `themes/` folder.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Nothing here runs a program or opens the network, so the files are safe to read and copy as they are.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-theme-editor` passes.
- Starts from the theme that is shown; picking another base reloads the fields (try it).
- Saving switches the app to the new theme (try it).
