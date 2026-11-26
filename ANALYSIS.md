# ADAM layout for Herdr: feasibility analysis

Status: analysis only. No implementation has started.
Base layout: `main-copy` (a clone of Herdr `main` 0.1.18). Feature reference: the `kanso` layout.
Deliverable: a shareable Herdr layout plugin (layout JSON, mods folder, `RECIPE.md`, `preview.png`), published from the private repo `herdr-adam` and made public later.

## 1. Verdict

Everything in the request is feasible with Herdr's mod system. Nothing needs to change in `herdr-app` itself. The work is mostly cloning and trimming existing mods, plus one genuinely large feature (agent schedules).

| Area | Feasibility | Effort | Main risk |
|---|---|---|---|
| Sidebar header (logo, search, toggle) | Keep as is | none | none |
| Merged "Spaces" tree with agents under each space | Feasible | medium | row layout and sizing |
| Branch name next to every space | Feasible | low | none (`spaces()[i].branch` exists) |
| Space "+" button and right-click menu | Feasible | medium | where the menu is rendered (see 4.3) |
| New Conversation with agent icons | Feasible | medium | agents that do not report status |
| Agent schedule | Feasible, but the largest item | high | Kanso implementation is large and unlicensed |
| Agent row with spinner status | Feasible | medium | only agents that report OSC 7501 status animate |
| Footer reduced to two settings entries | Feasible | low | "ADAM Settings" content not defined yet |
| Bottom bar: working-agents circle | Feasible | low | none |
| Bottom bar: command icon | Feasible | low | none |
| Right tab buttons as icon-only | Feasible | low | `better-tabs` may need a small patch |

## 2. What exists today (verified in `~/.config/herdr-app`)

### 2.1 `layouts/main-copy.json`
- Root row: `sidebar` (268 px, column) + `work` (column).
- Sidebar children: `brand` (`workspace-chrome`, 46 px), `sidebar-lists` (column with `spaces` = `better-sidebar` and `agents` = `agents`), `sidebar-footer` (`workspace-chrome` with `footer: true`, 69 px).
- Work children: `tabs` (`better-tabs`, 42 px, holds the Files / Changes / PRs buttons), `work-body` (main pane plus the right panel stack, hidden by default), `status` (`workspace-status`, 28 px).
- Right panel stack: `better-files`, `better-changes`, `branch-pr`.

### 2.2 Mods this layout uses
- `workspace-chrome` (3 KB): header with logo, Search and sidebar toggle; footer with Settings and "Add machine". Small and easy to clone.
- `workspace-status` (2 KB): the bottom bar. It prints computer name, branch, agent count and the palette hint as text. Small and easy to clone.
- `better-sidebar` (100 KB): views `spaces`, `agents`, `lists`, `footer`, `panel-toggle`. Its schema already has a `combined` option: spaces with each space's tabs and agents beneath, which is close to the requested merged tree.
- `better-tabs`: tab pills and the Files / Changes / PRs buttons. The buttons are declared in the layout JSON, each with `label`, `icon`, `when` and `action`.
- `menu` and `new-menu`: shipped menus. Space right-click items today: Rename, New worktree, Open worktree, Close. The worktree dialogs are the shipped `worktree` mod (`{space, action: "new" | "open"}`).

### 2.3 What Kanso offers
- `kanso-spaces` (840 KB): sidebar with `context-menu.js`, `menu-actions.js` ("New conversation…", "New in a worktree…", "Schedule…"), `schedule-dialog.js`, `schedules.js`, `clock.js`, `kdb.js` (SQLite store) and `sidebar-footer.js`.
- `kanso-status` (236 KB): `model.js#workingItem` (count of agents with status `working`, tooltip "N agents working", mark `working`/`idle`) and `status-bar.js#paletteDoor` (icon button `lu-command` with the bound chord in its tooltip).
- Kanso is much larger than what we need. We take ideas and small pieces, not whole mods.

### 2.4 Platform pieces we can build on
- Data: `spaces()` (with `branch`, `machine`, `tabs`), `agents()` (with `status`: working, blocked, idle, done), `panes()`, `theme()`, `keys()`, `knownAgents()` (installed agents plus their `run` argv).
- Commands: `space.new`, `space.rename`, `space.close`, `tab.new {argv, space, task}`, `terminal.open`, `app.palette`, `app.settings`, `layout.resize`, plus the `worktree` dialog mod.
- Icons: `icons/claude.svg`, `cursor.svg`, `antigravity.svg`, `gemini.svg`, `codex.svg` and more already ship (brand icons: Simple Icons CC0, LobeHub MIT).
- Animation: the app's gpui-kit copy adds `frames` and `loop`, so a native spinner is possible. A `spinner.svg` already exists in `workspace-chrome`.

