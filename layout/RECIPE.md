# ADAM layout

## What you see

- A sidebar, a tab bar, one or more panes, a right panel and a status bar, each its own rounded card when **Islands** is on (a switch in ADAM Settings).

## How it behaves

- `layout.switch` shows the layout; panels open from the tab bar's toolbar and are remembered per space.
- A sync keeps the theme you picked in the layout and the Islands switch.

## Built from

- `layouts/adam.json`: the whole window, naming each mod by its `mod.json` name.
- `themes/*.json`: the six extra themes (see `themes/NOTICE.md`).
- Settings: the **Appearance** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- The layout names the other ADAM mods; a mod that is not installed leaves an empty block.
- This folder has a `layouts/` folder on purpose: it is a layout, not a mod.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

Nothing.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/undefined` passes.
- The behaviour listed above works in the ADAM layout.
