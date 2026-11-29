# Theme editor

## What you see

- An 880 × 640 dialog: colour fields on the left, name, base themes and a preview on the right.

## How it behaves

- Starts from the theme that is shown; picking another base reloads the fields.
- Saving switches the app to the new theme.

## Built from

- `mods/adam-theme-editor/main.js`: the dialog.
- `theme-file.js`: reading and writing the theme file; `check-theme.cjs`: a check for a theme file.
- `mod.json`: the overlay or panel settings.
- Settings: the **Theme editor** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Writes into the Herdr home's `themes/` folder.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

Nothing.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-theme-editor` passes.
- The behaviour listed above works in the ADAM layout.
