# Machine room director

Status: **decided for the prototype** (decision 44). The first piece of the parent's director role from the [experience blueprint](experience-blueprint.md): a page on a laptop that starts the game and names the players. Private plot controls, approvals and the AI creativity slider are future work.

## Shape

```text
laptop browser ── /director/ ─┐
                              ├─ Node server in Docker on the Pi (port 8080, host network)
TV kiosk Chromium ── /tv/ ────┘    holds the session: phase, round, names (memory only)
        ↕ WebSocket /socket, JSON messages from app/shared/protocol.ts
```

- `app/shared/protocol.ts`: the session (`waiting` or `playing`, a `round` that grows on every start, four names) and the commands `start`, `stop` and `rename`.
- `app/server/`: serves the TV at `/tv/` (which opens the chosen game at `/tv/games/<game>/`; `/` leads there too), the director at `/director/` and the phone app at `/phone/`, keeps the session and sends it to every socket after each change. Commands are validated; names are cleaned to one printable line of at most 16 characters. Sockets from another site's page are refused (origin must match the host), so a web page a visitor opens cannot drive the TV.
- `app/pages/director/`: Vue 3 + Vite page with four name fields and one button that starts and stops. It reconnects after the Pi restarts.
- The TV (`app/pages/tv/games/platformer/src/director.ts`) shows "Waiting for the director" with the director's address until a round starts, then restarts the level and shows the names above the characters. ✕, Options or Enter on the waiting screen asks the server to start, so play never depends on the laptop. Without a session server (a plain static preview) the game plays straight away.

## The director page

Its tab in the navigation bar is called **Live**; the address stays `/director/`. The page has three parts (decision 65):

- **Tonight**: the game (by its name in the active world), the plan, the players, Start and Stop. Start runs the [preflight](proposals/system-check.md) first (decision 68); while it runs, Start becomes **Skip preflight** and Stop goes back to waiting.
- **Live**: the game being played and its levers (the cockpit's kit and stand-in, Firefly Jar's levers, Jamback's colour, part, band and things, Madscan's eggs on their cards, "Found it" and swapping the searcher), what the TV looks like now, and, while the gamekeeper runs a story, the chapter, what it said and did, and a line to steer it.
- **Gamekeeper**, beside them once a model is set up: the chat, the story's Run, Pause and Off, and the latest game proposal with **Use this plan**. Ask it for tonight's game in plain words; the game designer and storyteller work behind it rather than as panels of their own.

Under them, full width, **Device status**: the TV, the Raspberry Pi, other connected devices (controllers, Stream Deck, music keyboard, Pico panel), the music the gamekeeper chose (stop, resume, volume) and the phones' QR code.

## Status dashboard

The Device status panel shows the TV and the Pi, refreshed every two seconds while a director is open:

- **TV**, reported by the game page itself: waiting/playing/paused/won, players and diamonds, connected controllers, frames a second (below 55 is flagged), screen pixels and whether sound is muted. No report for 10 seconds shows the TV as not responding.
- **Raspberry Pi**, read by the server from the kernel: temperature (`/sys/class/thermal/thermal_zone0/temp`; warning at 70 °C, bad at 80 °C where the Pi 5 throttles), power and throttling flags (`/sys/devices/platform/soc/soc:firmware/get_throttled`, the same bits as `vcgencmd get_throttled`, split into "now" and "since boot"), power draw (the Pi helper's `vcgencmd pmic_read_adc`, every 10 seconds while a director is open: each rail's current times its voltage, summed, so USB devices are not counted, with the supply voltage beside it and a warning below 4.8 V), fan speed and duty (the `pwmfan` device under `/sys/class/hwmon`; a warning when it is still at 70 °C), load, memory, disk, Wi-Fi signal (`/proc/net/wireless`) and band (2.4, 5 or 6 GHz, asked of the Pi helper every minute, since the container cannot see it; unknown without the helper), uptime and the deployed release.

Sensors that cannot be read show as unknown. On a Mac they all are; on the Pi, whether Docker's read-only `/sys` exposes the thermal and firmware files to the container has not been checked yet.

## Games and the Stream Deck

The director picks the game (Platformer, [Firefly Jar](game-modes/firefly-jar.md), [Cockpit](game-modes/cockpit.md), [Jamback](game-modes/jamback.md) or [Madscan](game-modes/madscan.md)); the TV opens that game's page and waits at its start screen. In Firefly Jar, a panel offers the same levers as the Stream Deck. A Stream Deck plugged into the Pi shows six keys: Start (Start again while playing), then Stop and Switch game in the platformer, Release, Rain, Owl, Colour and Switch game in Firefly Jar, or Swap seats, Toot and Switch game in the cockpit. In Madscan it shows Start, Swap places and Switch game. In Jamback, waiting, it shows Start and Switch game; while the song plays, each key is one member of the band, in the song's colour, and switches it on or off. In the cockpit a panel offers "Ask them to swap seats", Break something and Fix everything. Key icons are drawn by the server as pixels, bold and wordless so children can read them too.

## Game plans

The director's Game panel has a **Plan** picker: a plan switches the TV to its game with its settings and shows its setup checklist. Plans are listed, copied and changed on the setup page ([mix and match](proposals/mix-and-match.md), `app/shared/plans.ts`).

## Gamekeeper

Once a model is set up, the [gamekeeper](gamekeeper.md)'s chat sits beside the director (below it on narrow screens). It shows today's spending against the daily cap, and under each answer the layer, model, tokens and cost. Disruptive Pi actions appear as Yes / No questions in the chat.

