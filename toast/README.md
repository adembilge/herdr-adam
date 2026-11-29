# Notifications

A real Windows notification for every agent.

<img src="preview.png" alt="Notifications" width="100%">

Herdr's in-window toast is replaced by a Windows notification, so it looks the same wherever you are and follows Do Not Disturb. Clicking it brings Herdr forward and goes to that agent. Herdr still plays its own sound.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/toast
```

Or by hand: copy `mods/adam-toast` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-toast
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
