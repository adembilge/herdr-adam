# Status bar

## What you see

- Left: model, effort, a context bar with its percentage, the usage chip. Right: Spotify, the working-agents ring and count, the pulse icon, the palette icon.

## How it behaves

- Claude's numbers come from Claude Code's `statusLine` command: `claude-statusline.js` writes `data/adam-claude/<terminal>.json`, which the bar reads once a second.
- Cursor's numbers come from `cursor/hooks/adam-usage.js` and, for plan usage, Cursor's own API with a token you connect once from the Usage card. The token is stored encrypted for your Windows account (DPAPI) and sent only to `api2.cursor.sh`.
- An agent that finishes or is blocked while Herdr is hidden gets a Windows notification.

## Built from

- `mods/adam-status/main.js`: the bar.
- `claude-statusline.js`, `cursor-context.js`: reading Claude and Cursor numbers.
- `pomodoro.js`, `pomo-state.js`: the timer engine.
- `notify.js`, `win-toast.ps1`, `toast-go.ps1`: notifications.
- `mods/adam-claude`: the context and usage cards.
- `cursor/`: Cursor hooks (`hooks.json`, `hooks/adam-usage.js`, `hooks/herdr-status.ps1`) to copy to `~/.cursor/`.
- `mod.json`: the overlay or panel settings.
- Settings: the **Status bar** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- For Claude numbers, set Claude Code's `statusLine` to run `claude-statusline.js`.
- Cursor hooks use `%USERPROFILE%`; copy them to `~/.cursor/` yourself.
- The Cursor usage request can be switched off in Settings; then no request is made at all.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

PowerShell for notifications, token reading and the Pomodoro; one HTTPS request to `api2.cursor.sh` if you connect Cursor.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-status` passes for every mod of the folder.
- The behaviour listed above works in the ADAM layout.
