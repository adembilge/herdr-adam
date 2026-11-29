# Files

Browse the project, hand files to agents. A read-only file tree with Git's view of it (changed files tinted, new ones marked), a filter box, and a viewer that opens a file in its own tab: code with changed lines tinted, Markdown as a rendered preview, PDFs rendered with pdf.js.

![Files](preview.png)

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
- `mod.json`: the mod's name (`adam-files`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: `git` to read the tree's status, and your editor or file manager when you open a file.

## Watch out

- Read-only: it never writes to your files.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-files` passes.
- The tree rereads every 10 seconds on top of watching the folder; an open file is checked every 2 seconds. Both are adjustable (try it).
- Markdown opens as a preview or as code (setting); each tab remembers the last choice (try it).