## 3. Requirement by requirement

### LEFT PANEL

**1. Header (logo, search, sidebar toggle): unchanged.**
Copy `workspace-chrome` as `adam-chrome` and keep the header branch of `render()` untouched. Rename the visible label from "Herdr" only if you want to (not requested, so it stays).

**2. Spaces and Agents merge into one list titled "Spaces", with a "+" next to the title and no Sort button.**
- Layout change: drop the `agents` block, keep one tall block.
- Implementation: clone `better-sidebar` as `adam-sidebar`, use its `lists` view with `combined`-style nesting, and write a new section header: title "Spaces", a "+" icon button on the right, nothing else.
- The header "+" starts a new space (folder picker `pickFolder()`, then `space.new {folder}`). This is my assumption; please confirm (Q1).
- Removing Sort: delete the Sort control from the cloned header.

**3. Every space row shows its branch and ends with a "+" button.**
- Row: `space name` + muted `branch` + flex spacer + "+" button. `spaces()[i].branch` is available, so "main" is shown too (we simply never hide it).
- Per-row "+" opens the New Conversation menu for that space (assumption, Q2).
- Right-click on a space opens a popup with, in this order: Rename, New worktree, Open worktree, Close (identical to today, wired to `space.rename`, the `worktree` dialog, `space.close`), then a separator and:
  - **New Conversation** → submenu: Terminal, Claude Code, Cursor, Antigravity, each with its small agent icon. Starts the program inside that space: `tab.new {space, argv}` (or `terminal.open`). The list should come from `knownAgents()` filtered to these four, so uninstalled ones can be greyed out.
  - **Schedule agent…** → opens a schedule dialog (see below).
- Risk: the shipped `menu` mod serves space right-clicks and the layout key `terminal_menu` is documented as terminal-only. Kanso solves this by opening its own popup from the sidebar row (`context-menu.js`). We will do the same: the sidebar row handles right-click itself and opens an `adam-menu` popup. The first spike should confirm this works for rows.

**Schedule (the biggest item).**
- Kanso's version: `schedule-dialog.js` (UI), `schedules.js` (reconcile and arm), `clock.js` (timers), `kdb.js` and `platform-sqlite.js` (storage), `worktreeBase`, "new worktree from base branch" option.
- Our version, phased:
  - v1: dialog with prompt, agent, space/folder, time (once or daily/weekly), stored in the mod's own JSON via mod storage. A timer in the mod fires `tab.new {space, argv, task}` while Herdr is open.
  - v2: survive app restarts and fire while the window is closed by arming the timer in herdr-core (`hc`), like Kanso's `armSchedule` does.
  - v3: optional "run in a new worktree".
- Licensing: the Kanso mods contain no license file. Before anything derived from them goes into a public repo we must either get permission or rewrite the logic from scratch (we only need the behaviour, not their code). The plan below assumes a clean rewrite.

**4. Agents under each space.**
Row layout: `[agent icon] [session name] [time] [status circle]`.
- Icon: `agents()[i].program.icon` tinted per theme, 14 px.
- Session name: the tab name or terminal title; `better-sidebar` already has an `agent_name` setting (`tab` or `title`).
- Time: elapsed since last activity or since start (needs a small per-agent timestamp store; Kanso keeps `spaces.since`). Format: `now`, `5m`, `2h`, `3d`. Please confirm which one (Q3).
- Status circle: working = rotating arc, idle = static ring or dot, blocked = accent-colored dot, done = check dot. Uses the native `loop` animation, so no timers in JS.
- Click: `agent.focus`. Order: publish with `setAgentOrder()` so `agent.next/prev` follow the sidebar order.
- Limitation: only programs that report status through OSC 7501 animate. Claude Code works. Cursor already has a hook on this machine (`~/.cursor/hooks/herdr-status.ps1`). Antigravity has no known status hook yet, so it may show only the idle ring (to verify, Q4).

**5. Footer.**
Keep two entries only: **ADAM Settings** and **Herdr Settings** (Herdr Settings unchanged: `app.settings`). "Add machine" is removed. The ADAM Settings content is to be defined by you; until then the entry opens a placeholder dialog (Q5). Settings will live in `mod.json > settings`, which Herdr renders automatically.

### BOTTOM BAR

Clone `workspace-status` as `adam-status`. New content, left to right:
1. Removed: "This computer", branch, "N agents" text.
2. A status circle plus a number. The circle spins when at least one agent is working, otherwise it is still. Hover tooltip: `N agents working` (singular "1 agent working"; text "0 agents working" when none). The number next to it is the working count.
3. Right side: the "Ctrl+Shift+P" text is replaced by a small command icon. Hover tooltip shows the real bound chord (read from `keys()`, the same logic the current hint uses). Click runs `app.palette`.

