# Architecture

Status: **decided for the prototype**, piece by piece in [decisions](decisions.md) 44 to 79. This page is the overview; each part's doc has the detail. The first candidate architecture (PixiJS, Phaser, Rive, a six-layer AI stack) was not taken up.

## Shape

```text
              TV: kiosk Chromium on the Pi
   Canvas games (platformer, Firefly Jar, cockpit), DualSense over WebHID
                          ↕ WebSocket
   Node server in Docker on a Raspberry Pi 5 ── SQLite (keys, family state, inventory)
     session and commands, Stream Deck, MIDI, voice (Piper, whisper.cpp),
     music (Spotify Web API), gamekeeper (Claude or OpenAI, optional)
          ↕ WebSocket                  ↕ WebSocket (HTTPS 8443)        ↕ WebSocket over Wi-Fi
   Director (Vue, a laptop)      Phone app (Vue, on phones)         Pico panel (MicroPython)
```

Only the Pi and the TV are required (decision 55); every other device and service is optional and skipped when absent.

## Boundaries

- **Session and commands** (`app/shared/protocol.ts`): the server owns one `Session` (game, phase, world, plan, names, language) and broadcasts it to every client; clients send `Command`s, which the server checks before applying. Some commands are accepted only from the server itself.
- **Game rules**: each TV game's `world.ts` is a pure fixed-tick simulation with a seeded random generator, tested by replays. Rendering, sound, controllers and phones only read it.
- **Devices**: devices declare capabilities and games declare roles and needs; a solver casts one onto the other, with the parent as a stand-in ([mix and match](proposals/mix-and-match.md)). Hardware stays device-specific ([hardware](hardware.md)).
- **Gamekeeper** ([gamekeeper](gamekeeper.md)): layer 0 is local commands with no model, layer 1 a fast model, layer 2 the main model. Its roles (chat, storyteller, game designer, world builder, art director) produce data that is checked against fixed lists and limits (`checkPlan`, the storyteller's moves, the art director's looks) before anything changes. Pi administration goes through an allowlisted helper.
- **Director** ([director](director.md)): the parent's private controls, status and setup page; keys are entered there and stored on the Pi.
- **Phone** ([phone](phone.md)): the children's controls and camera; colour and object recognition run on the phone, and the picture never leaves it.
- **Worlds** ([world proposal](proposals/world.md)): every page paints the active world's palette, type and motif.

## Safety-critical patterns

- Structured, validated AI proposals become authorised commands that change state deterministically.
- No code runs in a round that a parent has not approved; a coding agent’s edits reload live only in Build mode on the laptop (decision 112).
- Player and director views are kept apart; secrets (such as the cockpit's pressure target) are not sent to the side that should not see them.
- Children's names, images and voices stay on the Pi; only fixed narrator lines without names may go to a cloud voice.
- The games keep working without the internet and without AI; the parent can always stop, pause or override.

## Deployment

`yarn deploy` builds an arm64 image from `dist/`, ships it over SSH and recreates the container ([runbook](pi-setup.md)). The image holds family art and voices and is never pushed to a registry.
