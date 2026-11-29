# ADAM Settings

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
- `mod.json`: the overlay or panel settings.
- Settings: the **ADAM Settings** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- A new setting is one entry in `registry.js` plus a read in the mod that uses it.
- Durations of the Tabs, Sidebar and Files mods are saved as strings like `15s`; the others as plain numbers.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

Nothing.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-settings` passes.
- The behaviour listed above works in the ADAM layout.
