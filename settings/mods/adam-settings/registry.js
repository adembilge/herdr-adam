// ADAM Settings: every adjustable thing of every ADAM mod, in one list. main.js draws it.
//
// A tab is { id, label, group, about, items }. An item is
//   { id, label, desc, type, def, store, ... }
//   type   toggle | number | choice | action
//   store  where the value lives (see main.js `read`/`write`):
//            { shared: "adam.polish" }                       one shared value
//            { cfg: "adam-monitor", key: "interval_ms" }     shared("adam.cfg")[mod][key]: the mod reads it live
//            { pomo: "focus" }                               the Pomodoro engine's own settings object
//                                                            a dotted key ("tabs.max_width") is a nested value
//            { islands: true }                               the Islands layout (edits the layout itself)
//   number min, max, step, unit ("px", "s", "ms", "min", "%", "")
//   cfg + `duration: "s"`: saved as "15s" / "400ms" (what the mod reads), shown as a plain number of that unit
//   choice options [{ key, label }]
//   later: true   the change is picked up when the panel or popup is opened again
//   needs: "gh" | "cursor" ...   shown as a small hint
//
// A mod that has no entry here has nothing to adjust.

const SECONDS = (id, label, desc, store, def, min, max, step = 1, extra = {}) =>
  ({ id, label, desc, type: "number", store, def, min, max, step, unit: "s", ...extra });
const FLAG = (id, label, desc, store, def = true, extra = {}) => ({ id, label, desc, type: "toggle", store, def, ...extra });
const cfg = (mod, key) => ({ cfg: mod, key });

export const GROUPS = [
  { id: "app", label: "Application" },
  { id: "panels", label: "Panels" },
  { id: "bars", label: "Bars and extras" },
];

