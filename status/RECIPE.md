# Status bar

Know what your agent is doing. The bar at the bottom shows, for the focused Claude Code or Cursor agent, the model, the effort, how full the context window is and the 5-hour limit. Click context or usage for a card with the numbers (see `claude`). It also holds a Spotify mini player, a counter of working agents, a system monitor button and the command palette button. Each part can be hidden in ADAM Settings.

![Status bar](preview.png)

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
- `cursor/`: Cursor hooks (`hooks.json`, `hooks/adam-usage.js`, `hooks/herdr-status.ps1`) to copy to `~/.cursor/`.
- `mod.json`: the mod's name (`adam-status`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: PowerShell for notifications, token reading and the Pomodoro; one HTTPS request to `api2.cursor.sh` if you connect Cursor.

## Watch out

- For Claude numbers, set Claude Code's `statusLine` to run `claude-statusline.js`.
- Cursor hooks use `%USERPROFILE%`; copy them to `~/.cursor/` yourself.
- The Cursor usage request can be switched off in Settings; then no request is made at all.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-status` passes.
- Claude's numbers come from Claude Code's `statusLine` command: `claude-statusline.js` writes `data/adam-claude/<terminal>.json`, which the bar reads once a second (try it).
- Cursor's numbers come from `cursor/hooks/adam-usage.js` and, for plan usage, Cursor's own API with a token you connect once from the Usage card. The token is stored encrypted for your Windows account (DPAPI) and sent only to `api2.cursor.sh` (try it).
- An agent that finishes or is blocked while Herdr is hidden gets a Windows notification (try it).
