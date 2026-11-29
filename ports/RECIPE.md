# Ports

## What you see

- A 860-wide window with a search box, a port filter, TCP / UDP / star / address filters, sorting, and the process list.

## How it behaves

- Rescans every 5 seconds (adjustable). Ending a process asks it to quit and waits, then offers to force it.

## Built from

- `mods/adam-portal/main.js`: the window; `scan.js`: the scan; `kit/`: shared UI parts.
- Settings: `mod.json` (`refresh`, `star`), overridden by `~/.config/herdr-app/adam-portal.json` and ADAM Settings.
- `mod.json`: the overlay or panel settings.
- Settings: the **Ports** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Ending a system process is not undoable; it asks first.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

The operating system's own commands to list listening ports, and its process-kill for the ones you end.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-portal` passes.
- The behaviour listed above works in the ADAM layout.
