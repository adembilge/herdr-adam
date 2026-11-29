# Lichess

Puzzles and games without leaving Herdr.

<img src="preview.png" alt="Lichess" width="100%">

Two pages: **Puzzle** (the puzzle of the day, hints, next puzzle by theme) and **Play** (quick pairing, rated or casual, games against the computer at a strength and time you choose, your ongoing games). Lichess TV is there too. A notification tells you when it is your move or someone challenges you.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/lichess
```

Or by hand: copy `mods/adam-lichess` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-lichess
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
