# System monitor

CPU, memory, GPU and disk.

<img src="preview.png" alt="System monitor" width="100%">

A small card behind the pulse icon in the status bar with CPU, memory, GPU and disk, and little activity graphs. While the card is open it takes a reading every few seconds (2.5 by default); a reading is one second of PowerShell.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/monitor
```

Or by hand: copy `mods/adam-monitor` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-monitor
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
