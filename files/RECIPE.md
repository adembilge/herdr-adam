# Files

## What you see

- A header with the folder, a filter field, show-hidden and collapse buttons, and the tree with icons.

## How it behaves

- The tree rereads every 10 seconds on top of watching the folder; an open file is checked every 2 seconds. Both are adjustable.
- Markdown opens as a preview or as code (setting); each tab remembers the last choice.

## Built from

- `mods/adam-files/main.js`: one class playing three roles (sidebar, viewer, menu).
- `files/`: tree, Git reads, filter, icons, shell helpers.
- `views/`: tree, viewer, pdf, context menu.
- `actions/`: handing a file to an agent, opening elsewhere.
- `vendor/pdfjs`: pdf.js (Apache-2.0).
- `mod.json`: the overlay or panel settings.
- Settings: the **Files** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Read-only: it never writes to your files.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

`git` to read the tree's status, and your editor or file manager when you open a file.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-files` passes.
- The behaviour listed above works in the ADAM layout.
