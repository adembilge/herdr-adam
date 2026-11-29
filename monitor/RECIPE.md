# System monitor

CPU, memory, GPU and disk. A small card behind the pulse icon in the status bar with CPU, memory, GPU and disk, and little activity graphs. While the card is open it takes a reading every few seconds (2.5 by default); a reading is one second of PowerShell.

![System monitor](preview.png)

## What you see

- A 300 × 204 popup: this PC and battery, then four rows with a bar and a graph each.

## How it behaves

- Colour goes calm → warning → urgent as a resource fills. Interval and history length are in ADAM Settings.

## Built from

- `mods/adam-monitor/main.js`: the card; `sample.ps1`: one reading as JSON.
- `mod.json`: the mod's name (`adam-monitor`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: `powershell.exe -File sample.ps1` for each reading.

## Watch out

- Windows only (PowerShell and performance counters).
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-monitor` passes.
- Colour goes calm → warning → urgent as a resource fills. Interval and history length are in ADAM Settings (try it).
