# Claude cards

## What you see

- A 250-wide popup with a bar and rows of numbers; another with two limit bars and when each resets.

## How it behaves

- Display only: props are `{ kind: "context" | "usage", data }`, where `data` is what Claude Code (or the Cursor hook) reports.
- The Cursor token is read from the clipboard, checked for the shape of a token, stored encrypted for this Windows account (DPAPI) and never shown or logged.

## Built from

- `mods/adam-claude/main.js`: both cards and the token buttons.
- `mod.json`: the overlay or panel settings.
- Settings: the **Claude cards** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Needs the status bar (the `status` folder), which opens it with the data.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

PowerShell to store and forget the Cursor token.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-claude` passes.
- The behaviour listed above works in the ADAM layout.