## What the director shows

Only the Pi and the TV are required (decision 55). The director page shows only what is there: the Phones panel once the Pi has its HTTPS certificate, Music once Spotify is linked, and in the Raspberry Pi panel only the sensors and devices that answer (Stream Deck, music keyboard, phones, Pico panel). The TV is always shown, because it is required.

## Setup page

The **Setup** page (`/director/setup`, linked top right; the director stays one single-page app) holds everything that needs configuring. On a new Machine Room it opens with **Getting started** (decision 80): the first steps, and a button that sends the TV from its welcome screen to the games (and one to bring the welcome screen back). **Inventory** lists the family's devices with a dot for whether each is here, then, under **Plugged into the Pi**, the USB devices the Pi sees, known ones by name; an unknown one can be described and shared as a device report the parent copies. **Printer** and **Scanner** (decision 85), one panel each, look on the home network or take a typed address; the printer prints a test page and the scanner scans a page to keep or discard. **Family art and voices** uploads and removes the children's drawings, the background photo and voice takes and kept scans, kept in the Pi's data folder. Then the narrator and [ElevenLabs](voice.md), [Spotify](music.md) and the playlist for each game, the phones' home certificate, and, when one is plugged in, the **Music keyboard**: what the Pi has learnt about it, how to teach it, a test chime with a yes or no for whether it makes sound, and learning again from nothing.

The **Activity** page (`/director/activity`) holds the **activity log**. It lists, newest first and live, what the Pi noticed: rounds and game changes, setup changes, devices joining and leaving, the TV going quiet, voice engines and Spotify starting to fail. It never holds keys, player names or anything said into a microphone. Everything is saved in the Pi's SQLite database; keys are never sent back to a page, only their last four characters. It has no lock (decision 54).

The director has five pages in one single-page app, with a navigation bar in the world's header: **Live** (`/director/`), **Worlds** (`/director/worlds`), **Games** (`/director/games`, the game plans), **Activity** (`/director/activity`) and **Setup** (`/director/setup`).

The Setup page groups its panels: **Family, language and voices** (the people who may play, the family's **Language**, a setting of its own for the TV, the phones, the room's name, the narrator and listening; the director stays in English), **Devices**, and **Services and keys**.

On the Live page, **Directing** at the top of Tonight picks who is directing from this browser, out of the people on the Setup page. Each browser remembers its own choice; the Pi hears it on every reconnect and the Live page's Device status shows who is directing. The name stays out of the activity log, which the gamekeeper reads.

**Worlds** has its own page: the shelf of the family's worlds, the active one marked, and an editor for its name, kind, motif, what is true there, four colours (checked for readability), letters, corners, the words each game uses and what the home's places are called there. Changes preview on the page while editing; built-in worlds are copied rather than changed. Every page wears the active world (decision 64), with its motif drifting behind the header. With an AI key, the **World builder** turns a few sentences of what the children imagine into a new world, or changes the active one (decision 66).

The database also keeps the chosen game, the active world, the player names and the voice and music settings, so they come back after a restart (the round itself starts again at the waiting screen).

## Voice and music

The **Voice** panel (on the setup page) switches the [TV narrator](voice.md) on or off, chooses ElevenLabs or Piper, plays a test sentence on the laptop, shows which voice engines are ready and shows the last push-to-talk text for a minute. The **Music** panel controls [Spotify Pro](music.md): play, pause, volume and a playlist for each game that starts with the round.

## Phones

The **Phones** panel shows QR codes for the [phone app](phone.md): first the home certificate (once per phone), then the app itself, using the Pi's IPv4 address because phones resolve it more reliably than a `.local` name. The dashboard lists connected phones by seat and whether the Pico panel is connected. Phones and the panel do not receive the health reports.

## Access

No pairing, by the user's choice: any device on the home network can open the director, start or stop the game and read the names. Guests on the Wi-Fi can therefore do the same. Pairing remains open decision 7 when phones or private director data arrive.

## Running

```sh
yarn dev          # build, then serve on http://127.0.0.1:8080 (director at /director/)
HOST=0.0.0.0 node dist/server/main.js   # to try the director from another device on the network
```

On the Pi, `yarn deploy` builds the image and starts it as described in [the runbook](pi-setup.md).

## Decisions

- **Starting a round.** The TV waits for the director but can start the round itself with ✕ or Options, so a missing laptop never blocks play (*user*).
- **Navigation** (*user*). A top navigation: Live (renamed from Director, the address stays `/director/`), Worlds, Games, Setup and Dev lab. Live holds Tonight, the controls, the gamekeeper chat with the story controls and plan proposal inside it, and Device status as a full-width panel.
- **One button.** Live has one large button: Start while waiting, Skip preflight during the preflight, Stop while playing. Start and Stop sit above the panels, with a plain statement of whether the gamekeeper is on.
- **Preflight.** It leaves Device status. It runs at the first start, when a device joins that was not in the last one, and four hours after the last (the model's choice of "a new evening"). A skipped preflight counts as run.
- **People and slots.** The setup page keeps a list of up to 12 people, and every player slot there and on Live picks a person or nobody. A person sits in one slot at a time. The room is named after the people the family marks as in its name, so a parent can be left out: "Max & Finn's Machine Room", "Max & Finns machinekamer". The activity log counts people and never names them.
- **Only what exists.** Device status lists what the Pi and TV report about each device, without notes. The page hides what is absent or unconfigured.
