# Sessions

Pick up any earlier agent session. The earlier Claude Code and Cursor sessions of the folder you are working in, newest first, up to 20 of each. Press one and it resumes in a new tab of the same space (`claude --resume <id>`, or `agent --resume <id>` for Cursor). Search by title; right-click a session to rename it for real.

![Sessions](preview.png)

## What you see

- A header with the folder and a refresh button, a search box, and rows with the program icon, the title, the age and the branch.

## How it behaves

- The folder follows the focused terminal. The list refreshes every two minutes or with the refresh button.
- Spaces on another machine show nothing.

## Built from

- `mods/adam-sessions/main.js`: the panel.
- `list-sessions.ps1`: reads `~/.claude/projects` and `~/.cursor/chats` (read-only).
- `rename-session.ps1`, `rename-cursor.mjs`: renaming.
- `mod.json`: the mod's name (`adam-sessions`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: `pwsh` scripts that read your Claude Code and Cursor session files; `node` to rename a Cursor session.

## Watch out

- Needs PowerShell 7 (`pwsh`), and Node for renaming Cursor sessions.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-sessions` passes.
- The folder follows the focused terminal. The list refreshes every two minutes or with the refresh button (try it).
- Spaces on another machine show nothing (try it).
