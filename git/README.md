# GitHub

Git and GitHub in a single panel.

<img src="preview.png" alt="GitHub" width="100%">

One panel for the repository you are working in, with six tabs: **Changes** (unstaged, staged, untracked as a tree or flat list, commit, amend, stashes), **Branches** (search, switch, create, merge, fast-forward, push, delete, review against a base), **History** (the graph of every branch with pull request, workflow run and release marks), **PRs**, **CI** and **Issues**.

Diffs open in their own window: side by side or inline, word marks, syntax colours, stage or unstage hunks, viewed ticks and branch review notes. A background watcher notifies you when CI finishes, a pull request changes, a review is requested or an issue is assigned to you.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/git
```

Or by hand: copy `mods/adam-git` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-git
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
