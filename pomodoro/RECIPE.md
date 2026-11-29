# Pomodoro

Focus rounds that quiet the noise. A timer with a ring, break ideas and statistics per space. Presets: Classic (25 / 5 / 15) and Deep work (50 / 10 / 20); the lengths and the number of rounds are yours. While a focus round runs, Herdr's sounds and the outside notifications stay quiet, and a break summary lists what finished.

![Pomodoro](preview.png)

## What you see

- Three pages (Timer, Stats, Settings): a big ring with the time left, the phase, controls, and today's rounds.

## How it behaves

- The panel only draws shared state and sends requests; the clock is the engine in the status mod, so it keeps running with the panel closed.
- The ring is a set of 101 SVG frames the panel picks by time left.

## Built from

- `mods/adam-pomodoro/main.js`: the panel; `ring/`: the frames; `icons/`.
- `scripts/make-ring.js` builds the frames.
- `mod.json`: the mod's name (`adam-pomodoro`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- It runs no programs and makes no network requests.

## Watch out

- Needs the status mod for the clock and the notifications.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Nothing here runs a program or opens the network, so the files are safe to read and copy as they are.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-pomodoro` passes.
- The panel only draws shared state and sends requests; the clock is the engine in the status mod, so it keeps running with the panel closed (try it).
- The ring is a set of 101 SVG frames the panel picks by time left (try it).
