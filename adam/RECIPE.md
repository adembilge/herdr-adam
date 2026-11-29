# ADAM layout

## What you see

- A sidebar, a tab bar, a terminal, a right panel and a status bar, each its own rounded card when **Islands** is on (a switch in ADAM Settings).
- A pane header with the program's icon, the agent's name or title, the folder, its status, and split / zoom / close buttons.
- Right-click menus: rename, edit logo and colour, worktrees, new conversation.

## How it behaves

- `layout.switch` shows the layout; panels open from the tab bar's toolbar and are remembered per space.
- A notification becomes one Windows toast made by a PowerShell script, and nothing keeps running; pressing it opens an `adam-herdr:` link that brings Herdr forward and goes to that agent.
- A sync keeps the theme you picked in the layout and the Islands switch.

## Built from

- `layouts/adam.json`: the whole window.
- `themes/*.json`: the six extra themes (see `themes/NOTICE.md`).
- `mods/adam-chrome`: brand row, search, footer buttons.
- `mods/adam-menu`: context menus (props `{ kind }`).
- `mods/adam-pane`: the pane header.
- `mods/adam-prompt`: a text prompt dialog.
- `mods/adam-toast`: hands notifications to Windows (`win-toast.ps1` lives in the status mod).
- Settings: the **Appearance** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- The layout names the other ADAM mods; a mod that is not installed leaves an empty block.
- Notifications need `status/mods/adam-status/win-toast.ps1` and `toast-go.ps1` from the status folder.
- Runs PowerShell (`win-toast.ps1`) for each notification.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

A PowerShell script for each Windows notification.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-chrome` passes for every mod of the folder.
- The behaviour listed above works in the ADAM layout.
