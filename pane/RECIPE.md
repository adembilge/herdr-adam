# Pane header

## What you see

- One slim row above each pane: icon, name, and the status at the right.

## How it behaves

- The layout asks for it with `{ "pane": { "header": { "content": { "mod": "pane" } } } }`; Herdr passes `{ pane, terminal }` as props.

## Built from

- `mods/adam-pane/main.js`: the header.
- `split-right.svg`, `split-down.svg`, `zoom.svg`, `unzoom.svg`, `close.svg`: the buttons.
- `mod.json`: the overlay or panel settings.
- Settings: the **Pane header** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Uses the program table of the app for icons, so an unknown program gets a generic one.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

Nothing.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-pane` passes.
- The behaviour listed above works in the ADAM layout.
