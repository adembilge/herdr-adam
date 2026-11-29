# Brand row

The top and the bottom of the sidebar. The row at the top of the sidebar with the app's logo and name, a search button (opens the picker) and a button that folds the sidebar to a slim rail. At the bottom, the **ADAM** button opens ADAM Settings and the **Herdr** button opens Herdr's own settings, with a dot when an update is ready.

![Brand row](preview.png)

## What you see

- A brand row with the logo, `Herdr`, a search icon and a sidebar toggle.
- A footer with two buttons side by side; on the rail they stack as icons.

## How it behaves

- The rail is chosen by the sidebar's width, so dragging its edge narrows it too; the width it had is remembered.
- In Islands mode the row and the footer are rounded cards.

## Built from

- `mods/adam-chrome/main.js`: the row and the footer (`props.footer` picks the footer).
- `polish.js`: the refined-typography switch.
- `*.svg`: the icons.
- `mod.json`: the mod's name (`adam-chrome`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- It runs no programs and makes no network requests.

## Watch out

- The **ADAM** button runs `mod.open` on `adam-settings`, so it needs the settings folder.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Nothing here runs a program or opens the network, so the files are safe to read and copy as they are.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-chrome` passes.
- The rail is chosen by the sidebar's width, so dragging its edge narrows it too; the width it had is remembered (try it).
- In Islands mode the row and the footer are rounded cards (try it).
