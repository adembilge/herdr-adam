# Themes

Change the whole look in one click. A popup from the toolbar lists every theme Herdr can use (its presets and the `themes/*.json` of the ADAM layout), with a colour strip for each. **System / Dark / Light** at the top sets the appearance and brings back the theme you last used in that kind.

![Themes](preview.png)

## What you see

- A 320-wide popup of themes with a colour strip each.

## How it behaves

- Picking a theme runs `app.theme`; it sets the light or the dark half by its own lightness.
- Edits show only in the preview until you save.

## Built from

- `mods/adam-themes/main.js`: the popup.
- `mod.json`: the mod's name (`adam-themes`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- It runs no programs and makes no network requests.

## Watch out

- Switching a theme changes Herdr's `settings.json` appearance.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Nothing here runs a program or opens the network, so the files are safe to read and copy as they are.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-themes` passes.
- Picking a theme runs `app.theme`; it sets the light or the dark half by its own lightness (try it).
- Edits show only in the preview until you save (try it).
