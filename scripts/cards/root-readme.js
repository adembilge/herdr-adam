const fs = require("fs");
const URL = "https://github.com/adembilge/herdr-adam/tree/main";
// name, folder, preview file in that folder, mod name (null for the layout), group, blurb
const E = [
  ["ADAM layout", "layout", "preview.png", null, "w", "The layout and six extra themes: a sidebar of spaces and agents, a tab bar, several terminal and agent panes side by side, a right panel and a status bar."],
  ["ADAM Settings", "settings", "preview.png", "adam-settings", "w", "Every adjustable thing of every mod in one window, opened by the **ADAM** button. Tabs, search, a reset for each row; saved as you change them."],
  ["Sidebar", "sidebar", "preview.png", "adam-sidebar", "w", "Spaces and agents in one list. A space takes the colour of its pull request, an agent row shows what it is working on and whether it needs you."],
  ["Tabs", "tabs", "preview.png", "adam-tabs", "w", "A tab bar whose tabs wrap onto more lines and can be dragged, plus a toolbar for the panels. Tabs running Claude Code or Cursor are named after their session."],
  ["Status bar", "status", "preview.png", "adam-status", "w", "The model, effort and context window of the focused Claude Code or Cursor agent, a prompt cache timer, the 5-hour limit, a counter of working agents and a Spotify mini player."],
  ["Claude cards", "claude", "preview.png", "adam-claude", "w", "The cards behind the status bar's context, prompt cache and usage chips: cached and new tokens, how long the cache stays warm, the 5-hour and weekly limits."],
  ["Brand row", "chrome", "preview.png", "adam-chrome", "w", "The top and bottom of the sidebar: search, the sidebar toggle and the **ADAM** and **Herdr** buttons."],
  ["Pane header", "pane", "preview.png", "adam-pane", "w", "A header for every pane with the program's icon, the agent's name and a ring while it works."],
  ["Menus", "menu", "preview.png", "adam-menu", "w", "The right-click menus: rename, edit logo and colour, worktrees, and a new conversation with Claude Code, Cursor or a terminal."],
  ["Prompt", "prompt", "preview.png", "adam-prompt", "w", "The small dialog every rename uses. Enter saves, Esc cancels."],
  ["Notifications", "toast", "preview.png", "adam-toast", "w", "Herdr's toast becomes a real Windows notification that follows Do Not Disturb. Clicking it goes to that agent."],
  ["GitHub", "git", "preview.png", "adam-git", "t", "Git and GitHub for the repository you are in: changes, branches, a history graph, pull requests, CI and issues, with a diff window that stages by hunk."],
  ["Files", "files", "preview.png", "adam-files", "t", "A Git-aware file tree with a viewer for code, Markdown and PDF. Hand a file to an agent and its path goes, not its text."],
  ["Notes", "notes", "preview.png", "adam-notes", "t", "One Markdown note per space, saved as a plain `.md` file. Edit with colour or preview with tickable boxes, and send a selection to an agent."],
  ["Pomodoro", "pomodoro", "preview.png", "adam-pomodoro", "t", "A focus timer with break ideas and daily statistics. Herdr's sounds stay quiet while you focus."],
  ["Sessions", "sessions", "preview.png", "adam-sessions", "t", "The earlier Claude Code and Cursor sessions of your folder. Press one to resume it in a new tab."],
  ["Claude Manager", "claude-manager", "preview.png", "adam-claude-manager", "t", "Every skill, command, agent, MCP server, hook and plugin that Claude Code loads, switched on or off the way Claude Code itself understands."],
  ["Spotify", "spotify", "preview.png", "adam-spotify", "x", "Now playing, playlists and devices for Spotify on any of your devices, with a mini player in the status bar. Needs Spotify Premium."],
  ["Lichess", "lichess", "preview.png", "adam-lichess", "x", "The puzzle of the day, Lichess TV, rated games and games against the computer, with a notification when it is your move."],
  ["Ports", "ports", "preview.png", "adam-portal", "x", "Local TCP and UDP ports grouped by the process that owns them. Favourite a port, open it in the browser or end its process from the keyboard."],
  ["System monitor", "monitor", "preview.png", "adam-monitor", "x", "CPU, memory, GPU and disk with live graphs, one click from the status bar."],
  ["Themes", "themes", "preview.png", "adam-themes", "x", "Every theme Herdr can use with a colour strip each, and a System / Dark / Light switch."],
  ["Theme editor", "theme-editor", "preview.png", "adam-theme-editor", "x", "Make a theme from scratch or start from an existing one, with a live preview."],
];
const anchor = (n) => n.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-");
const col = (g) => E.filter((e) => e[4] === g).map((e) => "[" + e[0] + "](#" + anchor(e[0]) + ")");
const w = col("w"), t = col("t"), x = col("x");
const rows = Math.max(w.length, t.length, x.length);
const table = "| Workspace | Tools | Extras |\n| --- | --- | --- |\n" + Array.from({ length: rows }, (_, i) => "| " + (w[i] ?? "") + " | " + (t[i] ?? "") + " | " + (x[i] ?? "") + " |").join("\n");
const FENCE = "```";
const sections = E.map(([name, dir, img, mod, , blurb]) =>
  "### [" + name + "](" + dir + "/)\n\n" +
  '<a href="' + dir + '/"><img src="' + dir + "/" + img + '" alt="' + name + '" width="720"></a>\n\n' +
  blurb + (mod ? " *(mod `" + mod + "`)*" : "") + "\n\n" +
  FENCE + "text\nRead ~/.config/herdr-app/AGENTS.md, then add this " + (mod ? "mod" : "layout") + ": " + URL + "/" + dir + "\n" + FENCE).join("\n\n---\n\n");
