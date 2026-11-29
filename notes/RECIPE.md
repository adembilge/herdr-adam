# Notes

## What you see

- A header with the space name and an Edit / Preview switch, then the note.

## How it behaves

- Notes are plain files: `data/adam-notes/<space>.md` in the Herdr home. A change made elsewhere is picked up every few seconds.
- Autosave delay, outside-edit check, font size, wrapping and line numbers are in ADAM Settings.

## Built from

- `mods/adam-notes/main.js`: the panel.
- `panel-shown.js`: skips work while the panel is hidden.
- `mod.json`: the overlay or panel settings.
- Settings: the **Notes** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Hidden, the panel does nothing; it catches up on the first tick after it shows again.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

Nothing beyond reading and writing the note file.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-notes` passes.
- The behaviour listed above works in the ADAM layout.
