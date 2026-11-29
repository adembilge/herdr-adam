# Claude Manager

## What you see

- A 1040 × 585 dialog with a search box, six kind tabs with counts, and two-line rows with a switch at the right.

## How it behaves

- Switches are written the way Claude Code understands them: `skillOverrides`, `permissions.deny` `Agent(name)`, `deniedMcpServers`, `enabledPlugins`, `disableAllHooks`. One hook with no native switch is stashed and put back in place.

## Built from

- `mods/adam-claude-manager/main.js`: the dialog; `kit.js`: UI parts.
- `manage.py`: reads and writes `~/.claude`; `tests/test_manage.py`.
- `mod.json`: the overlay or panel settings.
- Settings: the **Claude Manager** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Writes to `~/.claude/settings.json`; the script only edits the keys above.
- Needs Python 3 (`py -3`).
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

`py -3 manage.py list` and `manage.py <switch>` against `~/.claude`.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-claude-manager` passes.
- The behaviour listed above works in the ADAM layout.
