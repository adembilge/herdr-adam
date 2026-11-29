# Ports

See what listens. Stop what should not.

<img src="preview.png" alt="Ports" width="100%">

Local TCP listeners and UDP sockets, grouped by the process that owns them. Favourite a port, open it in the browser, copy a value, or end the owning process (it asks first). Keys: `j`/`k` move, `space` expands, `enter` opens, `f` favourites, `n` adds a favourite, `e` sets a URL, `x` ends a process, `c` copies, `t`/`u`/`m`/`a` filter, `/` and `p` search, `s` sorts, `r` refreshes. The gear or `,` opens its settings, where each key can be turned off or moved. Windows and macOS.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/ports
```

Or by hand: copy `mods/adam-portal` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-portal
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
