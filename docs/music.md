# Music on the WiiM Pro

Status: **decided for the prototype** (decision 53). The Pi controls Spotify through the Spotify Web API and plays on the WiiM Pro by Spotify Connect. The music itself streams from Spotify to the WiiM; the Pi only says what to play.

## Set-up (once, on the director's setup page)

1. You need Spotify Premium: since February 2026 a Spotify developer app only works while its owner has Premium, and serves at most five users.
2. Open the director's **Setup** page (`/director/setup`). Under "Spotify on the WiiM" it shows the redirect URI to use, such as `https://192.168.1.50:8443/setup/spotify/callback`: Spotify only allows https (or plain http on the same computer), so the login comes back to the Pi's HTTPS port. It needs the home certificate on the Pi ([phone app](phone.md)).
3. At <https://developer.spotify.com/dashboard>, create an app ("Machine Room", Web API) with exactly that redirect URI. Copy the client ID; no client secret is needed.
4. Paste the client ID (and the speaker's name, "WiiM" by default: the first Spotify Connect device whose name starts with it) and save, then **Link Spotify**. Agree at Spotify. If the laptop warns about the Pi's certificate on the way back, continue (or install the home certificate on the laptop too). The director returns saying "Spotify is linked". The speaker can be changed and saved at any time without linking again; **Forget Spotify** clears the client ID, speaker and link to start over.
5. Make sure the WiiM shows up in Spotify: play something on it from the Spotify app once.

The link (a refresh token) is kept in the Pi's database and replaced whenever Spotify hands out a new one. Open the director with the same address you registered (IP or name): the redirect URI must match exactly. If Spotify stops accepting the link (reported changes in 2026 limit refresh tokens to six months; unverified), link it again.

## The director's Music panel

- What is playing, play (a chosen playlist, or carry on), pause, volume, and reload the playlist list.
- On the setup page, **Music for each game**: a playlist per game from your own and followed playlists, saved in the Pi's database, and **Start it with each round**: when on, starting a round plays that game's playlist on the WiiM, and Stop pauses it.

What is playing is asked of Spotify every ten seconds, only while a director page is open.

## Code

`server/src/spotify.ts` (login, token refresh, devices, play, pause, volume, playlists), `server/src/music.ts` (assignments and status), `director/src/MusicPanel.vue`, `director/src/SetupPanel.vue`; routes `GET /setup/spotify/login` and `/setup/spotify/callback`. Tests use a pretend Spotify; nothing has been tried against the real one yet.
