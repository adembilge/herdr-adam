# ADAM layout

The window the other mods live in, and six extra themes. The ADAM layout puts a sidebar of spaces and agents on the left, a tab bar on top, your terminals and agents side by side in the middle, a panel on the right (Files, Pomodoro, Notes, Sessions, Lichess, Spotify, Git) and a status bar at the bottom. Switch to it with `herdr-app do layout.switch '{"name":"adam"}'`.

![ADAM layout](preview.png)

## What you see

- A sidebar, a tab bar, one or more panes, a right panel and a status bar, each its own rounded card when **Islands** is on (a switch in ADAM Settings).

## How it behaves

- `layout.switch` shows the layout; panels open from the tab bar's toolbar and are remembered per space.
- A sync keeps the theme you picked in the layout and the Islands switch.

## Built from

- `layouts/adam.json`: the whole window, naming each mod by its `mod.json` name.
- `themes/*.json`: the six extra themes (see `themes/NOTICE.md`).
- The layout names each mod by its `mod.json` name; the mods are the other folders of this repository.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- It runs no programs and makes no network requests.

## Watch out

- The layout names the other ADAM mods; a mod that is not installed leaves an empty block.
- This folder has a `layouts/` folder on purpose: it is a layout, not a mod.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Nothing here runs a program or opens the network, so the files are safe to read and copy as they are.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-settings` passes.
- `herdr-app do layout.switch '{"name":"adam"}'` shows the layout without errors.
- `layout.switch` shows the layout; panels open from the tab bar's toolbar and are remembered per space (try it).
- A sync keeps the theme you picked in the layout and the Islands switch (try it).
