<h1 align="center">ADAM</h1>

<p align="center"><em>A workspace for coding agents, built on Herdr.</em></p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-green"></a>
  <img alt="Windows" src="https://img.shields.io/badge/platform-Windows-0078d4">
  <img alt="22 mods" src="https://img.shields.io/badge/mods-22-7957b5">
  <a href="https://github.com/adembilge/herdr-adam/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/adembilge/herdr-adam?style=flat&logo=github"></a>
  <a href="https://github.com/adembilge/herdr-adam/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/adembilge/herdr-adam"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#mods">Mods</a> ·
  <a href="#layout-and-themes">Layout and themes</a> ·
  <a href="#license">License</a>
</p>

<p align="center">
  <img src="docs/hero.png" alt="ADAM: a sidebar of spaces, a tab bar, a terminal, a Git panel and a status bar in the Herdr desktop app" width="860">
</p>

## Contents

| Workspace | Tools | Extras |
| --- | --- | --- |
| [Settings](#adam-settings) | [Git](#github) | [Spotify](#spotify) |
| [Sidebar](#sidebar) | [Files](#files) | [Lichess](#lichess) |
| [Tabs](#tabs) | [Notes](#notes) | [Ports](#ports) |
| [Status bar](#status-bar) | [Pomodoro](#pomodoro) | [System monitor](#system-monitor) |
| [Themes](#themes) | [Sessions](#sessions) | [Claude Manager](#claude-manager) |
| [Theme editor](#theme-editor) | [Notifications](#notifications) | [Other parts](#other-parts) |

## Install

You need the Herdr desktop app, Git and PowerShell on Windows.

```powershell
git clone https://github.com/adembilge/herdr-adam.git
cd herdr-adam
.\scripts\sync.ps1
herdr-app do layout.switch '{"name":"adam"}'
```

`sync.ps1` copies the layout, the themes and every mod into `~/.config/herdr-app`, and Herdr hot-reloads them. Run it again after every `git pull`. It never touches what you set in [ADAM Settings](#adam-settings).

Want a single mod? Copy `mods/<name>` into `~/.config/herdr-app/mods/` and run `herdr-app check` on it.

## Mods

Each folder in [`mods/`](mods/) is one mod.

### ADAM Settings

<img src="docs/settings.png" alt="ADAM Settings" width="100%">

Every adjustable thing of every mod in one window, opened by the **ADAM** button in the sidebar. Tabs, a search box, a reset for each row. Changes are saved as you make them, and a sync never wipes them. `mods/adam-settings`

### Sidebar

<img src="docs/sidebar.png" alt="Sidebar" width="100%">

Spaces and agents in one list. A space takes the colour of its pull request, an agent row shows what it is working on, and a right-click renames a space, sets its logo and colour, or opens a worktree. Needs `gh` for the pull request colours. `mods/adam-sidebar`, `mods/adam-chrome`

### Tabs

<img src="docs/tabs.png" alt="Tabs" width="100%">

A tab bar whose tabs wrap onto more lines and can be dragged, plus a toolbar for the panels. Tabs running Claude Code or Cursor are named after their session. `mods/adam-tabs`

### Status bar

<img src="docs/status.png" alt="Status bar" width="100%">

The model, effort and context window of the focused Claude Code or Cursor agent, the 5-hour limit, how many agents are working, and a Spotify mini player. Every part can be hidden. Cursor's plan usage uses a token you connect once, stored encrypted for your Windows account. `mods/adam-status`, `mods/adam-claude`

### GitHub

<img src="docs/git.png" alt="GitHub" width="100%">

Git and GitHub for the repository you are working in: changes, branches, a history graph, pull requests, CI runs and issues, with a diff window that stages by hunk. A background watcher tells you when CI finishes or a review arrives. Needs `git` and a logged-in `gh`. `mods/adam-git`

### Files

<img src="docs/files.png" alt="Files" width="100%">

A Git-aware file tree with a viewer for code, Markdown and PDF. Hand a file to an agent and its path goes, not its text. `mods/adam-files`

### Notes

<img src="docs/notes.png" alt="Notes" width="100%">

One Markdown note per space, saved as a plain `.md` file. Edit it with colour or preview it with tickable boxes, and send a selection to one of the space's agents. `mods/adam-notes`

### Pomodoro

<img src="docs/pomodoro.png" alt="Pomodoro" width="100%">

A focus timer with break ideas and daily statistics. The lengths are yours, and Herdr's sounds stay quiet while you focus. The clock keeps running when the panel is closed. `mods/adam-pomodoro`

### Sessions

<img src="docs/sessions.png" alt="Sessions" width="100%">

The earlier Claude Code and Cursor sessions of the folder you are in, newest first. Press one to resume it in a new tab, or rename it. `mods/adam-sessions`

### Spotify

<img src="docs/spotify.png" alt="Spotify" width="100%">

Now playing, playlists and devices for Spotify on any of your devices. It plays no audio itself; it controls Spotify through its Web API. Needs Spotify Premium. `mods/adam-spotify`

### Lichess

<img src="docs/lichess.png" alt="Lichess" width="100%">

The puzzle of the day, Lichess TV, rated games and games against the computer, with a notification when it is your move. Needs a Lichess API token to play. `mods/adam-lichess`

### Ports

<img src="docs/portal.png" alt="Ports" width="100%">

Local TCP and UDP ports grouped by the process that owns them. Favourite a port, open it in the browser, or end its process, all from the keyboard. Works on Windows and macOS. `mods/adam-portal`

### System monitor

<img src="docs/monitor.png" alt="System monitor" width="100%">

CPU, memory, GPU and disk with live graphs, one click from the status bar. `mods/adam-monitor`

### Claude Manager

<img src="docs/claude-manager.png" alt="Claude Manager" width="100%">

Every skill, command, agent, MCP server, hook and plugin that Claude Code loads, switched on or off the way Claude Code itself understands. Needs Python 3. `mods/adam-claude-manager`

### Themes

<img src="docs/themes.png" alt="Themes" width="100%">

Every theme Herdr can use, with a colour strip for each, and a System / Dark / Light switch. `mods/adam-themes`

### Theme editor

<img src="docs/theme-editor.png" alt="Theme editor" width="100%">

Make a theme from scratch or start from an existing one, with a live preview. `mods/adam-theme-editor`

### Notifications

Herdr's in-window toast becomes a Windows notification that follows Do Not Disturb. Clicking it brings Herdr forward and goes to that agent. `mods/adam-toast`

### Other parts

| Mod | What it is |
| --- | --- |
| `adam-menu` | The right-click and "new conversation" menus, and the logo and colour picker for spaces |
| `adam-pane` | A pane header with the program icon, the agent's name, the folder and its status |
| `adam-prompt` | The small "type a name" dialog used by renames |

## Layout and themes

[`layouts/adam.json`](layouts/adam.json) places the sidebar, tab bar, status bar and panels. **Islands**, every panel as its own rounded card, is a switch in Settings. [`themes/`](themes/) adds Catppuccin Latte and Mocha, GitHub Light, Gruvbox Dark, One Light and Tokyo Night to Herdr's own.

## Third-party

- **chess.js** (BSD-2-Clause) and the **cburnett chess pieces** (CC BY-SA 3.0) in Lichess: see [`mods/adam-lichess/NOTICE.md`](mods/adam-lichess/NOTICE.md).
- **pdf.js** (Apache-2.0) in Files: see [`mods/adam-files/vendor/pdfjs`](mods/adam-files/vendor/pdfjs).
- **Spotify Soloist** is downloaded from Spotify by the Spotify mod and is not part of this repository.
- Two themes come from [dougcunha/herdr-mods](https://github.com/dougcunha/herdr-mods) (MIT).

## License

[MIT](LICENSE)
