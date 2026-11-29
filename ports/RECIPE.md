# Ports

See what listens. Stop what should not. Local TCP listeners and UDP sockets, grouped by the process that owns them. Favourite a port, open it in the browser, copy a value, or end the owning process (it asks first). Keys: `j`/`k` move, `space` expands, `enter` opens, `f` favourites, `n` adds a favourite, `e` sets a URL, `x` ends a process, `c` copies, `t`/`u`/`m`/`a` filter, `/` and `p` search, `s` sorts, `r` refreshes. The gear or `,` opens its settings, where each key can be turned off or moved. Windows and macOS.

![Ports](preview.png)

## What you see

- A 860-wide window with a search box, a port filter, TCP / UDP / star / address filters, sorting, and the process list.

## How it behaves

- Rescans every 5 seconds (adjustable). Ending a process asks it to quit and waits, then offers to force it.

## Built from

- `mods/adam-portal/main.js`: the window; `scan.js`: the scan; `kit/`: shared UI parts.
- Settings: `mod.json` (`refresh`, `star`), overridden by `~/.config/herdr-app/adam-portal.json` and ADAM Settings.
- `mod.json`: the mod's name (`adam-portal`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: The operating system's own commands to list listening ports, and its process-kill for the ones you end.

## Watch out

- Ending a system process is not undoable; it asks first.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-portal` passes.
- Rescans every 5 seconds (adjustable). Ending a process asks it to quit and waits, then offers to force it (try it).
