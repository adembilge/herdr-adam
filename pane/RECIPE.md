# Pane header

Know which agent is in which pane. A header for every pane of a layout that frames its panes: the program's icon, the agent's name or the terminal's title, the folder, and the agent's status (a ring while it works, **Needs you** when it is blocked). Buttons split, zoom and close the pane; clicking the header focuses it.

![Pane header](preview.png)

## What you see

- One slim row above each pane: icon, name, and the status at the right.

## How it behaves

- The layout asks for it with `{ "pane": { "header": { "content": { "mod": "pane" } } } }`; Herdr passes `{ pane, terminal }` as props.

## Built from

- `mods/adam-pane/main.js`: the header.
- `split-right.svg`, `split-down.svg`, `zoom.svg`, `unzoom.svg`, `close.svg`: the buttons.
- `mod.json`: the mod's name (`adam-pane`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- It runs no programs and makes no network requests.

## Watch out

- Uses the program table of the app for icons, so an unknown program gets a generic one.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Nothing here runs a program or opens the network, so the files are safe to read and copy as they are.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-pane` passes.
- The layout asks for it with `{ "pane": { "header": { "content": { "mod": "pane" } } } }`; Herdr passes `{ pane, terminal }` as props (try it).
