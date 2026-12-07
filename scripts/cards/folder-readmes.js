// Writes <folder>/README.md and <folder>/RECIPE.md for every folder of the repository.
//   node scripts/cards/folder-readmes.js
const fs = require("fs");
const path = require("path");
const REPO = path.join(__dirname, "..", "..");
const URL = "https://github.com/adembilge/herdr-adam/tree/main";

const M = [
  {
    dir: "layout", title: "ADAM layout", mods: [], layout: true,
    tag: "The window the other mods live in, and six extra themes.",
    usage: [
      "The ADAM layout puts a sidebar of spaces and agents on the left, a tab bar on top, your terminals and agents side by side in the middle, a panel on the right (Files, Pomodoro, Notes, Sessions, Lichess, Spotify, Git) and a status bar at the bottom. Switch to it with `herdr-app do layout.switch '{\"name\":\"adam\"}'`.",
      "The folder also holds six themes (Catppuccin Latte and Mocha, GitHub Light, Gruvbox Dark, One Light, Tokyo Night). Every other folder of this repository is a mod the layout places: `sidebar`, `tabs`, `status`, `git`, `files`, `notes`, `pomodoro`, `sessions`, `lichess`, `spotify`, `chrome`, `pane`, `menu`, `prompt` and `toast`.",
    ],
    sees: ["A sidebar, a tab bar, one or more panes, a right panel and a status bar, each its own rounded card when **Islands** is on (a switch in ADAM Settings)."],
    behaves: ["`layout.switch` shows the layout; panels open from the tab bar's toolbar and are remembered per space.", "A sync keeps the theme you picked in the layout and the Islands switch."],
    built: ["`layouts/adam.json`: the whole window, naming each mod by its `mod.json` name.", "`themes/*.json`: the six extra themes (see `themes/NOTICE.md`)."],
    watch: ["The layout names the other ADAM mods; a mod that is not installed leaves an empty block.", "This folder has a `layouts/` folder on purpose: it is a layout, not a mod."],
    run: "Nothing.",
  },
  {
    dir: "chrome", title: "Brand row", mods: ["adam-chrome"],
    tag: "The top and the bottom of the sidebar.",
    usage: ["The row at the top of the sidebar with the app's logo and name, a search button (opens the picker) and a button that folds the sidebar to a slim rail. At the bottom, the **ADAM** button opens ADAM Settings and the **Herdr** button opens Herdr's own settings, with a dot when an update is ready."],
    sees: ["A brand row with the logo, `Herdr`, a search icon and a sidebar toggle.", "A footer with two buttons side by side; on the rail they stack as icons."],
    behaves: ["The rail is chosen by the sidebar's width, so dragging its edge narrows it too; the width it had is remembered.", "In Islands mode the row and the footer are rounded cards."],
    built: ["`mods/adam-chrome/main.js`: the row and the footer (`props.footer` picks the footer).", "`polish.js`: the refined-typography switch.", "`*.svg`: the icons."],
    watch: ["The **ADAM** button runs `mod.open` on `adam-settings`, so it needs the settings folder."],
    run: "Nothing.",
  },
  {
    dir: "menu", title: "Menus", mods: ["adam-menu"],
    tag: "Right-click menus for spaces and agents.",
    usage: ["The menus the sidebar and the tab bar open on right-click or on +. For a space: **Rename**, **Edit logo** (an emoji and a background colour with RGB sliders), **New worktree** and **Open worktree** (in a Git folder), **Close**, and **New Conversation**: a terminal, Claude Code, Cursor or Antigravity. For an agent or a tab: Rename (and Close). Notes can also open it to send a selection to an agent."],
    sees: ["A popup of rows with an icon each, a divider before New Conversation, and a chevron that expands the agent list.", "A second dialog for the logo: a grid of emojis and three colour sliders."],
    behaves: ["`↑`/`↓` move, `Enter` runs, `Esc` closes.", "Which agents are offered comes from `knownAgents()`; one that is not installed is greyed out."],
    built: ["`mods/adam-menu/main.js`: every kind of menu, chosen by `props.kind` (`space`, `conversation`, `agent`, `tab`, `session`, `notes-send`, `new-tab`, `space-logo`).", "`icons/`: the icons."],
    watch: ["Rename opens `adam-prompt`; worktrees open Herdr's own `worktree` mod."],
    run: "`git rev-parse` to see whether a folder is a Git repository.",
  },
  {
    dir: "pane", title: "Pane header", mods: ["adam-pane"],
    tag: "Know which agent is in which pane.",
    usage: ["A header for every pane of a layout that frames its panes: the program's icon, the agent's name or the terminal's title, the folder, and the agent's status (a ring while it works, **Needs you** when it is blocked). Buttons split, zoom and close the pane; clicking the header focuses it."],
    sees: ["One slim row above each pane: icon, name, and the status at the right."],
    behaves: ["The layout asks for it with `{ \"pane\": { \"header\": { \"content\": { \"mod\": \"pane\" } } } }`; Herdr passes `{ pane, terminal }` as props."],
    built: ["`mods/adam-pane/main.js`: the header.", "`split-right.svg`, `split-down.svg`, `zoom.svg`, `unzoom.svg`, `close.svg`: the buttons."],
    watch: ["Uses the program table of the app for icons, so an unknown program gets a generic one."],
    run: "Nothing.",
  },
  {
    dir: "prompt", title: "Prompt", mods: ["adam-prompt"],
    tag: "One small dialog for every rename.",
    usage: ["A text box with a title. `Enter` saves, `Esc` cancels. Renaming a space or a tab opens it with the current name selected, and saving runs the command it was opened for."],
    sees: ["A 420 × 190 dialog: a title, a field, **Cancel** and **Save**."],
    behaves: ["Props: `{ title, value, command: { name, args } }`. Save runs `command.name` with `args` plus `name: <text>` and closes the dialog."],
    built: ["`mods/adam-prompt/main.js`: the dialog."],
    watch: ["It only runs the command it was given; it never writes anything itself."],
    run: "Nothing.",
  },
  {
    dir: "toast", title: "Notifications", mods: ["adam-toast"],
    tag: "A real Windows notification for every agent.",
    usage: ["Herdr's in-window toast is replaced by a Windows notification, so it looks the same wherever you are and follows Do Not Disturb. Clicking it brings Herdr forward and goes to that agent. Herdr still plays its own sound."],
    sees: ["The standard Windows notification with the Herdr icon, a title, a short line and a detail line."],
    behaves: ["The layout's `toast` block hands each notification to this mod, which passes it to Windows and closes at once: one notification is one PowerShell run, and nothing keeps running.", "Pressing it opens an `adam-herdr:` link that `toast-go.ps1` answers."],
    built: ["`mods/adam-toast/main.js`: the hand-over.", "`status/mods/adam-status/win-toast.ps1` and `toast-go.ps1`: the notification and the link handler."],
    watch: ["Needs the status folder's two scripts and `powershell.exe` (Windows PowerShell, which can show toasts).", "Notifications also depend on **Notifications outside the app** in ADAM Settings."],
    run: "`powershell.exe -STA -File win-toast.ps1` for each notification.",
  },
  {
    dir: "settings", title: "ADAM Settings", mods: ["adam-settings"],
    tag: "Every setting of every mod, in one window.",
    usage: ["Press the **ADAM** button at the bottom of the sidebar. The window has a tab for each mod, a search box that looks through every setting, and a description under every row. A row that differs from its default says so and can be reset on its own; a tab can be reset as a whole.", "Values are saved as you change them in Herdr's own persisted shared state (`adam.cfg`). The mods read them from there, so nothing is written into the mods' files and a sync never wipes them. Rows marked *applies on reopen* are read when that panel is opened again."],
    sees: ["A 900 × 640 dialog: tabs on the left in three groups (Application, Panels, Bars and extras), the rows of the tab on the right.", "Each row: a title, what it does, and a switch, a set of choices, a number you can step or type, or an Open button.", "Small badges: *needs gh*, *needs cursor*, *applies on reopen*, *Reset*."],
    behaves: ["Typing in the search box lists matching rows from every tab.", "Reset on a row removes the stored value so the default applies again; Reset tab asks twice.", "Islands edits the layout itself (`layout.set`)."],
    built: ["`mods/adam-settings/registry.js`: every setting, where it lives and its default.", "`mods/adam-settings/main.js`: the window.", "Other mods read `shared(\"adam.cfg\")[\"<mod>\"]`."],
    watch: ["A new setting is one entry in `registry.js` plus a read in the mod that uses it.", "Durations of the Tabs, Sidebar and Files mods are saved as strings like `15s`; the others as plain numbers."],
    run: "Nothing.",
  },
  {
    dir: "sidebar", title: "Sidebar", mods: ["adam-sidebar"],
    tag: "Spaces and agents at a glance.",
    usage: ["Spaces on the left with their agents beneath them. A space takes the colour of its pull request (open, draft, merged, failing checks); each agent row shows the task it is working on, or its last prompt, and its status: a ring while it works, **Needs you** when it is blocked.", "Right-click a space to rename it, set its logo and colour, open a worktree or start a new conversation (Claude Code, Cursor, Antigravity or a plain terminal). The sidebar collapses to a slim rail."],
    sees: ["A list of spaces with a coloured logo, the branch, and each agent as an indented row with its program icon, name, age and status.", "The footer with the **ADAM** and **Herdr** buttons (from `adam-chrome`)."],
    behaves: ["A background reader (`sessions.ps1`) matches live Claude Code sessions to Herdr's agents: every 5 seconds while an agent works, at once when one changes state, once a minute otherwise. Both intervals are in ADAM Settings.", "Pull request colours come from `gh pr list`, cached for a minute.", "Settings: spaces and agents as tabs or stacked, whether agents are named after their tab or the terminal title, Git retry."],
    built: ["`mods/adam-sidebar/main.js`: picks the part from `view`.", "`views/spaces.js`, `views/agents.js`, `views/lists.js`, `views/footer.js`: the parts.", "`sessions.js`, `sessions.ps1`, `cursor-sessions.ps1`: the session reader.", "`git/pr-status.js`, `git/checkouts.js`: pull request and checkout lookups.", "`mod.schema.json`: the mod.json settings."],
    watch: ["Needs `gh` for the pull request colours; turn them off in Settings without it.", "Each reading starts PowerShell for about a second of CPU."],
    run: "`git`, `gh pr list`, and PowerShell scripts that read `~/.claude/projects` and `~/.cursor/chats`.",
  },
  {
    dir: "tabs", title: "Tabs", mods: ["adam-tabs"],
    tag: "A tab bar that wraps and remembers.",
    usage: ["Tabs you can drag, on as many lines as needed, and a toolbar at the right for the panels (Files, Changes, Notes, Pomodoro, Themes…) with a ⋮ menu. A tab running Claude Code or Cursor is named after its session. A small number on the Changes icon counts changed files, and a keep-awake switch keeps the screen on."],
    sees: ["Pills for tabs with a close button and a status dot, a + to add one, and the toolbar buttons with the active panel highlighted."],
    behaves: ["Hold a tab for the drag delay (400 ms by default) to move it.", "The toolbar shows the buttons you choose, saved per layout; a panel button shows or hides the panel and selects its page.", "Keep awake uses Windows' own power settings and runs nothing in the background."],
    built: ["`mods/adam-tabs/main.js` and `views/`: tab bar, menu, drags, awake switch, arrangement.", "`actions/`: the toolbar engine and the tab naming.", "`settings.js`, `mod.schema.json`: the settings."],
    watch: ["Names come from the sidebar's session reader, so they need that mod."],
    run: "A few short commands; the keep-awake switch changes Windows' power settings.",
  },
  {
    dir: "status", title: "Status bar", mods: ["adam-status"], cursor: true,
    tag: "Know what your agent is doing.",
    usage: ["The bar at the bottom shows, for the focused Claude Code or Cursor agent, the model, the effort, how full the context window is, how long Claude's prompt cache stays warm and the 5-hour limit. Click context, the cache timer or usage for a card with the numbers (see `claude`). It also holds a Spotify mini player, a counter of working agents, a system monitor button and the command palette button. Each part can be hidden in ADAM Settings.", "It also runs the Pomodoro clock and the Windows notifications for agents, so they keep working while panels are closed."],
    sees: ["Left: model, effort, a context bar with its percentage, the prompt cache timer (a clock, a bar and the time left), the usage chip. Right: Spotify, the working-agents ring and count, the pulse icon, the palette icon."],
    behaves: ["Claude's numbers come from Claude Code's `statusLine` command: `claude-statusline.js` writes `data/adam-claude/<terminal>.json`, which the bar reads once a second.", "The cache timer reads `prompt_cache.expires_at` from that same file and counts down by itself: it is green while there is plenty left, amber under half, red in the last minute and blue (\"Cold\") once the cache has gone cold. A 1-hour cache is counted as 40 minutes, to be on the safe side. Nothing is sent to Claude to work it out, so it costs no tokens. It shows for Claude Code only, and can be switched off in ADAM Settings.", "Cursor's numbers come from `cursor/hooks/adam-usage.js` and, for plan usage, Cursor's own API with a token you connect once from the Usage card. The token is stored encrypted for your Windows account (DPAPI) and sent only to `api2.cursor.sh`.", "An agent that finishes or is blocked while Herdr is hidden gets a Windows notification."],
    built: ["`mods/adam-status/main.js`: the bar.", "`claude-statusline.js`, `cursor-context.js`: reading Claude and Cursor numbers.", "`pomodoro.js`, `pomo-state.js`: the timer engine.", "`notify.js`, `win-toast.ps1`, `toast-go.ps1`: notifications.", "`cursor/`: Cursor hooks (`hooks.json`, `hooks/adam-usage.js`, `hooks/herdr-status.ps1`) to copy to `~/.cursor/`."],
    watch: ["For Claude numbers, set Claude Code's `statusLine` to run `claude-statusline.js`.", "Cursor hooks use `%USERPROFILE%`; copy them to `~/.cursor/` yourself.", "The Cursor usage request can be switched off in Settings; then no request is made at all."],
    run: "PowerShell for notifications, token reading and the Pomodoro; one HTTPS request to `api2.cursor.sh` if you connect Cursor.",
  },
  {
    dir: "git", title: "GitHub", mods: ["adam-git"],
    tag: "Git and GitHub in a single panel.",
    usage: ["One panel for the repository you are working in, with six tabs: **Changes** (unstaged, staged, untracked as a tree or flat list, commit, amend, stashes), **Branches** (search, switch, create, merge, fast-forward, push, delete, review against a base), **History** (the graph of every branch with pull request, workflow run and release marks), **PRs**, **CI** and **Issues**.", "Diffs open in their own window: side by side or inline, word marks, syntax colours, stage or unstage hunks, viewed ticks and branch review notes. A background watcher notifies you when CI finishes, a pull request changes, a review is requested or an issue is assigned to you."],
    sees: ["A header with the repository and branch, six icon tabs, and the list of the tab. A separate diff window."],
    behaves: ["The panel follows the focused terminal's repository.", "Notifications look at GitHub once a minute (adjustable) and the first look only remembers what is there.", "Palette commands: `adam-git.tab-changes`, `tab-prs`, `tab-history`… open the panel on that tab."],
    built: ["`mods/adam-git/main.js`: the panel; `tabs/`: one file per tab.", "`diffview.js`, `diffparse.js`, `syntax.js`: the diff window.", "`graph.js`, `core.js`, `repos.js`, `failed.js`: git and gh helpers.", "`watch.js`: the notification watcher (a second copy of the mod with props `{ role: \"watch\" }`)."],
    watch: ["Needs `git` and a logged-in `gh`.", "Each watcher look makes several `gh` calls; keep the interval generous."],
    run: "`git` and `gh` in the repository you are working in.",
  },
  {
    dir: "files", title: "Files", mods: ["adam-files"],
    tag: "Browse the project, hand files to agents.",
    usage: ["A read-only file tree with Git's view of it (changed files tinted, new ones marked), a filter box, and a viewer that opens a file in its own tab: code with changed lines tinted, Markdown as a rendered preview, PDFs rendered with pdf.js.", "Hand a file to an agent: a running one, a sub-agent under it, or a new one. The file's path goes, not its text, so the agent reads it as it is by then. Right-click to open in your editor or file manager."],
    sees: ["A header with the folder, a filter field, show-hidden and collapse buttons, and the tree with icons."],
    behaves: ["The tree rereads every 10 seconds on top of watching the folder; an open file is checked every 2 seconds. Both are adjustable.", "Markdown opens as a preview or as code (setting); each tab remembers the last choice."],
    built: ["`mods/adam-files/main.js`: one class playing three roles (sidebar, viewer, menu).", "`files/`: tree, Git reads, filter, icons, shell helpers.", "`views/`: tree, viewer, pdf, context menu.", "`actions/`: handing a file to an agent, opening elsewhere.", "`vendor/pdfjs`: pdf.js (Apache-2.0)."],
    watch: ["Read-only: it never writes to your files."],
    run: "`git` to read the tree's status, and your editor or file manager when you open a file.",
  },
  {
    dir: "notes", title: "Notes", mods: ["adam-notes"],
    tag: "One Markdown note for every space.",
    usage: ["Go to a space and its note is the one shown. Edit the Markdown, coloured as you write it, and it saves itself a moment after you stop typing; or switch to **Preview** and tick the `- [ ]` boxes.", "Right-click the note: **Send to an agent** lists the agents of this space and pastes the selection (or a reference to the note) into one. You read it and press Enter; nothing is sent for you. Other mods can leave text for Notes in an inbox."],
    sees: ["A header with the space name and an Edit / Preview switch, then the note."],
    behaves: ["Notes are plain files: `data/adam-notes/<space>.md` in the Herdr home. A change made elsewhere is picked up every few seconds.", "Autosave delay, outside-edit check, font size, wrapping and line numbers are in ADAM Settings."],
    built: ["`mods/adam-notes/main.js`: the panel.", "`panel-shown.js`: skips work while the panel is hidden."],
    watch: ["Hidden, the panel does nothing; it catches up on the first tick after it shows again."],
    run: "Nothing beyond reading and writing the note file.",
  },
  {
    dir: "pomodoro", title: "Pomodoro", mods: ["adam-pomodoro"],
    tag: "Focus rounds that quiet the noise.",
    usage: ["A timer with a ring, break ideas and statistics per space. Presets: Classic (25 / 5 / 15) and Deep work (50 / 10 / 20); the lengths and the number of rounds are yours. While a focus round runs, Herdr's sounds and the outside notifications stay quiet, and a break summary lists what finished."],
    sees: ["Three pages (Timer, Stats, Settings): a big ring with the time left, the phase, controls, and today's rounds."],
    behaves: ["The panel only draws shared state and sends requests; the clock is the engine in the status mod, so it keeps running with the panel closed.", "The ring is a set of 101 SVG frames the panel picks by time left."],
    built: ["`mods/adam-pomodoro/main.js`: the panel; `ring/`: the frames; `icons/`.", "`scripts/make-ring.js` builds the frames."],
    watch: ["Needs the status mod for the clock and the notifications."],
    run: "Nothing; the engine lives in the status mod.",
  },
  {
    dir: "sessions", title: "Sessions", mods: ["adam-sessions"],
    tag: "Pick up any earlier agent session.",
    usage: ["The earlier Claude Code and Cursor sessions of the folder you are working in, newest first, up to 20 of each. Press one and it resumes in a new tab of the same space (`claude --resume <id>`, or `agent --resume <id>` for Cursor). Search by title; right-click a session to rename it for real."],
    sees: ["A header with the folder and a refresh button, a search box, and rows with the program icon, the title, the age and the branch."],
    behaves: ["The folder follows the focused terminal. The list refreshes every two minutes or with the refresh button.", "Spaces on another machine show nothing."],
    built: ["`mods/adam-sessions/main.js`: the panel.", "`list-sessions.ps1`: reads `~/.claude/projects` and `~/.cursor/chats` (read-only).", "`rename-session.ps1`, `rename-cursor.mjs`: renaming."],
    watch: ["Needs PowerShell 7 (`pwsh`), and Node for renaming Cursor sessions."],
    run: "`pwsh` scripts that read your Claude Code and Cursor session files; `node` to rename a Cursor session.",
  },
  {
    dir: "spotify", title: "Spotify", mods: ["adam-spotify"],
    tag: "Control Spotify from the sidebar.",
    usage: ["Now playing, playlists and devices for the Spotify app on any of your devices. It plays no audio itself: it remote-controls Spotify through the Web API, which needs **Spotify Premium**. The status bar gets a mini player with Previous / Play / Next.", "Connect once: create an app on the Spotify developer dashboard, add the redirect URI the panel shows, press **Connect**. As a helper player the panel can start Spotify's own Soloist (downloaded from Spotify's site, with your own Soloist API key); it is stopped after a pause so it does not stay in memory."],
    sees: ["Three pages (Now, Playlists, Devices); album art, title, a progress bar and controls."],
    behaves: ["The sign-in is a browser flow with a redirect to your own machine; the tokens stay on your machine.", "Idle stop: the helper player is stopped after the minutes you set in ADAM Settings (30 by default)."],
    built: ["`mods/adam-spotify/main.js`: the panel; `spotify.js`: sign-in and API calls.", "`soloist.js`, `listener.ps1`: the optional helper player.", "`NOTICE.md`: Soloist is not part of this repository."],
    watch: ["Soloist must not be redistributed; each user needs their own API key.", "The mini player needs the panel's copy to have started once."],
    run: "`curl.exe` and `tar.exe` to download Soloist, PowerShell to start it, your browser for the sign-in.",
  },
  {
    dir: "lichess", title: "Lichess", mods: ["adam-lichess"],
    tag: "Puzzles and games without leaving Herdr.",
    usage: ["Two pages: **Puzzle** (the puzzle of the day, hints, next puzzle by theme) and **Play** (quick pairing, rated or casual, games against the computer at a strength and time you choose, your ongoing games). Lichess TV is there too. A notification tells you when it is your move or someone challenges you."],
    sees: ["A full board with last-move and hint highlights, and a side of buttons."],
    behaves: ["Only Lichess's documented API: live updates come from its ndjson streams, actions are plain HTTP calls.", "Playing needs an API token; the panel links to where you create it. The token is stored in a private file."],
    built: ["`mods/adam-lichess/main.js`: the panel; `game.js`: API and game state; `board.js`: the board; `chess.js`: chess.js (BSD-2).", "`pieces/`: the cburnett pieces (CC BY-SA 3.0)."],
    watch: ["Uses `curl` from Windows and `sh` from Git for Windows (`C:/Program Files/Git/usr/bin`)."],
    run: "`curl` streams started through Git's `sh`, and `kill` to stop them.",
  },
  {
    dir: "ports", title: "Ports", mods: ["adam-portal"],
    tag: "See what listens. Stop what should not.",
    usage: ["Local TCP listeners and UDP sockets, grouped by the process that owns them. Favourite a port, open it in the browser, copy a value, or end the owning process (it asks first). Keys: `j`/`k` move, `space` expands, `enter` opens, `f` favourites, `n` adds a favourite, `e` sets a URL, `x` ends a process, `c` copies, `t`/`u`/`m`/`a` filter, `/` and `p` search, `s` sorts, `r` refreshes. The gear or `,` opens its settings, where each key can be turned off or moved. Windows and macOS."],
    sees: ["A 860-wide window with a search box, a port filter, TCP / UDP / star / address filters, sorting, and the process list."],
    behaves: ["Rescans every 5 seconds (adjustable). Ending a process asks it to quit and waits, then offers to force it."],
    built: ["`mods/adam-portal/main.js`: the window; `scan.js`: the scan; `kit/`: shared UI parts.", "Settings: `mod.json` (`refresh`, `star`), overridden by `~/.config/herdr-app/adam-portal.json` and ADAM Settings."],
    watch: ["Ending a system process is not undoable; it asks first."],
    run: "The operating system's own commands to list listening ports, and its process-kill for the ones you end.",
  },
  {
    dir: "monitor", title: "System monitor", mods: ["adam-monitor"],
    tag: "CPU, memory, GPU and disk.",
    usage: ["A small card behind the pulse icon in the status bar with CPU, memory, GPU and disk, and little activity graphs. While the card is open it takes a reading every few seconds (2.5 by default); a reading is one second of PowerShell."],
    sees: ["A 300 × 204 popup: this PC and battery, then four rows with a bar and a graph each."],
    behaves: ["Colour goes calm → warning → urgent as a resource fills. Interval and history length are in ADAM Settings."],
    built: ["`mods/adam-monitor/main.js`: the card; `sample.ps1`: one reading as JSON."],
    watch: ["Windows only (PowerShell and performance counters)."],
    run: "`powershell.exe -File sample.ps1` for each reading.",
  },
  {
    dir: "claude-manager", title: "Claude Manager", mods: ["adam-claude-manager"],
    tag: "Switch Claude Code's parts on and off.",
    usage: ["Every skill, command, agent, MCP server, hook and plugin that Claude Code loads from `~/.claude`, on or off. Type to filter, `Tab` for the kind, `↑`/`↓` and `Enter` (or click) to flip. Save a set of switches as a profile and bring it back with `⌘1-9` / `Ctrl+1-9`. New Claude Code sessions pick a change up; a session already running keeps what it loaded."],
    sees: ["A 1040 × 585 dialog with a search box, six kind tabs with counts, and two-line rows with a switch at the right."],
    behaves: ["Switches are written the way Claude Code understands them: `skillOverrides`, `permissions.deny` `Agent(name)`, `deniedMcpServers`, `enabledPlugins`, `disableAllHooks`. One hook with no native switch is stashed and put back in place."],
    built: ["`mods/adam-claude-manager/main.js`: the dialog; `kit.js`: UI parts.", "`manage.py`: reads and writes `~/.claude`; `tests/test_manage.py`."],
    watch: ["Writes to `~/.claude/settings.json`; the script only edits the keys above.", "Needs Python 3 (`py -3`)."],
    run: "`py -3 manage.py list` and `manage.py <switch>` against `~/.claude`.",
  },
  {
    dir: "themes", title: "Themes", mods: ["adam-themes"],
    tag: "Change the whole look in one click.",
    usage: ["A popup from the toolbar lists every theme Herdr can use (its presets and the `themes/*.json` of the ADAM layout), with a colour strip for each. **System / Dark / Light** at the top sets the appearance and brings back the theme you last used in that kind.", "**Create a theme** at the bottom opens the theme editor (the `theme-editor` folder)."],
    sees: ["A 320-wide popup of themes with a colour strip each."],
    behaves: ["Picking a theme runs `app.theme`; it sets the light or the dark half by its own lightness.", "Edits show only in the preview until you save."],
    built: ["`mods/adam-themes/main.js`: the popup.",],
    watch: ["Switching a theme changes Herdr's `settings.json` appearance."],
    run: "Nothing.",
  },
  {
    dir: "claude", title: "Claude cards", mods: ["adam-claude"],
    tag: "What is inside the status bar chips.",
    usage: ["The three cards the status bar opens: **Context** (how full the window is, with cached, new and last-reply tokens and the session totals), **Prompt cache** (the time the cache stays warm, its hit ratio and what a cold cache would rewrite) and **Usage** (cost and the 5-hour and weekly limits, or Cursor's plan pools). A **Manager** button opens the Claude Manager. For Cursor, a button connects a token from the clipboard."],
    sees: ["A 250-wide popup with a bar and rows of numbers; a 262-wide one for the prompt cache with a large countdown, a bar and five rows (length, hit ratio, requests and misses, tokens read by the last reply, tokens a cold cache would rewrite); another with two limit bars and when each resets."],
    behaves: ["Display only: props are `{ kind: \"context\" | \"cache\" | \"usage\", data }`, where `data` is what Claude Code (or the Cursor hook) reports.", "The Cursor token is read from the clipboard, checked for the shape of a token, stored encrypted for this Windows account (DPAPI) and never shown or logged."],
    built: ["`mods/adam-claude/main.js`: the cards and the token buttons."],
    watch: ["Needs the status bar (the `status` folder), which opens it with the data."],
    run: "PowerShell to store and forget the Cursor token.",
  },
  {
    dir: "theme-editor", title: "Theme editor", mods: ["adam-theme-editor"],
    tag: "Make a theme that feels like yours.",
    usage: ["Create or edit a theme in a dialog: surfaces, text, accent and status colours, each with a swatch and a hex field, a name, a list of themes to start from, and a live preview. **Create theme** writes `themes/<name>.json` and switches to it. Cancel or `Esc` changes nothing; edits show only in the preview until you save. **Import from JSON** takes a theme you pasted."],
    sees: ["An 880 × 640 dialog: colour fields on the left, name, base themes and a preview on the right."],
    behaves: ["Starts from the theme that is shown; picking another base reloads the fields.", "Saving switches the app to the new theme."],
    built: ["`mods/adam-theme-editor/main.js`: the dialog.", "`theme-file.js`: reading and writing the theme file; `check-theme.cjs`: a check for a theme file."],
    watch: ["Writes into the Herdr home's `themes/` folder."],
    run: "Nothing.",
  },
];

