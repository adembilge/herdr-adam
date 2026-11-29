# Lichess

## What you see

- A full board with last-move and hint highlights, and a side of buttons.

## How it behaves

- Only Lichess's documented API: live updates come from its ndjson streams, actions are plain HTTP calls.
- Playing needs an API token; the panel links to where you create it. The token is stored in a private file.

## Built from

- `mods/adam-lichess/main.js`: the panel; `game.js`: API and game state; `board.js`: the board; `chess.js`: chess.js (BSD-2).
- `pieces/`: the cburnett pieces (CC BY-SA 3.0).
- `mod.json`: the overlay or panel settings.
- Settings: the **Lichess** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Uses `curl` from Windows and `sh` from Git for Windows (`C:/Program Files/Git/usr/bin`).
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

`curl` streams started through Git's `sh`, and `kill` to stop them.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-lichess` passes.
- The behaviour listed above works in the ADAM layout.
