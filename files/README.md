# Files

Browse the project, hand files to agents.

<img src="preview.png" alt="Files" width="100%">

A read-only file tree with Git's view of it (changed files tinted, new ones marked), a filter box, and a viewer that opens a file in its own tab: code with changed lines tinted, Markdown as a rendered preview, PDFs rendered with pdf.js.

Hand a file to an agent: a running one, a sub-agent under it, or a new one. The file's path goes, not its text, so the agent reads it as it is by then. Right-click to open in your editor or file manager.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/files
```

Or by hand: copy `mods/adam-files` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-files
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
