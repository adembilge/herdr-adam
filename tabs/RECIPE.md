# Tabs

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
- `mod.json`: the overlay or panel settings.
- Settings: the **Tabs** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Names come from the sidebar's session reader, so they need that mod.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

A few short commands; the keep-awake switch changes Windows' power settings.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-tabs` passes.
- The behaviour listed above works in the ADAM layout.