The blocked count ("needs you") currently shown as text moves into the circle: if any agent is blocked, the circle takes the blocked color and the tooltip adds "· N need you". This goes beyond the request; confirm (Q6).

### MIDDLE PANEL
Unchanged: same tabs, panes, header, and pane card style from `main-copy`.

### RIGHT TOP PANEL
Files / Changes / PRs stay. They become icon-only with tooltips. In `better-tabs` the button `label` appears to be used for display, so we clone it as `adam-tabs` and make the button render icon-only, moving `label` into the tooltip. Needs a short read of the button renderer (the mod is 47 KB).

## 4. Proposed technical design

### 4.1 Layout `layouts/adam.json`
```
root (row)
├─ sidebar (column, 268 px, chrome)
│  ├─ brand        -> adam-chrome          (46 px)
│  ├─ spaces       -> adam-sidebar         (weight 1)   merged Spaces + agents
│  └─ sidebar-foot -> adam-chrome footer   (~64 px)     ADAM Settings, Herdr Settings
└─ work (column)
   ├─ tabs         -> adam-tabs            (42 px)      icon-only Files/Changes/PRs
   ├─ work-body    -> unchanged (main tab + right panel stack)
   └─ status       -> adam-status          (28 px)
```
The right panel keeps `better-files`, `better-changes`, `branch-pr` untouched (shipped mods, not cloned).

### 4.2 Mods (all namespaced `adam-*` to avoid collisions in shared installs)
| Mod | Source | Notes |
|---|---|---|
| `adam-chrome` | clone of `workspace-chrome` | header unchanged, footer rewritten |
| `adam-sidebar` | clone of `better-sidebar` | merged tree, rows, "+" buttons, header |
| `adam-menu` | new | space context menu, new-conversation submenu |
| `adam-schedule` | new | dialog, store, timer |
| `adam-status` | clone of `workspace-status` | circle, count, command icon |
| `adam-tabs` | clone of `better-tabs` | icon-only buttons |
| `adam-settings` | new | ADAM Settings dialog (placeholder first) |

### 4.3 Repo layout (private repo `herdr-adam`, public later)
```
layouts/adam.json
layouts/adam.svg            preview for the settings screen
mods/adam-*/
RECIPE.md                   brief to rebuild from scratch (required for herdr.dev)
preview.png
README.md
install.ps1                 copies into ~/.config/herdr-app, never overwrites
```
Publishing follows Herdr's rules: public repo, topics `herdr-layout`; the `RECIPE.md` sections are in the order Herdr requires.

### 4.4 Development workflow
- Work in this repo and sync to `~/.config/herdr-app` with a small script, since Herdr hot-reloads files within a second.
- After every change: check `layout.error`, run `herdr-app check mods/<mod>`, and capture `herdr-app shot` for the preview.
- Escape hatch if the layout breaks: `ctrl-alt-shift-escape`.
- Each iteration: edit, sync, check, shot.

## 5. Suggested phases
1. **Scaffold**: repo, sync script, `adam.json` that only renames `main-copy`. Verify switch and rollback.
2. **Bottom bar and right icons** (lowest risk, quick visible wins).
3. **Footer** (two entries).
4. **Sidebar tree**: merged list, branch label, "+" buttons, agent rows with status.
5. **Context menu and New Conversation** with icons.
6. **Schedule** v1, then v2.
7. **Polish**: preview, RECIPE.md, README, install script, make repo public.

## 6. Questions that decide behaviour

1. What should the header "+" next to "Spaces" do: new space from a folder picker, or something else?
2. What should the per-space "+" at the end of a row do: open the New Conversation menu, or add a tab/terminal immediately?
3. The agent "time": time since the agent started, time since its last activity, or time since its last status change?
4. Antigravity: OK if it only shows an idle ring until a status hook exists for it?
5. ADAM Settings: you said you would describe it at the end. Placeholder dialog until then?
6. Should "blocked" (agent needs you) be visible in the bottom circle (color plus tooltip)? You did not ask for it, but removing the text loses that signal.
7. Spaces on other machines: with "Add machine" removed, should remote spaces still be listed, grouped by machine, or should the list be local only?
8. Item 4 in your list ends with an empty bullet ("Spaces altında agentlar olacak ... -"). Was something meant to follow it?
9. Schedule: is v1 (works while Herdr is open) acceptable first, with restart-safe scheduling in v2?
10. Kanso mods have no license. OK with a clean rewrite of the schedule logic rather than copying their code?
