# Notifications

## What you see

- The standard Windows notification with the Herdr icon, a title, a short line and a detail line.

## How it behaves

- The layout's `toast` block hands each notification to this mod, which passes it to Windows and closes at once: one notification is one PowerShell run, and nothing keeps running.
- Pressing it opens an `adam-herdr:` link that `toast-go.ps1` answers.

## Built from

- `mods/adam-toast/main.js`: the hand-over.
- `status/mods/adam-status/win-toast.ps1` and `toast-go.ps1`: the notification and the link handler.
- `mod.json`: the overlay or panel settings.
- Settings: the **Notifications** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Needs the status folder's two scripts and `powershell.exe` (Windows PowerShell, which can show toasts).
- Notifications also depend on **Notifications outside the app** in ADAM Settings.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

`powershell.exe -STA -File win-toast.ps1` for each notification.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-toast` passes.
- The behaviour listed above works in the ADAM layout.
