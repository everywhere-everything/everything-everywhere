# Music

Status: **decided for the prototype** (decisions 53 and 65). The gamekeeper chooses specific songs for each game, chapter and mood; the Pi finds them through the Spotify Web API and plays them on any Spotify Connect speaker (ours is a WiiM Pro). The music streams from Spotify to the speaker; the Pi only says what to play.

## Set-up (once, on the director's setup page)

1. You need Spotify Premium: since February 2026 a Spotify developer app only works while its owner has Premium, and serves at most five users.
2. Open the director's **Setup** page (`/director/setup`). Under "Spotify" it shows the redirect URI to use, such as `https://192.168.1.50:8443/setup/spotify/callback`: Spotify only allows https (or plain http on the same computer), so the login comes back to the Pi's HTTPS port. It needs the home certificate on the Pi ([phone app](phone.md)).
3. At <https://developer.spotify.com/dashboard>, create an app ("Machine Room", Web API) with exactly that redirect URI. Copy the client ID; no client secret is needed.
4. Paste the client ID (and the speaker's name, "WiiM" by default: the first Spotify Connect device whose name starts with it, so any make works) and save, then **Link Spotify**. Agree at Spotify. If the laptop warns about the Pi's certificate on the way back, continue (or install the home certificate on the laptop too). The director returns saying "Spotify is linked". The speaker can be changed and saved at any time without linking again; **Forget Spotify** clears the client ID, speaker and link to start over.
5. Make sure the speaker shows up in Spotify: play something on it from the Spotify app once.

The Pi asks Spotify for two permissions only: reading and controlling playback (`user-read-playback-state`, `user-modify-playback-state`). Searching for songs needs none. An app linked earlier with the playlist permissions keeps working.

The link (a refresh token) is kept in the Pi's database and replaced whenever Spotify hands out a new one. Open the director with the same address you registered (IP or name): the redirect URI must match exactly. If Spotify stops accepting the link (reported changes in 2026 limit refresh tokens to six months; unverified), link it again.

## Who chooses the music

- **The gamekeeper's art director** names one to five real songs (title and artist) for a round, a chapter or a mood the parent asks for in the chat. It is told the world, the family's kept songs for that world (preferred when they fit) and the banned ones. Instrumental music (scores, classical, ambient, folk) is suggested as often best under a game.
- **The Pi** looks each song up: a kept song is used as is, anything else is searched on Spotify. Explicit tracks never play, nor anything banned in the active world. What it plays is noted in the activity log.
- **When**: with **Start music with each round** on (Worlds page), starting a round chooses music for that game and world unless a story chapter already brings its own; Stop pauses it. Without an AI key, the world's kept songs play, shuffled.

## The family's songs per world

On the **Worlds** page, **Songs in (world)**: the songs kept for the active world, with a word for when they fit ("calm", "flying"), a Spotify search (explicit songs left out) to keep more, and the banned songs, which can be allowed again. While a song plays, Device status on the director offers **Keep for this world** and **Not this one** (bans it there and skips to the next). Songs are kept per world in the Pi's database (`world.songs`).

Device status also shows what is playing, with Stop or Resume and the volume. What is playing is asked of Spotify every ten seconds, only while a director page is open.

## Code

`app/server/src/spotify.ts` (login, token refresh, devices, play, pause, skip, volume, search), `app/server/src/music.ts` (finding songs, kept and banned songs per world, status), `app/server/src/gamekeeper/art.ts` (choosing them), `app/pages/director/src/SongsPanel.vue`, `app/pages/director/src/DeviceStatus.vue`, `app/pages/director/src/SetupPanel.vue`; routes `GET /setup/spotify/login` and `/setup/spotify/callback`. Tests use a pretend Spotify; nothing has been tried against the real one yet.

## Decisions

- **Spotify** (*user*). Music plays over Spotify Connect through the Spotify Web API, controlled from the director. Any Spotify Connect speaker works. Spotify requires the developer app's owner to have Premium (February 2026). The login starts from the director and returns to the Pi's HTTPS port.
- **Who chooses** (*user*). The gamekeeper picks specific songs through Spotify search and skips explicit tracks. The family can pin or ban songs per world (not built).
- **Music asked for early.** Music is requested at the start of the preflight because Spotify is slow, and plays on into the round.
- **Jamback is separate.** Its song is synthesised in code on the TV, because a Spotify speaker is a second or more late (see [Jamback](game-modes/jamback.md)).
