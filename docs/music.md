# Music on the WiiM Pro

Status: **decided for the prototype** (decision 53). The Pi controls Spotify through the Spotify Web API and plays on the WiiM Pro by Spotify Connect. The music itself streams from Spotify to the WiiM; the Pi only says what to play.

## Set-up (once)

1. You need Spotify Premium: since February 2026 a Spotify developer app only works while its owner has Premium, and serves at most five users.
2. At <https://developer.spotify.com/dashboard>, create an app ("Machine Room", Web API). Add the redirect URI `http://127.0.0.1:8888/callback` exactly (Spotify allows plain http only for a loopback address, and not the name `localhost`). Copy the client ID; no client secret is needed.
3. On the Mac: `node scripts/spotify/login.mjs <client id>`. The browser opens Spotify's login; agree, and the script saves `.local/spotify.json` (ignored by git).
4. `yarn deploy --spotify` copies it to the Pi's data folder. Later deploys leave the Pi's copy alone, because Spotify may replace the token on the Pi.
5. Make sure the WiiM shows up in Spotify: play something on it from the Spotify app once. The Pi looks for a Spotify Connect device whose name starts with "WiiM" (set `SPOTIFY_DEVICE` to change that).

If Spotify stops accepting the login (reported changes in 2026 limit refresh tokens to six months; unverified), run steps 3 and 4 again.

## The director's Music panel

- What is playing, play (a chosen playlist, or carry on), pause, volume, and reload the playlist list.
- **A playlist for each game**: chosen from your own and followed playlists; saved on the Pi in `data/music.json`.
- **Start it with each round**: when on, starting a round plays that game's playlist on the WiiM, and Stop pauses it.

What is playing is asked of Spotify every ten seconds, only while a director page is open.

## Code

`server/src/spotify.ts` (token refresh, devices, play, pause, volume, playlists), `server/src/music.ts` (assignments and status), `director/src/MusicPanel.vue`, `scripts/spotify/login.mjs`. Tests use a pretend Spotify; nothing has been tried against the real one yet.
