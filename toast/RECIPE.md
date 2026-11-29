# Notifications

A real Windows notification for every agent. Herdr's in-window toast is replaced by a Windows notification, so it looks the same wherever you are and follows Do Not Disturb. Clicking it brings Herdr forward and goes to that agent. Herdr still plays its own sound.

![Notifications](preview.png)

## What you see

- The standard Windows notification with the Herdr icon, a title, a short line and a detail line.

## How it behaves

- The layout's `toast` block hands each notification to this mod, which passes it to Windows and closes at once: one notification is one PowerShell run, and nothing keeps running.
- Pressing it opens an `adam-herdr:` link that `toast-go.ps1` answers.

## Built from

- `mods/adam-toast/main.js`: the hand-over.
- `status/mods/adam-status/win-toast.ps1` and `toast-go.ps1`: the notification and the link handler.
- `mod.json`: the mod's name (`adam-toast`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: `powershell.exe -STA -File win-toast.ps1` for each notification.

## Watch out

- Needs the status folder's two scripts and `powershell.exe` (Windows PowerShell, which can show toasts).
- Notifications also depend on **Notifications outside the app** in ADAM Settings.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-toast` passes.
- The layout's `toast` block hands each notification to this mod, which passes it to Windows and closes at once: one notification is one PowerShell run, and nothing keeps running (try it).
- Pressing it opens an `adam-herdr:` link that `toast-go.ps1` answers (try it).
