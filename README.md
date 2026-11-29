<h1 align="center">ADAM</h1>

<p align="center"><em>A workspace for coding agents, built on Herdr.</em></p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-green"></a>
  <img alt="Windows" src="https://img.shields.io/badge/platform-Windows-0078d4">
  <img alt="16 mods" src="https://img.shields.io/badge/folders-16-7957b5">
  <a href="https://github.com/adembilge/herdr-adam/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/adembilge/herdr-adam?style=flat&logo=github"></a>
  <a href="https://github.com/adembilge/herdr-adam/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/adembilge/herdr-adam"></a>
</p>

<p align="center">
  <a href="#mods">Mods</a> ·
  <a href="#install-by-hand">Install by hand</a> ·
  <a href="#license">License</a>
</p>

<p align="center">
  <img src="docs/hero.png" alt="ADAM: a sidebar of spaces, a tab bar, a terminal, a Git panel and a status bar in the Herdr desktop app" width="860">
</p>

Mods and a layout for the Herdr desktop app. Each folder is one mod (or a small group that belongs together), and its page says what it does, what it needs and how to install it. Everything that can be adjusted is in one place: the **ADAM** button at the bottom of the sidebar opens [ADAM Settings](#adam-settings).

> Made for **Windows**. Several mods start PowerShell (the system monitor, notifications, the session reader), so they do not run on macOS or Linux. [Ports](#ports) also works on macOS.

## Contents

| Workspace | Tools | Extras |
| --- | --- | --- |
| [ADAM layout](#adam-layout) | [GitHub](#github) | [Spotify](#spotify) |
| [ADAM Settings](#adam-settings) | [Files](#files) | [Lichess](#lichess) |
| [Sidebar](#sidebar) | [Notes](#notes) | [Ports](#ports) |
| [Tabs](#tabs) | [Pomodoro](#pomodoro) | [System monitor](#system-monitor) |
| [Status bar](#status-bar) | [Sessions](#sessions) | [Claude Manager](#claude-manager) |
| [Themes](#themes) |  |  |

## Mods

### [ADAM layout](adam/)

<a href="adam/"><img src="adam/preview.png" alt="ADAM layout" width="720"></a>

The layout, six extra themes and the small parts every mod shares: a sidebar, a tab bar, your terminal, a right panel and a status bar.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout: https://github.com/adembilge/herdr-adam/tree/main/adam
```

---

### [ADAM Settings](settings/)

<a href="settings/"><img src="settings/preview.png" alt="ADAM Settings" width="720"></a>

Every adjustable thing of every mod in one window, opened by the **ADAM** button. Tabs, search, a reset for each row; saved as you change them.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/settings
```

---

### [Sidebar](sidebar/)

<a href="sidebar/"><img src="sidebar/preview.png" alt="Sidebar" width="720"></a>

Spaces and agents in one list. A space takes the colour of its pull request, an agent row shows what it is working on, and a right-click renames, sets a logo or opens a worktree.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/sidebar
```

---

### [Tabs](tabs/)

<a href="tabs/"><img src="tabs/preview.png" alt="Tabs" width="720"></a>

A tab bar whose tabs wrap onto more lines and can be dragged, plus a toolbar for the panels. Tabs running Claude Code or Cursor are named after their session.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/tabs
```

---

### [Status bar](status/)

<a href="status/"><img src="status/preview.png" alt="Status bar" width="720"></a>

The model, effort and context window of the focused Claude Code or Cursor agent, the 5-hour limit, a counter of working agents and a Spotify mini player.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/status
```

---

### [GitHub](git/)

<a href="git/"><img src="git/preview.png" alt="GitHub" width="720"></a>

Git and GitHub for the repository you are in: changes, branches, a history graph, pull requests, CI and issues, with a diff window that stages by hunk.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/git
```

---

### [Files](files/)

<a href="files/"><img src="files/preview.png" alt="Files" width="720"></a>

A Git-aware file tree with a viewer for code, Markdown and PDF. Hand a file to an agent and its path goes, not its text.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/files
```

---

### [Notes](notes/)

<a href="notes/"><img src="notes/preview.png" alt="Notes" width="720"></a>

One Markdown note per space, saved as a plain `.md` file. Edit with colour or preview with tickable boxes, and send a selection to an agent.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/notes
```

---

### [Pomodoro](pomodoro/)

<a href="pomodoro/"><img src="pomodoro/preview.png" alt="Pomodoro" width="720"></a>

A focus timer with break ideas and daily statistics. Herdr's sounds stay quiet while you focus.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/pomodoro
```

---

### [Sessions](sessions/)

<a href="sessions/"><img src="sessions/preview.png" alt="Sessions" width="720"></a>

The earlier Claude Code and Cursor sessions of your folder. Press one to resume it in a new tab.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/sessions
```

---

### [Spotify](spotify/)

<a href="spotify/"><img src="spotify/preview.png" alt="Spotify" width="720"></a>

Now playing, playlists and devices for Spotify on any of your devices, with a mini player in the status bar. Needs Spotify Premium.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/spotify
```

---

### [Lichess](lichess/)

<a href="lichess/"><img src="lichess/preview.png" alt="Lichess" width="720"></a>

The puzzle of the day, Lichess TV, rated games and games against the computer, with a notification when it is your move.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/lichess
```

---

### [Ports](ports/)

<a href="ports/"><img src="ports/preview.png" alt="Ports" width="720"></a>

Local TCP and UDP ports grouped by the process that owns them. Favourite a port, open it in the browser or end its process from the keyboard.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/ports
```

---

### [System monitor](monitor/)

<a href="monitor/"><img src="monitor/preview.png" alt="System monitor" width="720"></a>

CPU, memory, GPU and disk with live graphs, one click from the status bar.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/monitor
```

---

### [Claude Manager](claude-manager/)

<a href="claude-manager/"><img src="claude-manager/preview.png" alt="Claude Manager" width="720"></a>

Every skill, command, agent, MCP server, hook and plugin that Claude Code loads, switched on or off the way Claude Code itself understands.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/claude-manager
```

---

### [Themes](themes/)

<a href="themes/"><img src="themes/preview.png" alt="Themes" width="720"></a>

Every theme Herdr can use with a colour strip each, and an editor to make your own with a live preview.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/themes
```

## Install by hand

Copy a mod's `mods/<name>` folder (or symlink it) into `~/.config/herdr-app/mods/` and check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-notes
```

Each folder has a `RECIPE.md` with the full details, including what it runs on your machine.

To install everything at once, clone the repository and run the sync script. It copies the layout, the themes and every mod into `~/.config/herdr-app`, keeps the theme you picked, and never touches what you set in ADAM Settings:

```powershell
git clone https://github.com/adembilge/herdr-adam.git
cd herdr-adam
.scriptssync.ps1
herdr-app do layout.switch '{"name":"adam"}'
```

Run `sync.ps1` again after every `git pull`. You need the Herdr desktop app, Git and PowerShell on Windows.

## Third-party

- **chess.js** (BSD-2-Clause) and the **cburnett chess pieces** (CC BY-SA 3.0) in Lichess: see [`lichess/mods/adam-lichess/NOTICE.md`](lichess/mods/adam-lichess/NOTICE.md).
- **pdf.js** (Apache-2.0) in Files: see [`files/mods/adam-files/vendor/pdfjs`](files/mods/adam-files/vendor/pdfjs).
- **Spotify Soloist** is downloaded from Spotify by the Spotify mod and is not part of this repository.
- Two themes come from [dougcunha/herdr-mods](https://github.com/dougcunha/herdr-mods) (MIT).

## License

[MIT](LICENSE)