export const TABS = [
  // ───────────────────────────── Application ─────────────────────────────
  {
    id: "appearance", group: "app", label: "Appearance",
    about: "How ADAM looks. These apply to every ADAM panel at once.",
    items: [
      FLAG("polish", "Refined typography", "Finer font sizes and softer secondary text across the sidebar, tab bar, status bar and header. Only font size, weight and opacity change, never colours. Off restores the original look.", { shared: "adam.polish" }),
      FLAG("islands", "Islands layout", "Every panel becomes its own rounded card on the canvas, with gaps between them. Off restores the standard layout with dividers. This edits the ADAM layout itself.", { islands: true }, false),
      { id: "themes", label: "Themes", desc: "Pick, preview and switch between colour themes.", type: "action", button: "Open", open: "adam-themes" },
      { id: "theme-editor", label: "Create a theme", desc: "Build a new theme from scratch, or start from an existing one.", type: "action", button: "Open", open: "adam-theme-editor" },
    ],
  },
  {
    id: "notifications", group: "app", label: "Notifications",
    about: "How ADAM tells you that something happened. Notifications go through Windows, so Do Not Disturb and Focus Assist are respected.",
    items: [
      FLAG("outside-toasts", "Notifications outside the app", "When the Herdr window is hidden, minimized or not the focused window, an agent that finishes or needs you shows a Windows notification. Clicking it brings Herdr forward and goes to that agent. Off: only Herdr's own in-window notices.", { shared: "adam.outside-toasts" }),
      FLAG("git-notifications", "GitHub notifications", "The Git panel watches the repository you are working in and notifies you about CI results, pull request changes, review requests and assigned issues. Off also stops its background gh calls.", cfg("adam-git", "notifications"), true, { needs: "gh" }),
      FLAG("git-notify-ci", "· CI runs finish", "A run on your current branch passed or failed.", cfg("adam-git", "notify_ci"), true, { sub: true }),
      FLAG("git-notify-prs", "· Pull requests", "Your pull request was merged, closed, approved, got a comment, changes were requested or its checks finished; or someone asked you for a review.", cfg("adam-git", "notify_prs"), true, { sub: true }),
      FLAG("git-notify-issues", "· Issues", "An issue was assigned to you.", cfg("adam-git", "notify_issues"), true, { sub: true }),
      FLAG("lichess-moves", "Lichess: your move", "A notification when it becomes your turn in an ongoing game, unless you are looking at the Play tab.", cfg("adam-lichess", "notify_moves")),
      FLAG("lichess-challenges", "Lichess: challenges", "A notification when someone challenges you.", cfg("adam-lichess", "notify_challenges")),
      FLAG("pomodoro-mute", "Mute Herdr's sounds during focus", "While a Pomodoro focus round runs, Herdr's own sounds and the outside notifications stay quiet. The break summary lists what finished.", { pomo: "mute" }),
    ],
  },

  // ───────────────────────────── Panels ─────────────────────────────
  {
    id: "sidebar", group: "panels", label: "Sidebar",
    about: "Spaces, agents and the session reader behind them.",
    items: [
      FLAG("sb-combined", "Spaces and agents in tabs", "In a block that shows both lists, put them under tabs: Spaces (each space with its tabs and agents beneath it) and Agents. Off: spaces above agents.", { cfg: "adam-sidebar", key: "combined" }),
      { id: "sb-name", label: "Agent names", desc: "What each agent row is called: its tab's name as the tab bar shows it, or the terminal's live title, which agents set to what they are doing. Either falls back to the other.", type: "choice", store: { cfg: "adam-sidebar", key: "agent_name" }, def: "tab", options: [{ key: "tab", label: "Tab name" }, { key: "title", label: "Terminal title" }] },
      FLAG("sb-pr", "Pull request status", "Colour each space by the state of its pull request (open, draft, merged, failing checks…), read through the GitHub CLI. Turn off if you do not have gh or want fewer background calls.", { cfg: "adam-sidebar", key: "pull_request_status" }, false, { needs: "gh" }),
      SECONDS("sb-git-retry", "Git retry", "How long a failed Git read waits before it is tried again.", { cfg: "adam-sidebar", key: "git.retry_after", duration: "s" }, 15, 2, 600),
      SECONDS("sb-pr-poll", "Pull request refresh", "How long a space's pull request is trusted before gh is asked again. Lower is fresher but makes more GitHub calls.", cfg("adam-sidebar", "pr_poll_seconds"), 60, 15, 1800, 5),
      SECONDS("sb-busy", "Session reader: while an agent works", "While an agent is working the session reader runs this often, so the sidebar can show its current task. Each run starts PowerShell for about a second of CPU, so a bigger number is lighter.", cfg("adam-sidebar", "session_busy_seconds"), 5, 3, 120),
      SECONDS("sb-idle", "Session reader: when idle", "When nothing changes the reader still runs this often to notice new agents. A change of state (a turn ends, an agent appears) always triggers it at once.", cfg("adam-sidebar", "session_idle_seconds"), 60, 10, 900, 5),
    ],
  },
  {
    id: "tabs", group: "panels", label: "Tabs",
    about: "The tab bar and the ⋮ menu.",
    items: [
      { id: "tb-width", label: "Tab maximum width", desc: "How wide one tab may grow before its name is cut off.", type: "number", store: { cfg: "adam-tabs", key: "tabs.max_width" }, def: 150, min: 80, max: 400, step: 10, unit: "px" },
      { id: "tb-drag", label: "Drag delay", desc: "How long to hold a tab before it starts dragging. Shorter drags sooner; longer avoids accidental drags when you only meant to click.", type: "number", store: { cfg: "adam-tabs", key: "tabs.drag_delay", duration: "ms" }, def: 400, min: 0, max: 2000, step: 50, unit: "ms" },
      FLAG("tb-auto", "Name tabs after what runs in them", "A tab running Claude Code or Cursor takes the name of its session. Off keeps the names you gave.", { cfg: "adam-tabs", key: "tabs.auto_name" }),
      { id: "tb-menu", label: "Menu width", desc: "Width of the ⋮ menu.", type: "number", store: { cfg: "adam-tabs", key: "menu.width" }, def: 240, min: 180, max: 500, step: 10, unit: "px" },
    ],
  },
  {
    id: "files", group: "panels", label: "Files",
    about: "The file tree and the viewer. The tree and file timers are set when the panel loads, so those two apply when it reloads.",
    items: [
      SECONDS("fl-tree", "Tree refresh", "How often the tree is read again, on top of watching the folder. Never closer than 1 second.", { cfg: "adam-files", key: "refresh.tree", duration: "s" }, 10, 1, 300),
      SECONDS("fl-file", "Open file refresh", "How often an open file is checked for changes made elsewhere. Never closer than half a second.", { cfg: "adam-files", key: "refresh.file", duration: "s" }, 2, 1, 120),
      FLAG("fl-gutter", "Tint changed lines", "Colour the lines changed against Git in the viewer. Off uses Herdr's own editor: selection, folding and a real grammar, but no line colours.", { cfg: "adam-files", key: "gutter" }),
      { id: "fl-md", label: "Markdown opens as", desc: "How a Markdown file first shows: Preview renders it, Code shows its text with changed lines. Each tab remembers the last choice from the toggle.", type: "choice", store: { cfg: "adam-files", key: "markdown" }, def: "preview", options: [{ key: "preview", label: "Preview" }, { key: "code", label: "Code" }] },
    ],
  },
  {
    id: "git", group: "panels", label: "GitHub",
    about: "The Git panel with Changes, Branches, History, Pull requests, CI and Issues. It uses git and the GitHub CLI (gh).",
    items: [
      FLAG("git-notifications2", "Watch for notifications", "Same switch as in Notifications: the background watcher that looks at GitHub for the repository you are working in.", cfg("adam-git", "notifications"), true, { needs: "gh" }),
      SECONDS("git-watch", "Watcher interval", "How often the watcher looks at GitHub. Each look makes several gh calls, so keep it generous. Not below 15 seconds.", cfg("adam-git", "watch_seconds"), 60, 15, 3600, 15, { later: true }),
    ],
  },
  {
    id: "notes", group: "panels", label: "Notes",
    about: "One Markdown note per space, saved as a plain file in data/adam-notes.",
    items: [
      { id: "nt-save", label: "Autosave delay", desc: "How long after you stop typing the note saves itself.", type: "number", store: cfg("adam-notes", "autosave_ms"), def: 800, min: 200, max: 10000, step: 100, unit: "ms", later: true },
      { id: "nt-refresh", label: "Check for outside edits", desc: "How often the note is compared with the file on disk, to pick up changes made elsewhere.", type: "number", store: cfg("adam-notes", "refresh_ms"), def: 3000, min: 500, max: 60000, step: 500, unit: "ms", later: true },
      { id: "nt-font", label: "Editor font size", desc: "Text size in the note editor.", type: "number", store: cfg("adam-notes", "font_size"), def: 13.5, min: 10, max: 24, step: 0.5, unit: "px", later: true },
      FLAG("nt-wrap", "Wrap long lines", "Soft-wrap lines at the width of the panel.", cfg("adam-notes", "wrap"), true, { later: true }),
      FLAG("nt-lines", "Line numbers", "Show line numbers beside the editor.", cfg("adam-notes", "line_numbers"), false, { later: true }),
      { id: "nt-notice", label: "Message duration", desc: "How long a short message (saved, copied, sent) stays on screen.", type: "number", store: cfg("adam-notes", "notice_ms"), def: 4000, min: 1000, max: 20000, step: 500, unit: "ms", later: true },
    ],
  },
  {
    id: "pomodoro", group: "panels", label: "Pomodoro",
    about: "The focus timer. Its clock runs in the status bar even while the panel is closed.",
    items: [
      { id: "po-focus", label: "Focus length", desc: "Minutes of one focus round.", type: "number", store: { pomo: "focus" }, def: 25, min: 1, max: 180, step: 1, unit: "min" },
      { id: "po-short", label: "Short break", desc: "Minutes of the break after a focus round.", type: "number", store: { pomo: "short" }, def: 5, min: 1, max: 60, step: 1, unit: "min" },
      { id: "po-long", label: "Long break", desc: "Minutes of the longer break after the last round of a set.", type: "number", store: { pomo: "long" }, def: 15, min: 1, max: 90, step: 1, unit: "min" },
      { id: "po-rounds", label: "Rounds before the long break", desc: "How many focus rounds make one set.", type: "number", store: { pomo: "rounds" }, def: 4, min: 1, max: 12, step: 1, unit: "" },
      FLAG("po-mute", "Mute Herdr's sounds during focus", "Quiet the sounds and outside notifications while a focus round is running.", { pomo: "mute" }),
    ],
  },
  {
    id: "spotify", group: "panels", label: "Spotify",
    about: "Remote control for the Spotify app on any of your devices (Premium). Sign-in and the device are managed inside the panel.",
    items: [
      { id: "sp-idle", label: "Stop the helper after pause", desc: "The panel can start its own Spotify copy (Soloist). After this many minutes of paused music it is stopped to free memory; the next Play starts it again. 0 keeps it running.", type: "number", store: cfg("adam-spotify", "idle_stop_minutes"), def: 30, min: 0, max: 600, step: 5, unit: "min" },
      FLAG("sp-mini", "Mini player in the status bar", "The Spotify logo, title and Previous / Play / Next in the status bar.", cfg("adam-status", "show_spotify")),
    ],
  },
  {
    id: "lichess", group: "panels", label: "Lichess",
    about: "Puzzles, Lichess TV and your ongoing games, through Lichess's documented API.",
    items: [
      SECONDS("li-poll", "Games refresh while open", "How often your ongoing games are fetched while the Play tab is in front.", cfg("adam-lichess", "poll_seconds"), 20, 5, 600),
      SECONDS("li-hidden", "Games refresh while hidden", "How often to look for 'your move' while you are elsewhere. Only runs when you have a game.", cfg("adam-lichess", "hidden_poll_seconds"), 60, 15, 1800, 5),
      { id: "li-recent", label: "Recent games shown", desc: "How many finished games are listed under Play.", type: "number", store: cfg("adam-lichess", "recent_games"), def: 10, min: 1, max: 30, step: 1, unit: "" },
      FLAG("li-moves", "Notify on your move", "Same switch as in Notifications.", cfg("adam-lichess", "notify_moves")),
      FLAG("li-challenges", "Notify on challenges", "Same switch as in Notifications.", cfg("adam-lichess", "notify_challenges")),
    ],
  },
  {
    id: "ports", group: "panels", label: "Ports",
    about: "What listens on your machine, and a way to stop it.",
    items: [
      { id: "pt-refresh", label: "Scan interval", desc: "How often the list of listening ports is read again while the window is open.", type: "number", store: { cfg: "adam-portal", key: "refresh" }, def: 5, min: 1, max: 120, step: 1, unit: "s" },
      { id: "pt-star", label: "Star colour", desc: "Colour of the star that marks a pinned port: 'accent' or a theme colour.", type: "choice", store: { cfg: "adam-portal", key: "star" }, def: "accent", options: [{ key: "accent", label: "Accent" }, { key: "ansi2", label: "Green" }, { key: "ansi3", label: "Yellow" }, { key: "ansi4", label: "Blue" }, { key: "ansi5", label: "Purple" }] },
      { id: "pt-open", label: "Open Ports", desc: "See what listens on your machine and stop it. Opens in its own window.", type: "action", button: "Open", open: "adam-portal" },
    ],
  },
  {
    id: "monitor", group: "panels", label: "System monitor",
    about: "The small card behind the pulse icon in the status bar: CPU, memory, GPU and disk.",
    items: [
      { id: "mo-every", label: "Sampling interval", desc: "How often a reading is taken while the card is open. A reading starts PowerShell for about a second, so a bigger number is lighter.", type: "number", store: cfg("adam-monitor", "interval_ms"), def: 2500, min: 500, max: 30000, step: 500, unit: "ms" },
      { id: "mo-history", label: "Graph history", desc: "How many readings the activity graphs keep (and how wide they are).", type: "number", store: cfg("adam-monitor", "history"), def: 30, min: 10, max: 120, step: 5, unit: "" },
      FLAG("mo-show", "Show in the status bar", "The pulse icon that opens the card.", cfg("adam-status", "show_monitor")),
    ],
  },

  // ───────────────────────────── Bars and extras ─────────────────────────────
  {
    id: "status", group: "bars", label: "Status bar",
    about: "What the bar at the bottom shows, and the Claude Code and Cursor numbers in it.",
    items: [
      FLAG("st-claude", "Model, effort, context and usage", "When the focused terminal runs Claude Code or Cursor: the model, effort, how full the context window is, and the 5-hour limit. Clicking context or usage opens a card.", cfg("adam-status", "show_claude")),
      FLAG("st-cache", "Prompt cache timer", "A clock between context and usage that counts down how long Claude Code's prompt cache stays warm. While it is warm a message reads the chat cheaply; once it is cold the next message writes it all again. Claude Code only. Nothing is sent to Claude to work it out.", cfg("adam-status", "show_cache")),
      FLAG("st-spotify", "Spotify mini player", "The Spotify logo, title and transport buttons, when the Spotify panel is in the layout.", cfg("adam-status", "show_spotify")),
      FLAG("st-agents", "Working-agents counter", "The ring and number of agents that are working, or waiting for you.", cfg("adam-status", "show_agents")),
      FLAG("st-monitor", "System monitor button", "The pulse icon that opens the CPU / memory / GPU / disk card.", cfg("adam-status", "show_monitor")),
      FLAG("st-palette", "Command palette button", "The button that opens the command palette.", cfg("adam-status", "show_palette")),
      FLAG("st-cursor", "Cursor plan usage", "Read your Cursor plan usage from Cursor's own API for the Usage card. Needs the token you connect in that card; it is stored encrypted for your Windows account and sent only to api2.cursor.sh. Off: no request is made at all.", cfg("adam-status", "cursor_usage"), true, { needs: "cursor" }),
      { id: "st-cursor-every", label: "Cursor usage refresh", desc: "Minutes between two reads of your Cursor usage.", type: "number", store: cfg("adam-status", "cursor_usage_minutes"), def: 5, min: 1, max: 120, step: 1, unit: "min" },
    ],
  },
  {
    id: "claude", group: "bars", label: "Claude Manager",
    about: "Skills, commands, agents, MCP servers, plugins and hooks of Claude Code, in one place.",
    items: [
      { id: "cm-open", label: "Open Claude Manager", desc: "Turn skills, commands, agents, MCP servers, plugins and hooks on and off. Changes are written to your Claude Code settings.", type: "action", button: "Open", open: "adam-claude-manager" },
    ],
  },
];
