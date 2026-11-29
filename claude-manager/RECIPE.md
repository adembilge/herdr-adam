# Claude Manager

Switch Claude Code's parts on and off. Every skill, command, agent, MCP server, hook and plugin that Claude Code loads from `~/.claude`, on or off. Type to filter, `Tab` for the kind, `↑`/`↓` and `Enter` (or click) to flip. Save a set of switches as a profile and bring it back with `⌘1-9` / `Ctrl+1-9`. New Claude Code sessions pick a change up; a session already running keeps what it loaded.

![Claude Manager](preview.png)

## What you see

- A 1040 × 585 dialog with a search box, six kind tabs with counts, and two-line rows with a switch at the right.

## How it behaves

- Switches are written the way Claude Code understands them: `skillOverrides`, `permissions.deny` `Agent(name)`, `deniedMcpServers`, `enabledPlugins`, `disableAllHooks`. One hook with no native switch is stashed and put back in place.

## Built from

- `mods/adam-claude-manager/main.js`: the dialog; `kit.js`: UI parts.
- `manage.py`: reads and writes `~/.claude`; `tests/test_manage.py`.
- `mod.json`: the mod's name (`adam-claude-manager`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: `py -3 manage.py list` and `manage.py <switch>` against `~/.claude`.

## Watch out

- Writes to `~/.claude/settings.json`; the script only edits the keys above.
- Needs Python 3 (`py -3`).
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-claude-manager` passes.
- Switches are written the way Claude Code understands them: `skillOverrides`, `permissions.deny` `Agent(name)`, `deniedMcpServers`, `enabledPlugins`, `disableAllHooks`. One hook with no native switch is stashed and put back in place (try it).
