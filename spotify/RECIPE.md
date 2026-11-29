# Spotify

## What you see

- Three pages (Now, Playlists, Devices); album art, title, a progress bar and controls.

## How it behaves

- The sign-in is a browser flow with a redirect to your own machine; the tokens stay on your machine.
- Idle stop: the helper player is stopped after the minutes you set in ADAM Settings (30 by default).

## Built from

- `mods/adam-spotify/main.js`: the panel; `spotify.js`: sign-in and API calls.
- `soloist.js`, `listener.ps1`: the optional helper player.
- `NOTICE.md`: Soloist is not part of this repository.
- `mod.json`: the overlay or panel settings.
- Settings: the **Spotify** tab of ADAM Settings (`settings/`), stored under `shared("adam.cfg")`.

## Watch out

- Soloist must not be redistributed; each user needs their own API key.
- The mini player needs the panel's copy to have started once.
- Type-check a mod with `npx -p typescript tsc -p jsconfig.json` where it has a `jsconfig.json`.

## What it runs on your machine

`curl.exe` and `tar.exe` to download Soloist, PowerShell to start it, your browser for the sign-in.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-spotify` passes.
- The behaviour listed above works in the ADAM layout.
