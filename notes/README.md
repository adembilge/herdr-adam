# Notes

One Markdown note for every space.

<img src="preview.png" alt="Notes" width="100%">

Go to a space and its note is the one shown. Edit the Markdown, coloured as you write it, and it saves itself a moment after you stop typing; or switch to **Preview** and tick the `- [ ]` boxes.

Right-click the note: **Send to an agent** lists the agents of this space and pastes the selection (or a reference to the note) into one. You read it and press Enter; nothing is sent for you. Other mods can leave text for Notes in an inbox.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/notes
```

Or by hand: copy `mods/adam-notes` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-notes
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
