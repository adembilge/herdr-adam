# Themes

## What you see

- A 320-wide popup of themes with a colour strip each.

## How it behaves

- Picking a theme runs `app.theme`; it sets the light or the dark half by its own lightness.
- Edits show only in the preview until you save.

## Built from

- `mods/adam-themes/main.js`: the popup.
- `mod.json`: the overlay or panel settings.
- Settings: the **Themes** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Switching a theme changes Herdr's `settings.json` appearance.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

Nothing.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-themes` passes.
- The behaviour listed above works in the ADAM layout.
