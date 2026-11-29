# adam-spotify

Written for ADAM. The design (Spotify Web API + OAuth PKCE with a loopback redirect, a local listener
to catch it, plain-JS SHA-256 because `crypto.subtle` never returns in the mod runtime, the 204 =
"nothing playing" and `/items` notes) follows ideas from CodeyPacker/herdr-mods `spotify` (MIT).
The responsive bar/card layout idea is from a88as/herdify (MIT). No code was copied.
