# Prompt

One small dialog for every rename. A text box with a title. `Enter` saves, `Esc` cancels. Renaming a space or a tab opens it with the current name selected, and saving runs the command it was opened for.

![Prompt](preview.png)

## What you see

- A 420 × 190 dialog: a title, a field, **Cancel** and **Save**.

## How it behaves

- Props: `{ title, value, command: { name, args } }`. Save runs `command.name` with `args` plus `name: <text>` and closes the dialog.

## Built from

- `mods/adam-prompt/main.js`: the dialog.
- `mod.json`: the mod's name (`adam-prompt`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- It runs no programs and makes no network requests.

## Watch out

- It only runs the command it was given; it never writes anything itself.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Nothing here runs a program or opens the network, so the files are safe to read and copy as they are.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-prompt` passes.
- Props: `{ title, value, command: { name, args } }`. Save runs `command.name` with `args` plus `name: <text>` and closes the dialog (try it).
