# System monitor

## What you see

- A 300 × 204 popup: this PC and battery, then four rows with a bar and a graph each.

## How it behaves

- Colour goes calm → warning → urgent as a resource fills. Interval and history length are in ADAM Settings.

## Built from

- `mods/adam-monitor/main.js`: the card; `sample.ps1`: one reading as JSON.
- `mod.json`: the overlay or panel settings.
- Settings: the **System monitor** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Windows only (PowerShell and performance counters).
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

`powershell.exe -File sample.ps1` for each reading.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-monitor` passes.
- The behaviour listed above works in the ADAM layout.
