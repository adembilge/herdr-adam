# Spotify

Control Spotify from the sidebar.

<img src="preview.png" alt="Spotify" width="100%">

Now playing, playlists and devices for the Spotify app on any of your devices. It plays no audio itself: it remote-controls Spotify through the Web API, which needs **Spotify Premium**. The status bar gets a mini player with Previous / Play / Next.

Connect once: create an app on the Spotify developer dashboard, add the redirect URI the panel shows, press **Connect**. As a helper player the panel can start Spotify's own Soloist (downloaded from Spotify's site, with your own Soloist API key); it is stopped after a pause so it does not stay in memory.

## Install

Tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this mod: https://github.com/adembilge/herdr-adam/tree/main/spotify
```

Or by hand: copy `mods/adam-spotify` (or symlink it) into `~/.config/herdr-app/mods/`, then check it loads:

```sh
herdr-app check ~/.config/herdr-app/mods/adam-spotify
```

It is placed by the ADAM layout (`layout/layouts/adam.json`); without that layout, add the mod to your own layout or open it with `mod.open`.

`RECIPE.md` has the full details, including what it runs on your machine.
