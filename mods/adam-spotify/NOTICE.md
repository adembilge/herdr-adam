# adam-spotify

Written for ADAM. The design (Spotify Web API + OAuth PKCE with a loopback redirect, a local listener
to catch it, plain-JS SHA-256 because `crypto.subtle` never returns in the mod runtime, the 204 =
"nothing playing" and `/items` notes) follows ideas from CodeyPacker/herdr-mods `spotify` (MIT).
The responsive bar/card layout idea is from a88as/herdify (MIT). No code was copied.

The player: Spotify Soloist (Spotify's own headless Connect client, https://developer.spotify.com/documentation/soloist),
downloaded from Spotify's site by soloist.js into the Herdr home's data folder. It is not part of this repo and
must not be redistributed; each user needs their own Soloist API key (`soloist.exe setup-api-key`).
