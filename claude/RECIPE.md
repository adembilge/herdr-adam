# Claude cards

What is inside the status bar chips. The three cards the status bar opens: **Context** (how full the window is, with cached, new and last-reply tokens and the session totals), **Prompt cache** (the time the cache stays warm, its hit ratio and what a cold cache would rewrite) and **Usage** (cost and the 5-hour and weekly limits, or Cursor's plan pools). A **Manager** button opens the Claude Manager. For Cursor, a button connects a token from the clipboard.

![Claude cards](preview.png)

## What you see

- A 250-wide popup with a bar and rows of numbers; a 262-wide one for the prompt cache with a large countdown, a bar and five rows (length, hit ratio, requests and misses, tokens read by the last reply, tokens a cold cache would rewrite); another with two limit bars and when each resets.

## How it behaves

- Display only: props are `{ kind: "context" | "cache" | "usage", data }`, where `data` is what Claude Code (or the Cursor hook) reports.
- The Cursor token is read from the clipboard, checked for the shape of a token, stored encrypted for this Windows account (DPAPI) and never shown or logged.

## Built from

- `mods/adam-claude/main.js`: the cards and the token buttons.
- `mod.json`: the mod's name (`adam-claude`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: PowerShell to store and forget the Cursor token.

## Watch out

- Needs the status bar (the `status` folder), which opens it with the data.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-claude` passes.
- Display only: props are `{ kind: "context" | "cache" | "usage", data }`, where `data` is what Claude Code (or the Cursor hook) reports (try it).
- The Cursor token is read from the clipboard, checked for the shape of a token, stored encrypted for this Windows account (DPAPI) and never shown or logged (try it).
