# Pomodoro

Focus rounds that quiet the noise.

<img src="preview.png" alt="Pomodoro" width="100%">

A timer with a ring, break ideas and statistics per space. Presets: Classic (25 / 5 / 15) and Deep work (50 / 10 / 20); the lengths and the number of rounds are yours. While a focus round runs, Herdr's sounds and the outside notifications stay quiet, and a break summary lists what finished.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/pomodoro
```

Or by hand: copy `mods/adam-pomodoro` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-pomodoro
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
