# GitHub

## What you see

- A header with the repository and branch, six icon tabs, and the list of the tab. A separate diff window.

## How it behaves

- The panel follows the focused terminal's repository.
- Notifications look at GitHub once a minute (adjustable) and the first look only remembers what is there.
- Palette commands: `adam-git.tab-changes`, `tab-prs`, `tab-history`… open the panel on that tab.

## Built from

- `mods/adam-git/main.js`: the panel; `tabs/`: one file per tab.
- `diffview.js`, `diffparse.js`, `syntax.js`: the diff window.
- `graph.js`, `core.js`, `repos.js`, `failed.js`: git and gh helpers.
- `watch.js`: the notification watcher (a second copy of the mod with props `{ role: "watch" }`).
- `mod.json`: the overlay or panel settings.
- Settings: the **GitHub** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Needs `git` and a logged-in `gh`.
- Each watcher look makes several `gh` calls; keep the interval generous.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

`git` and `gh` in the repository you are working in.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-git` passes.
- The behaviour listed above works in the ADAM layout.
