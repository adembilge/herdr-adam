# Menus

## What you see

- A popup of rows with an icon each, a divider before New Conversation, and a chevron that expands the agent list.
- A second dialog for the logo: a grid of emojis and three colour sliders.

## How it behaves

- `↑`/`↓` move, `Enter` runs, `Esc` closes.
- Which agents are offered comes from `knownAgents()`; one that is not installed is greyed out.

## Built from

- `mods/adam-menu/main.js`: every kind of menu, chosen by `props.kind` (`space`, `conversation`, `agent`, `tab`, `session`, `notes-send`, `new-tab`, `space-logo`).
- `icons/`: the icons.
- `mod.json`: the overlay or panel settings.
- Settings: the **Menus** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Rename opens `adam-prompt`; worktrees open Herdr's own `worktree` mod.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

`git rev-parse` to see whether a folder is a Git repository.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-menu` passes.
- The behaviour listed above works in the ADAM layout.
