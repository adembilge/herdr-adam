# Prompt

One small dialog for every rename.

<img src="preview.png" alt="Prompt" width="100%">

A text box with a title. `Enter` saves, `Esc` cancels. Renaming a space or a tab opens it with the current name selected, and saving runs the command it was opened for.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/prompt
```

Or by hand: copy `mods/adam-prompt` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-prompt
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
