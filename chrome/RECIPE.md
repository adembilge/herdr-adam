# Brand row

## What you see

- A brand row with the logo, `Herdr`, a search icon and a sidebar toggle.
- A footer with two buttons side by side; on the rail they stack as icons.

## How it behaves

- The rail is chosen by the sidebar's width, so dragging its edge narrows it too; the width it had is remembered.
- In Islands mode the row and the footer are rounded cards.

## Built from

- `mods/adam-chrome/main.js`: the row and the footer (`props.footer` picks the footer).
- `polish.js`: the refined-typography switch.
- `*.svg`: the icons.
- `mod.json`: the overlay or panel settings.
- Settings: the **Brand row** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- The **ADAM** button runs `mod.open` on `adam-settings`, so it needs the settings folder.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

Nothing.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-chrome` passes.
- The behaviour listed above works in the ADAM layout.
