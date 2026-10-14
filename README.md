# Machine Room

**Where imagination becomes playable.**

Machine Room is a proposed open-source, physical-first platform for imaginative family adventures. Children and parents invent stories, objects, rules and worlds together. An invisible AI gamekeeper helps turn their ideas into interactive play using a TV, household objects, drawings and specific connected hardware.

> **Status:** a working prototype on a Raspberry Pi 5: three TV games (a platformer, Firefly Jar and the cockpit), a parent's director, a phone app for the children, an optional AI gamekeeper, voice and music. Name availability and trademark clearance have not been established.

## Play the prototype

With Node 25+, yarn 1.22, Python 3 and Docker installed:

```sh
yarn install
yarn test
yarn dev
```

Open <http://localhost:8080/tv/> for the TV and <http://localhost:8080/director/> to choose a game, name the players and start. Each game's controls are in its spec. Press `?` on the TV for diagnostics. The children's drawings and voices, kept out of git, give it its look and sound.

See the [platformer spec](docs/game-modes/platformer.md), [Firefly Jar](docs/game-modes/firefly-jar.md), [cockpit](docs/game-modes/cockpit.md), [director](docs/director.md), [phone app](docs/phone.md), [voice](docs/voice.md), [music](docs/music.md), [gamekeeper](docs/gamekeeper.md), [Pico panel](pico/README.md), and the [Pi setup and deployment runbook](docs/pi-setup.md). SSH keys stay ignored and uncommitted.

## Website

`site/` is a small project website (Vite + Vue): *Play with everything everywhere all at once*. It wears the platform's built-in worlds and lists devices and games from the same code the Pi runs. `yarn dev:site` previews it; `yarn build:site` writes static files to `dist/site` that open from any web server. It is not served by the Pi and not published anywhere yet.

## Start here

1. Read [Vision](docs/vision.md), [Product principles](docs/principles.md), [Ethics](docs/ethics.md), [Credits](docs/credits.md), and [Decisions and open questions](docs/decisions.md).
2. Coding agents follow [AGENTS.md](AGENTS.md) and start with the [orientation skill](.agents/skills/machine-room-orientation/SKILL.md).
3. Work in small, reviewable commits, and propose larger features in `docs/proposals/` first.

## Hardware

Only a Raspberry Pi 5 and a TV are required. Everything else is optional and the games adapt to what is there: DualSense controllers (USB), a Stream Deck Mini, phones, a Pico WH panel, a MIDI keyboard, a Spotify Connect speaker. See [hardware](docs/hardware.md).

## Design stance

- Creative freedom wins when values conflict.
- Family play and physical interaction are the purpose; the TV is supporting theater.
- Parents may be directors, dungeon masters, inventors, co-players or observers, changing roles mid-session.
- AI stays behind the fiction, not a chatbot visible to children.
- The exact affordances of hardware matter; **do not flatten every device into generic buttons**.
- Family adventures are the product boundary; this is not intended as a general-purpose installation engine.

## Repository map

- `server/`: the Node server on the Pi (HTTP, WebSocket, session, gamekeeper, Stream Deck, voice, music).
- `examples/`: the TV games (`platformer/`, `firefly/`, `cockpit/`).
- `director/`, `phone/`, `site/`: the parent's director, the children's phone app, the project website.
- `shared/`: the protocol and modules shared by server, TV and apps.
- `pico/`: the Pico panel (MicroPython).
- `scripts/`, `docker/`: build, deployment and Pi setup.
- `docs/`: what the product is and what is decided: [vision](docs/vision.md), [principles](docs/principles.md), [game design](docs/game-design.md), [decisions](docs/decisions.md), [architecture](docs/architecture.md), [game modes](docs/game-modes/), [proposals](docs/proposals/), [ideas](docs/ideas.md), [roadmap](docs/roadmap.md), [privacy and safety](docs/privacy-safety.md), [workshop](docs/workshop.md).
- `.agents/skills/`: how to work on it, for coding agents (also reachable as `.claude/skills/`).
- `AGENTS.md`, `CLAUDE.md`: the working contract for coding agents.

## Licence

MIT, see [LICENSE](LICENSE). The licence covers the code and docs in this repository; a family's own drawings, photos and voices are never part of it.
