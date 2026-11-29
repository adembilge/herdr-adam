# herdr-adam

**ADAM** is a set of mods, one layout and a few themes for the Herdr desktop app. It turns Herdr into a workspace built around coding agents: a sidebar of spaces and agents, a tab bar, a Git/GitHub panel, a file browser, notes, a Pomodoro timer, Spotify, Lichess, a system monitor, a port manager and a status bar that shows what Claude Code and Cursor are doing.

Each folder in [`mods/`](mods/) is one mod. The sections below say what a mod does, what it needs and what you can change in it. Everything that can be adjusted is in one place: the **ADAM** button at the bottom of the sidebar opens [ADAM Settings](#adam-settings).

> Made for **Windows**. Several mods start PowerShell (the system monitor, notifications, the session reader), so they do not run on macOS or Linux. [Ports](#portal) also works on macOS.

---

## Contents

- [Install](#install)
- [Mods](#mods): [Settings](#adam-settings) · [Sidebar](#sidebar) · [Tabs](#tabs) · [Status bar](#status-bar) · [Git](#git) · [Files](#files) · [Notes](#notes) · [Pomodoro](#pomodoro) · [Sessions](#sessions) · [Spotify](#spotify) · [Lichess](#lichess) · [Portal](#portal) · [System monitor](#system-monitor) · [Claude Manager](#claude-manager) · [Themes](#themes) · [Theme editor](#theme-editor) · [Notifications](#notifications) · [Parts](#parts-you-do-not-open-yourself)
- [Layout and themes](#layout-and-themes)
- [Cursor hooks](#cursor-hooks)
- [Hacking](#hacking)
- [Third-party](#third-party)
- [License](#license)

---

## Install

You need the Herdr desktop app, Git and PowerShell on Windows. Node.js is needed only for the layout's theme-keeping step. Some mods use extra tools; each section says which.

```powershell
git clone https://github.com/adembilge/herdr-adam.git
cd herdr-adam
.\scripts\sync.ps1
```

`sync.ps1` copies the layout, the themes and every mod into `~/.config/herdr-app`. Herdr hot-reloads them, so run it again after every `git pull`. It keeps the theme you picked in the layout and it does not touch what you set in ADAM Settings.

Then switch to the layout:

```sh
herdr-app do layout.switch '{"name":"adam"}'
```

To use a single mod, copy its folder from `mods/<name>` into `~/.config/herdr-app/mods/` and check that it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-notes
```

---

## Mods

### ADAM Settings

`mods/adam-settings`

<img src="docs/adam-settings.png" width="720" alt="ADAM Settings">

One window for every adjustable thing in every mod. Open it with the **ADAM** button in the sidebar footer.

- Tabs on the left, grouped into **Application**, **Panels** and **Bars and extras**, plus a search box that looks through every setting.
- Each row has a title, a full description of what it does and a control: a switch, a set of choices, or a number you can step with − / + or type in.
- A row that differs from its default is marked and can be reset on its own; a tab can be reset as a whole.
- Changes are saved as you make them in Herdr's own persisted state (`adam.cfg`). The mods read their values from there, so nothing is written into the mods' files and `sync.ps1` never wipes your choices.

| Tab | What it holds |
| --- | --- |
| Appearance | Refined typography, Islands layout, links to Themes and the theme editor |
| Notifications | Notifications outside the app, GitHub / Lichess notifications, muting during focus |
| Sidebar, Tabs, Files | Refresh intervals, tab widths and drag delay, how agents are named, Markdown mode |
| GitHub, Notes, Pomodoro | Watcher interval, autosave, editor font, round lengths |
| Spotify, Lichess, Ports, System monitor | Polling intervals, idle stop, scan interval, graph history |
| Status bar, Claude Manager | Which parts of the bar show, Cursor usage refresh |

Two small details: settings marked *applies on reopen* are read when that panel or popup is opened again, and rows marked *needs gh* or *needs cursor* depend on the GitHub CLI or a Cursor token.

### Sidebar

`mods/adam-sidebar` · `mods/adam-chrome`

Spaces and agents in one block, a footer and a right-panel toggle.

- Spaces with their tabs and agents beneath them, or spaces and agents as two tabs.
- A space's colour follows the state of its pull request (open, draft, merged, failing checks), read through the GitHub CLI.
- Each agent row shows the task it is working on, or its last prompt, from the Claude Code and Cursor session reader.
- Right-click menus: rename, edit logo and background colour, worktrees, new conversation (Claude Code, Cursor, Antigravity or a plain terminal).
- Collapses to a narrow rail. `adam-chrome` draws the brand row, the Search button and the **ADAM** / **Herdr** buttons.

Needs: `gh` for the pull request colours (turn them off in Settings if you do not have it).

### Tabs

`mods/adam-tabs`

<img src="docs/adam-tabs.png" width="340" alt="Tabs">

A tab bar with draggable tabs that wrap onto more lines, plus a toolbar for panels with a ⋮ menu.

- Tabs running Claude Code or Cursor are named after their session.
- The toolbar shows which panel buttons you want (Files, Changes, Notes and so on), saved per layout.
- A "keep awake" switch keeps the screen from turning off, using Windows' own power settings.
- A small number on the Changes icon shows how many files changed.

### Status bar

`mods/adam-status` · `mods/adam-claude`

<img src="docs/adam-status.png" width="900" alt="Status bar">

The bar at the bottom of the window.

- **Claude Code and Cursor:** the model, effort, how full the context window is and the 5-hour limit. Click context or usage for a card with the numbers. Cursor's plan usage comes from Cursor's own API with a token you connect once; it is stored encrypted for your Windows account and sent only to `api2.cursor.sh`.
- **Spotify mini player:** logo, title and Previous / Play / Next.
- **Working agents:** how many agents are working and how many need you.
- **System monitor** and **command palette** buttons.
- Every part can be hidden in Settings.

Needs: the `statusLine` command `claude-statusline.js` configured in Claude Code, for the Claude numbers.

### Git

`mods/adam-git`

<img src="docs/adam-git.png" width="290" alt="Git">

One panel for the repository you are working in, on GitHub and in git.

- **Changes:** unstaged, staged and untracked files as a folder tree or a flat list, commit, amend, stashes. A discarded file becomes a stash.
- **Branches:** search, switch, create, merge, fast-forward, push, delete, review against a base.
- **History:** the commit graph of every branch with GitHub marks for pull requests, workflow runs and releases.
- **PRs, CI and Issues:** lists, filters and actions as on GitHub. CI shows runs, dispatch, artifacts and failed steps.
- A diff window with side-by-side or inline view, word marks, syntax colours, staging by hunk and branch review notes.
- A background watcher tells you when CI finishes, a pull request changes, a review is requested or an issue is assigned to you.

Needs: `git` and the GitHub CLI `gh` (logged in).

### Files

`mods/adam-files`

<img src="docs/adam-files.png" width="290" alt="Files">

A read-only file browser and viewer.

- The tree in the sidebar with Git's view of it; a file opens in its own tab with changed lines tinted.
- Markdown opens as a rendered preview or as code; PDFs render with pdf.js.
- Hand a file to an agent: a running one, a sub-agent under it, or a new one. The file's path goes, not its text.
- Open in your editor or file manager from the right-click menu.

### Notes

`mods/adam-notes`

One Markdown note for every space. Go to a space and its note is the one shown.

- Edit coloured Markdown that saves itself a moment after you stop typing, or preview it with ticking `- [ ]` boxes.
- Right-click: **Send to an agent** pastes the selection (or a reference to the note) into one of the space's agents. You read it and press Enter.
- Other mods can add to the note through an inbox.
- Notes are plain `.md` files in `data/adam-notes`.

### Pomodoro

`mods/adam-pomodoro` (the clock itself runs in `mods/adam-status`, so it keeps going while the panel is closed)

<img src="docs/adam-pomodoro.png" width="290" alt="Pomodoro">

A focus timer with a ring, break ideas, statistics per space and presets (Classic 25 / 5 / 15, Deep work 50 / 10 / 20).

- Round and break lengths and the number of rounds are all adjustable.
- While a focus round runs, Herdr's sounds and outside notifications stay quiet; a break summary lists what finished.

### Sessions

`mods/adam-sessions`

The earlier Claude Code and Cursor sessions of the folder you are working in, newest first.

- Press one and it resumes in a new tab of the same space (`claude --resume`, or `agent --resume` for Cursor).
- Search by title; right-click to rename a session for real.

### Spotify

`mods/adam-spotify`

Now playing, playlists and devices for the Spotify app on any of your devices. It plays no audio itself: it remote-controls Spotify through the Web API.

Needs: Spotify **Premium**. The optional helper player is Spotify's own Soloist, downloaded from Spotify's site on first use, with your own Soloist API key. See [Third-party](#third-party).

### Lichess

`mods/adam-lichess`

Puzzles, Lichess TV and your ongoing games in a side panel, with a full board. Moves, offers and resigning are plain calls to Lichess's documented API; live updates come from its streams.

- Notifications for "your move" and for challenges, both adjustable.

Needs: a Lichess API token for playing (the panel links to where to create it). It uses `curl` from Windows and `sh` from Git for Windows.

### Portal

`mods/adam-portal`

<img src="docs/adam-portal.png" width="720" alt="Portal">

Local TCP listeners and UDP sockets, grouped by the process that owns them. Favourite ports, open them in the browser, copy values, end the owning process.

- Keyboard-first: `j`/`k` move, `enter` opens, `f` favourites, `x` ends a process, `/` filters. Every action key can be turned off or moved in its own settings.
- Works on Windows and macOS.

### System monitor

`mods/adam-monitor`

<img src="docs/adam-monitor.png" width="300" alt="System monitor">

A small card behind the pulse icon in the status bar with CPU, memory, GPU and disk, and little activity graphs. A reading takes about a second of PowerShell, so the interval is adjustable.

### Claude Manager

`mods/adam-claude-manager`

<img src="docs/adam-claude-manager.png" width="720" alt="Claude Manager">

Every skill, command, agent, MCP server, hook and plugin that Claude Code loads from `~/.claude`, switched on or off. The switches are written the way Claude Code itself understands them (`skillOverrides`, `permissions.deny`, `deniedMcpServers`, `enabledPlugins`, `disableAllHooks`). New Claude Code sessions pick a change up; a session already running keeps what it loaded.

Needs: Python 3 (`py -3`).

### Themes

`mods/adam-themes`

<img src="docs/adam-themes.png" width="320" alt="Themes">

A popup that lists every theme Herdr can use, with a colour strip for each. System / Dark / Light at the top sets the appearance and brings back the theme you used last in that kind.

### Theme editor

`mods/adam-theme-editor`

<img src="docs/adam-theme-editor.png" width="720" alt="Theme editor">

Create or edit a theme in a dialog with a live preview. Save writes `themes/<name>.json` and switches to it; Cancel changes nothing.

### Notifications

`mods/adam-toast`

Herdr's in-window toast becomes a real Windows notification, so it looks the same wherever you are and follows Do Not Disturb. Clicking it brings Herdr forward and goes to that agent. One toast is made per notification and nothing keeps running.

### Parts you do not open yourself

| Mod | What it is |
| --- | --- |
| `adam-menu` | The right-click and "new conversation" menus of the sidebar and the tab bar, and the logo and colour picker for spaces |
| `adam-pane` | A pane header with the program icon, the agent's name or title, the folder and status, and split / zoom / close buttons |
| `adam-prompt` | The small "type a name" dialog used by renames |
| `adam-claude` | The cards behind the status bar's context and usage chips |

---

## Layout and themes

- [`layouts/adam.json`](layouts/adam.json): the ADAM layout. It places the sidebar, tab bar, status bar and panels. **Islands** (every panel as its own rounded card) is a switch in Appearance.
- [`themes/`](themes/): Catppuccin Latte and Mocha, GitHub Light, Gruvbox Dark, One Light and Tokyo Night, in addition to Herdr's own. See [`themes/NOTICE.md`](themes/NOTICE.md).

## Cursor hooks

[`cursor/`](cursor/) holds the Cursor hooks that feed the status bar (`hooks.json`, `hooks/adam-usage.js`, `hooks/herdr-status.ps1`). Copy them to `~/.cursor/` and change the paths in `hooks.json` to your own user folder.

## Hacking

Mods hot-reload on save. A mod that adds a setting adds one entry to [`mods/adam-settings/registry.js`](mods/adam-settings/registry.js) and reads `shared("adam.cfg")["<mod>"]`. Run `scripts/sync.ps1` to copy your edits into the Herdr home.

## Third-party

- **chess.js** (Jeff Hlywa, BSD-2-Clause) and the **cburnett chess pieces** (Colin M.L. Burnett, CC BY-SA 3.0) in the Lichess mod: see `mods/adam-lichess/NOTICE.md`.
- **pdf.js** (Mozilla, Apache-2.0) in the Files mod: see `mods/adam-files/vendor/pdfjs/`.
- **Spotify Soloist** is Spotify's own player, downloaded by the Spotify mod and not part of this repository. It must not be redistributed.
- Two themes come from [dougcunha/herdr-mods](https://github.com/dougcunha/herdr-mods) (MIT).

## License

See [`LICENSE`](LICENSE).
