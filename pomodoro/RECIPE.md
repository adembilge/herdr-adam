# Pomodoro

## What you see

- Three pages (Timer, Stats, Settings): a big ring with the time left, the phase, controls, and today's rounds.

## How it behaves

- The panel only draws shared state and sends requests; the clock is the engine in the status mod, so it keeps running with the panel closed.
- The ring is a set of 101 SVG frames the panel picks by time left.

## Built from

- `mods/adam-pomodoro/main.js`: the panel; `ring/`: the frames; `icons/`.
- `scripts/make-ring.js` builds the frames.
- `mod.json`: the overlay or panel settings.
- Settings: the **Pomodoro** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Needs the status mod for the clock and the notifications.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

Nothing; the engine lives in the status mod.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-pomodoro` passes.
- The behaviour listed above works in the ADAM layout.
