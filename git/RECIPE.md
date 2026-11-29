# GitHub

Git and GitHub in a single panel. One panel for the repository you are working in, with six tabs: **Changes** (unstaged, staged, untracked as a tree or flat list, commit, amend, stashes), **Branches** (search, switch, create, merge, fast-forward, push, delete, review against a base), **History** (the graph of every branch with pull request, workflow run and release marks), **PRs**, **CI** and **Issues**.

![GitHub](preview.png)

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
- `mod.json`: the mod's name (`adam-git`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: `git` and `gh` in the repository you are working in.

## Watch out

- Needs `git` and a logged-in `gh`.
- Each watcher look makes several `gh` calls; keep the interval generous.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-git` passes.
- The panel follows the focused terminal's repository (try it).
- Notifications look at GitHub once a minute (adjustable) and the first look only remembers what is there (try it).
- Palette commands: `adam-git.tab-changes`, `tab-prs`, `tab-history`… open the panel on that tab (try it).
