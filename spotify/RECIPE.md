# Spotify

Control Spotify from the sidebar. Now playing, playlists and devices for the Spotify app on any of your devices. It plays no audio itself: it remote-controls Spotify through the Web API, which needs **Spotify Premium**. The status bar gets a mini player with Previous / Play / Next.

![Spotify](preview.png)

## What you see

- Three pages (Now, Playlists, Devices); album art, title, a progress bar and controls.

## How it behaves

- The sign-in is a browser flow with a redirect to your own machine; the tokens stay on your machine.
- Idle stop: the helper player is stopped after the minutes you set in ADAM Settings (30 by default).

## Built from

- `mods/adam-spotify/main.js`: the panel; `spotify.js`: sign-in and API calls.
- `soloist.js`, `listener.ps1`: the optional helper player.
- `NOTICE.md`: Soloist is not part of this repository.
- `mod.json`: the mod's name (`adam-spotify`) and its entry file `main.js`.
- Settings: every option is read live from `shared("adam.cfg")`, the store that ADAM Settings (the `settings` folder) writes to; a missing value falls back to the default in the code.
- Programs it runs on the person's machine: `curl.exe` and `tar.exe` to download Soloist, PowerShell to start it, your browser for the sign-in.

## Watch out

- Soloist must not be redistributed; each user needs their own API key.
- The mini player needs the panel's copy to have started once.
- Made for Herdr on Windows: paths and programs (PowerShell, `curl.exe`) are the Windows ones.
- Read the files before adding: this mod runs programs (see Built from).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/adam-spotify` passes.
- The sign-in is a browser flow with a redirect to your own machine; the tokens stay on your machine (try it).
- Idle stop: the helper player is stopped after the minutes you set in ADAM Settings (30 by default) (try it).
