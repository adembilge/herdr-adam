# Sidebar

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
- `mod.json`: the overlay or panel settings.
- Settings: the **Sidebar** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Needs `gh` for the pull request colours; turn them off in Settings without it.
- Each reading starts PowerShell for about a second of CPU.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

`git`, `gh pr list`, and PowerShell scripts that read `~/.claude/projects` and `~/.cursor/chats`.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-sidebar` passes.
- The behaviour listed above works in the ADAM layout.
