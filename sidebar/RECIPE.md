# Sidebar

Spaces and agents at a glance. Spaces on the left with their agents beneath them. A space takes the colour of its pull request (open, draft, merged, failing checks); each agent row shows the task it is working on, or its last prompt, and its status: a ring while it works, **Needs you** when it is blocked.

![Sidebar](preview.png)

## What you see

- A list of spaces with a coloured logo, the branch, and each agent as an indented row with its program icon, name, age and status.
- The footer with the **ADAM** and **Herdr** buttons (from `adam-chrome`).

## How it behaves

- A background reader (`sessions.ps1`) matches live Claude Code sessions to Herdr's agents: every 5 seconds while an agent works, at once when one changes state, once a minute otherwise. Both intervals are in ADAM Settings.
- Pull request colours come from `gh pr list`, cached for a minute.
- Settings: spaces and agents as tabs or stacked, whether agents are named after their tab or the terminal title, Git retry.

## Built from

- `mods/adam-sidebar/main.js`: picks the part from `view`.
- `views/spaces.js`, `views/agents.js`, `views/lists.js`, `views/footer.js`: the parts.
- `sessions.js`, `sessions.ps1`, `cursor-sessions.ps1`: the session reader.
- `git/pr-status.js`, `git/checkouts.js`: pull request and checkout lookups.
- `mod.schema.json`: the mod.json settings.
- `mod.json`: the mod's name (`adam-sidebar`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: `git`, `gh pr list`, and PowerShell scripts that read `~/.claude/projects` and `~/.cursor/chats`.

## Watch out

- Needs `gh` for the pull request colours; turn them off in Settings without it.
- Each reading starts PowerShell for about a second of CPU.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-sidebar` passes.
- A background reader (`sessions.ps1`) matches live Claude Code sessions to Herdr's agents: every 5 seconds while an agent works, at once when one changes state, once a minute otherwise. Both intervals are in ADAM Settings (try it).
- Pull request colours come from `gh pr list`, cached for a minute (try it).
- Settings: spaces and agents as tabs or stacked, whether agents are named after their tab or the terminal title, Git retry (try it).
