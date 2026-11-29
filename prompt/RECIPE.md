# Prompt

## What you see

- A 420 × 190 dialog: a title, a field, **Cancel** and **Save**.

## How it behaves

- Props: `{ title, value, command: { name, args } }`. Save runs `command.name` with `args` plus `name: <text>` and closes the dialog.

## Built from

- `mods/adam-prompt/main.js`: the dialog.
- `mod.json`: the overlay or panel settings.
- Settings: the **Prompt** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- It only runs the command it was given; it never writes anything itself.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

Nothing.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-prompt` passes.
- The behaviour listed above works in the ADAM layout.