const prompt = (m) => "Read ~/.config/herdr-app/AGENTS.md, then add this " + (m.layout ? "layout" : "mod") + ": " + URL + "/" + m.dir;
const bt = (s) => "`" + s + "`";

const EXTRA = {};
function readme(m) {
  const NL = "\n\n";
  const parts = (EXTRA[m.dir] || []).map(([f, cap, mod]) => "### " + cap + " (`" + mod + "`)" + NL + "<img src=\"" + f + "\" alt=\"" + cap + "\" width=\"100%\">").join(NL);
  const by = m.layout
    ? "copy `layout/layouts/*` into `~/.config/herdr-app/layouts/` and `layout/themes/*` into `~/.config/herdr-app/themes/`, then `herdr-app do layout.switch '{\"name\":\"adam\"}'`. Or run `scripts/sync.ps1`, which copies the layout, the themes and every mod of this repository."
    : "copy " + m.mods.map((x) => "`mods/" + x + "`").join(" and ") + " (or symlink " + (m.mods.length > 1 ? "them" : "it") + ") into `~/.config/herdr-app/mods/`, then check " + (m.mods.length > 1 ? "they load" : "it loads") + ":\n\n```sh\n" + m.mods.map((x) => "herdr-app check ~/.config/herdr-app/mods/" + x).join("\n") + "\n```" + (m.cursor ? "\n\nFor Cursor, copy `cursor/hooks.json` and `cursor/hooks/` into `~/.cursor/`." : "");
  const place = m.layout ? "" : "\n\nIt is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.";
  return `# ${m.title}

${m.tag}

<img src="preview.png" alt="${m.title}" width="100%">

${m.usage.join("\n\n")}${parts ? NL + "## Parts" + NL + parts : ""}

## Install

Tell your agent:

\`\`\`text
${prompt(m)}
\`\`\`

Or by hand: ${by}${place}

\`RECIPE.md\` has the full details, including what it runs on your machine.
`;
}

