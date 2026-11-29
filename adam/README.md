# ADAM layout

The layout, the theme files and the small parts the other mods share.

<img src="preview.png" alt="ADAM layout" width="100%">

The ADAM layout puts a sidebar of spaces and agents on the left, a tab bar on top, your terminal in the middle, a panel on the right (Files, Pomodoro, Notes, Sessions, Lichess, Spotify, Git) and a status bar at the bottom. Switch to it with `herdr-app do layout.switch '{"name":"adam"}'`.

The folder also holds six themes (Catppuccin Latte and Mocha, GitHub Light, Gruvbox Dark, One Light, Tokyo Night) and the parts every other mod uses: the brand row and the **ADAM** / **Herdr** buttons (`adam-chrome`), the right-click menus (`adam-menu`), the pane header (`adam-pane`), the rename dialog (`adam-prompt`) and the Windows notification (`adam-toast`).

## Parts

### Brand row and footer (`adam-chrome`)

<img src="preview-chrome.png" alt="Brand row and footer" width="100%">

### Menus (`adam-menu`)

<img src="preview-menu.png" alt="Menus" width="100%">

### Pane header (`adam-pane`)

<img src="preview-pane.png" alt="Pane header" width="100%">

### Prompt (`adam-prompt`)

<img src="preview-prompt.png" alt="Prompt" width="100%">

### Notifications (`adam-toast`)

<img src="preview-toast.png" alt="Notifications" width="100%">

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout: https://github.com/adembilge/herdr-adam/tree/main/adam
```

Or by hand: Copy `adam/layouts/*` into `~/.config/herdr-app/layouts/`, `adam/themes/*` into `~/.config/herdr-app/themes/` and every folder of `adam/mods/` into `~/.config/herdr-app/mods/`, then `herdr-app do layout.switch '{"name":"adam"}'`. Or run `scripts/sync.ps1`, which does all of it for every folder of this repository.

`RECIPE.md` has the full details, including what it runs on your machine.