const mods = E.filter((e) => e[3]).length;

const out = `<h1 align="center">ADAM</h1>

<p align="center"><em>A workspace for coding agents, built on Herdr.</em></p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-green"></a>
  <img alt="Windows" src="https://img.shields.io/badge/platform-Windows-0078d4">
  <img alt="${mods} mods" src="https://img.shields.io/badge/mods-${mods}-7957b5">
  <a href="https://github.com/adembilge/herdr-adam/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/adembilge/herdr-adam?style=flat&logo=github"></a>
  <a href="https://github.com/adembilge/herdr-adam/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/adembilge/herdr-adam"></a>
</p>

<p align="center">
  <a href="#mods">Mods</a> ·
  <a href="#install-by-hand">Install by hand</a> ·
  <a href="#license">License</a>
</p>

<p align="center">
  <img src="docs/hero.png" alt="ADAM: a sidebar of spaces and agents, a tab bar, Claude Code, Cursor and a terminal side by side, a Git panel and a status bar in the Herdr desktop app" width="860">
</p>

${mods} mods and one layout for the Herdr desktop app. Each folder is one mod (or a small group that belongs together), and its page says what it does, what it needs and how to install it. Everything that can be adjusted is in one place: the **ADAM** button at the bottom of the sidebar opens [ADAM Settings](#adam-settings).

> Made for **Windows**. Several mods start PowerShell (the system monitor, notifications, the session reader), so they do not run on macOS or Linux. [Ports](#ports) also works on macOS.

## Contents

${table}

## Mods

${sections}

## Install by hand

Copy a mod's \`mods/<name>\` folder (or symlink it) into \`~/.config/herdr-app/mods/\` and check it loads:

${FENCE}sh
herdr-app check ~/.config/herdr-app/mods/adam-notes
${FENCE}

Each folder has a \`RECIPE.md\` with the full details, including what it runs on your machine.

To install everything at once, clone the repository and run the sync script. It copies the layout, the themes and every mod into \`~/.config/herdr-app\`, keeps the theme you picked, and never touches what you set in ADAM Settings:

${FENCE}powershell
git clone https://github.com/adembilge/herdr-adam.git
cd herdr-adam
.\\scripts\\sync.ps1
herdr-app do layout.switch '{"name":"adam"}'
${FENCE}

Run \`sync.ps1\` again after every \`git pull\`. You need the Herdr desktop app, Git and PowerShell on Windows.

## Third-party

- **chess.js** (BSD-2-Clause) and the **cburnett chess pieces** (CC BY-SA 3.0) in Lichess: see [\`lichess/mods/adam-lichess/NOTICE.md\`](lichess/mods/adam-lichess/NOTICE.md).
- **pdf.js** (Apache-2.0) in Files: see [\`files/mods/adam-files/vendor/pdfjs\`](files/mods/adam-files/vendor/pdfjs).
- **Spotify Soloist** is downloaded from Spotify by the Spotify mod and is not part of this repository.
- Two themes come from [dougcunha/herdr-mods](https://github.com/dougcunha/herdr-mods) (MIT).

## License

[MIT](LICENSE)
`;
fs.writeFileSync(require("path").join(__dirname, "..", "..", "README.md"), out);
console.log("sections", E.length, "mods", mods);
