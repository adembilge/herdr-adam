# Tabs

A tab bar that wraps and remembers. Tabs you can drag, on as many lines as needed, and a toolbar at the right for the panels (Files, Changes, Notes, Pomodoro, Themes…) with a ⋮ menu. A tab running Claude Code or Cursor is named after its session. A small number on the Changes icon counts changed files, and a keep-awake switch keeps the screen on.

![Tabs](preview.png)

## What you see

- Pills for tabs with a close button and a status dot, a + to add one, and the toolbar buttons with the active panel highlighted.

## How it behaves

- Hold a tab for the drag delay (400 ms by default) to move it.
- The toolbar shows the buttons you choose, saved per layout; a panel button shows or hides the panel and selects its page.
- Keep awake uses Windows' own power settings and runs nothing in the background.

## Built from

- `mods/adam-tabs/main.js` and `views/`: tab bar, menu, drags, awake switch, arrangement.
- `actions/`: the toolbar engine and the tab naming.
- `settings.js`, `mod.schema.json`: the settings.
- `mod.json`: the mod's name (`adam-tabs`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: A few short commands; the keep-awake switch changes Windows' power settings.

## Watch out

- Names come from the sidebar's session reader, so they need that mod.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-tabs` passes.
- Hold a tab for the drag delay (400 ms by default) to move it (try it).
- The toolbar shows the buttons you choose, saved per layout; a panel button shows or hides the panel and selects its page (try it).
- Keep awake uses Windows' own power settings and runs nothing in the background (try it).
