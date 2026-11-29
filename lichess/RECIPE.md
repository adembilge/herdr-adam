# Lichess

Puzzles and games without leaving Herdr. Two pages: **Puzzle** (the puzzle of the day, hints, next puzzle by theme) and **Play** (quick pairing, rated or casual, games against the computer at a strength and time you choose, your ongoing games). Lichess TV is there too. A notification tells you when it is your move or someone challenges you.

![Lichess](preview.png)

## What you see

- A full board with last-move and hint highlights, and a side of buttons.

## How it behaves

- Only Lichess's documented API: live updates come from its ndjson streams, actions are plain HTTP calls.
- Playing needs an API token; the panel links to where you create it. The token is stored in a private file.

## Built from

- `mods/adam-lichess/main.js`: the panel; `game.js`: API and game state; `board.js`: the board; `chess.js`: chess.js (BSD-2).
- `pieces/`: the cburnett pieces (CC BY-SA 3.0).
- `mod.json`: the mod's name (`adam-lichess`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: `curl` streams started through Git's `sh`, and `kill` to stop them.

## Watch out

- Uses `curl` from Windows and `sh` from Git for Windows (`C:/Program Files/Git/usr/bin`).
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-lichess` passes.
- Only Lichess's documented API: live updates come from its ndjson streams, actions are plain HTTP calls (try it).
- Playing needs an API token; the panel links to where you create it. The token is stored in a private file (try it).
