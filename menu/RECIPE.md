# Menus

Right-click menus for spaces and agents. The menus the sidebar and the tab bar open on right-click or on +. For a space: **Rename**, **Edit logo** (an emoji and a background colour with RGB sliders), **New worktree** and **Open worktree** (in a Git folder), **Close**, and **New Conversation**: a terminal, Claude Code, Cursor or Antigravity. For an agent or a tab: Rename (and Close). Notes can also open it to send a selection to an agent.

![Menus](preview.png)

## What you see

- A popup of rows with an icon each, a divider before New Conversation, and a chevron that expands the agent list.
- A second dialog for the logo: a grid of emojis and three colour sliders.

## How it behaves

- `↑`/`↓` move, `Enter` runs, `Esc` closes.
- Which agents are offered comes from `knownAgents()`; one that is not installed is greyed out.

## Built from

- `mods/adam-menu/main.js`: every kind of menu, chosen by `props.kind` (`space`, `conversation`, `agent`, `tab`, `session`, `notes-send`, `new-tab`, `space-logo`).
- `icons/`: the icons.
- `mod.json`: the mod's name (`adam-menu`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: `git rev-parse` to see whether a folder is a Git repository.

## Watch out

- Rename opens `adam-prompt`; worktrees open Herdr's own `worktree` mod.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-menu` passes.
- `↑`/`↓` move, `Enter` runs, `Esc` closes (try it).
- Which agents are offered comes from `knownAgents()`; one that is not installed is greyed out (try it).
