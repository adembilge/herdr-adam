# Sessions

## What you see

- A header with the folder and a refresh button, a search box, and rows with the program icon, the title, the age and the branch.

## How it behaves

- The folder follows the focused terminal. The list refreshes every two minutes or with the refresh button.
- Spaces on another machine show nothing.

## Built from

- `mods/adam-sessions/main.js`: the panel.
- `list-sessions.ps1`: reads `~/.claude/projects` and `~/.cursor/chats` (read-only).
- `rename-session.ps1`, `rename-cursor.mjs`: renaming.
- `mod.json`: the overlay or panel settings.
- Settings: the **Sessions** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Needs PowerShell 7 (`pwsh`), and Node for renaming Cursor sessions.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

`pwsh` scripts that read your Claude Code and Cursor session files; `node` to rename a Cursor session.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-sessions` passes.
- The behaviour listed above works in the ADAM layout.
