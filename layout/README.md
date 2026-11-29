# ADAM layout

The window the other mods live in, and six extra themes.

<img src="preview.png" alt="ADAM layout" width="100%">

The ADAM layout puts a sidebar of spaces and agents on the left, a tab bar on top, your terminals and agents side by side in the middle, a panel on the right (Files, Pomodoro, Notes, Sessions, Lichess, Spotify, Git) and a status bar at the bottom. Switch to it with `herdr-app do layout.switch '{"name":"adam"}'`.

The folder also holds six themes (Catppuccin Latte and Mocha, GitHub Light, Gruvbox Dark, One Light, Tokyo Night). Every other folder of this repository is a mod the layout places: `sidebar`, `tabs`, `status`, `git`, `files`, `notes`, `pomodoro`, `sessions`, `lichess`, `spotify`, `chrome`, `pane`, `menu`, `prompt` and `toast`.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout: https://github.com/adembilge/herdr-adam/tree/main/layout
```

Or by hand: copy `layout/layouts/*` into `~/.config/herdr-app/layouts/` and `layout/themes/*` into `~/.config/herdr-app/themes/`, then `herdr-app do layout.switch '{"name":"adam"}'`. Or run `scripts/sync.ps1`, which copies the layout, the themes and every mod of this repository.

`RECIPE.md` has the full details, including what it runs on your machine.