function recipe(m) {
  const li = (a) => a.map((x) => "- " + x).join("\n");
  const nothing = /^nothing/i.test(m.run);
  const what = m.layout ? "layout" : "mod";
  const runs = nothing ? "It runs no programs and makes no network requests." : "Programs it runs on the person's machine: " + m.run;
  const mods = m.mods.map((x) => "`" + x + "`").join(", ");
  const modjson = m.layout
    ? "- The layout names each mod by its `mod.json` name; the mods are the other folders of this repository."
    : "- `mod.json`: the mod's name (`" + m.mods[0] + "`) and its entry file `main.js`.";
  const check = m.mods[0] || "adam-settings";
  const done = [
    "- `herdr-app check ~/.config/herdr-app/mods/" + check + "` passes" + (m.mods.length > 1 ? " for each of " + mods : "") + ".",
  ];
  if (m.layout) done.push("- `herdr-app do layout.switch '{\"name\":\"adam\"}'` shows the layout without errors.");
  for (const x of m.behaves) done.push("- " + x.replace(/\.$/, "") + " (try it).");
  return "# " + m.title + "\n\n" +
    m.tag + " " + m.usage[0] + "\n\n" +
    "![" + m.title + "](preview.png)\n\n" +
    "## What you see\n\n" + li(m.sees) + "\n\n" +
    "## How it behaves\n\n" + li(m.behaves) + "\n\n" +
    "## Built from\n\n" + li(m.built) + "\n" + modjson + "\n" +
    "- Settings: every option is read live from `shared(\"adam.cfg\")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.\n" +
    "- " + runs + "\n\n" +
    "## Watch out\n\n" + li(m.watch) + "\n" +
    "- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.\n" +
    "- " + (nothing ? "Nothing here runs a program or opens the network, so the files are safe to read and copy as they are." : "Read the files before adding: this " + what + " runs programs (see Built from).") + "\n\n" +
    "## Done when\n\n" + done.join("\n") + "\n";
}

for (const m of M) {
  fs.writeFileSync(path.join(REPO, m.dir, "README.md"), readme(m));
  fs.writeFileSync(path.join(REPO, m.dir, "RECIPE.md"), recipe(m));
}
console.log("wrote", M.length, "folders");
