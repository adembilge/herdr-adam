# Notes

One Markdown note for every space. Go to a space and its note is the one shown. Edit the Markdown, coloured as you write it, and it saves itself a moment after you stop typing; or switch to **Preview** and tick the `- [ ]` boxes.

![Notes](preview.png)

## What you see

- A header with the space name and an Edit / Preview switch, then the note.

## How it behaves

- Notes are plain files: `data/adam-notes/<space>.md` in the Herdr home. A change made elsewhere is picked up every few seconds.
- Autosave delay, outside-edit check, font size, wrapping and line numbers are in ADAM Settings.

## Built from

- `mods/adam-notes/main.js`: the panel.
- `panel-shown.js`: skips work while the panel is hidden.
- `mod.json`: the mod's name (`adam-notes`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- It runs no programs and makes no network requests.

## Watch out

- Hidden, the panel does nothing; it catches up on the first tick after it shows again.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Nothing here runs a program or opens the network, so the files are safe to read and copy as they are.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-notes` passes.
- Notes are plain files: `data/adam-notes/<space>.md` in the Herdr home. A change made elsewhere is picked up every few seconds (try it).
- Autosave delay, outside-edit check, font size, wrapping and line numbers are in ADAM Settings (try it).
