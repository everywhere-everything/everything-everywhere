# Machine Room

**Where imagination becomes playable.**

Machine Room is a proposed open-source, physical-first platform for imaginative family adventures. Children and parents invent stories, objects, rules and worlds together. An invisible AI gamekeeper helps turn their ideas into interactive play using a TV, household objects, drawings and specific connected hardware.

> **Status:** a working prototype on a Raspberry Pi 5: five TV games (a platformer, Firefly Jar, the cockpit, Jamback and Madscan), a parent's director, a phone app for the children, an optional AI gamekeeper, voice and music. Name availability and trademark clearance have not been established.

## Play the prototype

With Node 25+, yarn 1.22, Python 3 and Docker installed:

```sh
yarn install
yarn test
yarn dev
```

Open <http://localhost:8080/tv/> for the TV and <http://localhost:8080/director/> to choose a game, name the players and start. Each game's controls are in its spec. Press `?` on the TV for diagnostics. The children's drawings and voices, kept out of git, give it its look and sound.

See the [platformer spec](docs/game-modes/platformer.md), [Firefly Jar](docs/game-modes/firefly-jar.md), [cockpit](docs/game-modes/cockpit.md), [director](docs/director.md), [phone app](docs/phone.md), [voice](docs/voice.md), [music](docs/music.md), [gamekeeper](docs/gamekeeper.md), [Pico panel](devices/pico/README.md), and the [Pi setup and deployment runbook](docs/pi-setup.md). SSH keys stay ignored and uncommitted.

## Build it with a coding agent

The intended way to change Machine Room is to ask a coding agent (Claude Code or Codex) while the game runs. `yarn dev:live` serves the pages from development servers, so an edit to a game's code reloads the open TV, phone and director, and the cockpit's flow bench plays your recorded flight again under the new rules and says where it now goes differently. This is Build mode: a parent starts it on a laptop, it never runs while children play, and a change reaches the Pi only as a commit a person approved ([decision 112](docs/decisions.md), [live build](docs/proposals/live-build.md)). Not yet seen on a Pi or with other families.

## Set up your own

You need a Raspberry Pi 5 with Raspberry Pi OS (desktop, 64-bit), a TV, and a computer with Node 25+, yarn 1.22, Python 3, OpenSSL and Docker Desktop.

1. In Raspberry Pi Imager, set the hostname `machine-room`, the account `machineroom`, your Wi-Fi and SSH.
2. Clone this repository, then `yarn install`.
3. In a Terminal window: `yarn setup` (add `--host` with the Pi's address if `machine-room.local` is not found). It makes an SSH key and the phones' certificate, then installs everything on the Pi, asking for the Pi's passwords.
4. Reboot the Pi. The TV shows a QR code: open it to reach the setup page and its Getting started steps.

Anything you plug in that Machine Room does not know shows on the setup page as an unknown device, with a report you can share. See [CONTRIBUTING](CONTRIBUTING.md). Coding agents can help with all of this through the `onboarding` skill.

## Tech

![The parent's laptop takes Machine Room from GitHub, deploys it to a Raspberry Pi and directs play in a browser; the Pi runs the server in a container, a kiosk browser for the TV and a helper outside the container, and talks to devices on USB and Wi-Fi; cloud services are optional; changes go back to GitHub as pull requests.](docs/assets/architecture.svg)

The parent's laptop fetches Machine Room from GitHub, installs it on the Pi and directs play from a browser. The Pi does the rest: the server in a container, a kiosk browser that shows the TV, and a small helper outside the container that looks after the Pi. Everything except the Pi and the TV is optional. Fixes and new devices go back to GitHub as pull requests. More in [architecture](docs/architecture.md).

## Website

`website/` is a small project website (Vite + Vue): *Play with everything everywhere all at once*. It wears the platform's built-in worlds and lists devices and games from the same code the Pi runs. `yarn dev:site` previews it; `yarn build:site` writes static files to `dist/site` that open from any web server. It is not served by the Pi and not published anywhere yet.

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

- `app/`: everything the Pi serves or runs.
  - `server/`: the Node server (HTTP, WebSocket, session, gamekeeper, Stream Deck, voice, music).
  - `shared/`: the protocol and modules shared by the server and the pages, imported as `#shared/…`.
  - `pages/`: the web pages, each folder at its address: `tv/games/` (`platformer/`, `firefly/`, `cockpit/`), `tv/welcome/`, `director/`, `phone/`.
  - `host/`: what runs on the Pi outside the container: the kiosk installer, the display script, the Pi helper.
  - `docker/`: the image.
- `devices/`: hardware the family builds: `pico/`, the button panel (MicroPython).
- `deployment/`: run on the family's computer to set up and update the Pi: `setup.py`, `deploy.py`, `tls/`.
- `tools/`: helpers for the family's own content: `art/` (cut-outs, background photo, voice takes).
- `website/`: the project website, not served by the Pi.
- `docs/`: what the product is and what is decided: [vision](docs/vision.md), [principles](docs/principles.md), [game design](docs/game-design.md), [decisions](docs/decisions.md), [architecture](docs/architecture.md), [game modes](docs/game-modes/), [proposals](docs/proposals/), [ideas](docs/ideas.md), [roadmap](docs/roadmap.md), [privacy and safety](docs/privacy-safety.md), [workshop](docs/workshop.md).
- `.agents/skills/`: how to work on it, for coding agents (also reachable as `.claude/skills/`).
- `AGENTS.md`, `CLAUDE.md`: the working contract for coding agents; `CONTRIBUTING.md` for everyone.

## Licence

MIT, see [LICENSE](LICENSE). The licence covers the code and docs in this repository; a family's own drawings, photos and voices are never part of it.
