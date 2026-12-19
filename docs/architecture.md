# Architecture

Status: **decided for the prototype**, see Decisions below. This page is the overview; each part's doc has the detail. The first candidate architecture (PixiJS, Phaser, Rive, a six-layer AI stack) was not taken up.

## Shape

```text
              TV: kiosk Chromium on the Pi
   Canvas games (platformer, Firefly Jar, cockpit), DualSense over WebHID
                          ↕ WebSocket
   Node server in Docker on a Raspberry Pi 5 ── SQLite (keys, family state, inventory)
     session and commands, Stream Deck, MIDI, voice (Piper, whisper.cpp),
     music (Spotify Web API)
          ↕ WebSocket                  ↕ WebSocket (HTTPS 8443)        ↕ WebSocket over Wi-Fi
   Director (Vue, a laptop)      Phone app (Vue, on phones)         Pico panel (MicroPython)
```

Only the Pi and the TV are required; every other device and service is optional and skipped when absent.

## Boundaries

- **Session and commands** (`app/shared/protocol.ts`): the server owns one `Session` (game, phase, world, plan, names, language) and broadcasts it to every client; clients send `Command`s, which the server checks before applying. Some commands are accepted only from the server itself.
- **Game rules**: each TV game's `world.ts` is a pure fixed-tick simulation with a seeded random generator, tested by replays. Rendering, sound, controllers and phones only read it.
- **Devices**: devices declare capabilities and games declare roles and needs; a solver casts one onto the other, with the parent as a stand-in ([mix and match](proposals/mix-and-match.md)). Hardware stays device-specific ([hardware](hardware.md)).
- **Director** ([director](director.md)): the parent's private controls, status and setup page; keys are entered there and stored on the Pi.
- **Phone** ([phone](phone.md)): the children's controls and camera; colour and object recognition run on the phone, and the picture never leaves it.
- **Worlds** ([world proposal](proposals/world.md)): every page paints the active world's palette, type and motif.

## Safety-critical patterns

- Structured, validated AI proposals become authorised commands that change state deterministically.
- No code runs in a round that a parent has not approved; a coding agent’s edits reload live only in Build mode on the laptop.
- Player and director views are kept apart; secrets (such as the cockpit's pressure target) are not sent to the side that should not see them.
- Children's names, images and voices stay on the Pi; only fixed narrator lines without names may go to a cloud voice.
- The games keep working without the internet and without AI; the parent can always stop, pause or override.

## Deployment

`yarn deploy` builds an arm64 image from `dist/`, ships it over SSH and recreates the container ([runbook](pi-setup.md)). The image holds family art and voices and is never pushed to a registry.

## Decisions

Choices the user made are marked *user*. The rest were the model's and can be revisited.

- **Stack** (*user*). A Node.js and TypeScript server, WebSocket through `ws`, Vue 3 with Vite for the director, phone app and TV pages, and a Docker container running the latest Node on the Pi, using Debian's `docker.io`. The image is built on the Mac and shipped over SSH.
- **Access.** There is no pairing: anyone on the home Wi-Fi may direct, and the setup page has no lock for now (*user*).
- **Storage** (*user*). A local SQLite database, `machine-room.db` in the Pi's data folder, through better-sqlite3. It holds the keys, the family's session (game, people, language, level, voice and music settings), worlds, plans, the inventory and the activity log (latest 2,000 entries, with no keys, names or children's words). Keys are never sent back to a page, only their last four characters.
- **Required hardware** (*user*). Only the Pi and the TV are required. Every other device or service is optional, and an instance without it is complete. The director shows only what is connected or configured, and configuration lives on the setup page.
- **Layout.** `app/` holds what the Pi serves or runs (server, shared modules, pages, host scripts, image) and the Pico panel's firmware; `deployment/` sets up the Pi from the family's computer; then `tools/art/` and `website/`. Inside `app/`, code is being regrouped by what it is about rather than where it runs (*user*). Each game has one folder, `app/games/<game>/`, holding its TV page, phone screens, director panel, its own shared files and tests. Devices are in `app/devices/`: what every device shares at its top, then one folder per kind of device with its server code, TV lab experiment, director panel and tests. The world and story, sound and voice, setup, the director and phone shells, the core server and the Pi are to follow as groups of their own; those are proposed. Modules are imported across groups as `#shared/…`, `#games/…` and `#devices/…` through `package.json`'s `imports` field. Every page, the platformer included, is built with Vite (*user*). Addresses on the Pi (`/tv/games/<game>/`) do not change.
- **Worlds are data** (*user*). A world is a fixed kit of drawable parts, never model-written code.
- **Build and Play** (*user*). Play is the default and the only mode while children play: the Pi runs a build a parent approved. Build is started and ended by a parent, and the agent's edits reload live in the open pages on the laptop. A change reaches the Pi, or another family, only as a commit a human approved. See [live build](proposals/live-build.md) for what is still open.
- **Languages.** English and Dutch, in one family language, `Session.language` (default Dutch). The mechanism is a small module of our own, `app/shared/i18n.ts`, with no library. The director's pages stay in English.
- **Licence** (*user*). MIT, covering the code and docs here, never a family's drawings, photos or voices.
- **Family content.** Drawings, photos and voice takes live in the Pi's data folder under `family-art/`, uploaded from the setup page or sent once by `yarn deploy` from `.local/family-art/`. The build and the image hold none.
