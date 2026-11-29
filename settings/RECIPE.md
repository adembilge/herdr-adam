# ADAM Settings

Every setting of every mod, in one window. Press the **ADAM** button at the bottom of the sidebar. The window has a tab for each mod, a search box that looks through every setting, and a description under every row. A row that differs from its default says so and can be reset on its own; a tab can be reset as a whole.

![ADAM Settings](preview.png)

## What you see

- A 900 × 640 dialog: tabs on the left in three groups (Application, Panels, Bars and extras), the rows of the tab on the right.
- Each row: a title, what it does, and a switch, a set of choices, a number you can step or type, or an Open button.
- Small badges: *needs gh*, *needs cursor*, *applies on reopen*, *Reset*.

## How it behaves

- Typing in the search box lists matching rows from every tab.
- Reset on a row removes the stored value so the default applies again; Reset tab asks twice.
- Islands edits the layout itself (`layout.set`).

## Built from

- `mods/adam-settings/registry.js`: every setting, where it lives and its default.
- `mods/adam-settings/main.js`: the window.
- Other mods read `shared("adam.cfg")["<mod>"]`.
- `mod.json`: the mod's name (`adam-settings`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- It runs no programs and makes no network requests.

## Watch out

- A new setting is one entry in `registry.js` plus a read in the mod that uses it.
- Durations of the Tabs, Sidebar and Files mods are saved as strings like `15s`; the others as plain numbers.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Nothing here runs a program or opens the network, so the files are safe to read and copy as they are.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-settings` passes.
- Typing in the search box lists matching rows from every tab (try it).
- Reset on a row removes the stored value so the default applies again; Reset tab asks twice (try it).
- Islands edits the layout itself (`layout.set`) (try it).
