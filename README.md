# Machine Room

**Where imagination becomes playable.**

Machine Room is a proposed open-source, physical-first platform for imaginative family adventures. Children and parents invent stories, objects, rules and worlds together. An invisible AI gamekeeper helps turn their ideas into interactive play using a TV, household objects, drawings and specific connected hardware.

> **Status:** specification pack plus a first playable Pi hardware prototype. The user selected a USB-controller platformer to prove the basics. Broader platform architecture remains proposed. Name availability/trademark clearance has not been established.

## Play the prototype

With Node 25+, yarn 1.22, Python 3 and Docker installed:

```sh
yarn install
yarn test
yarn dev
```

Open <http://localhost:8080/tv/> for the TV and <http://localhost:8080/director/> to name the players and start. Arrows move, Space jumps, Shift runs. USB DualSense: stick/D-pad moves, ✕ jumps, R2/□ runs, Options pauses, △ restarts. Press `?` for diagnostics. The children's drawings and voices, kept out of git, give it its look and sound.

See the [platformer spec](docs/game-modes/platformer.md), [Firefly Jar](docs/game-modes/firefly-jar.md), [cockpit](docs/game-modes/cockpit.md), [director](docs/director.md), [phone app](docs/phone.md), [voice](docs/voice.md), [music](docs/music.md), [gamekeeper](docs/gamekeeper.md), [Pico panel](pico/README.md), [Pi setup and deployment runbook](docs/pi-setup.md), and [project Pi skill](.agents/skills/machine-room-pi/SKILL.md). SSH keys stay ignored and uncommitted.

## Website

`site/` is a small project website (Vite + Vue): *Play with everything everywhere all at once*. It wears the platform's built-in worlds and lists devices and games from the same code the Pi runs. `yarn dev:site` previews it; `yarn build:site` writes static files to `dist/site` that open from any web server. It is not served by the Pi and not published anywhere yet.

## Start here

1. Read [Vision](docs/vision.md), [Product principles](docs/principles.md), [Ethics](docs/ethics.md), [Credits](docs/credits.md), and [Decisions and open questions](docs/decisions.md).
2. Read [Experience blueprint](docs/experience-blueprint.md) and [Draw the World](docs/game-modes/draw-the-world.md).
3. Give Codex the instructions in [AGENTS.md](AGENTS.md), then paste the first prompt from [CODEX_START_HERE.md](CODEX_START_HERE.md).
4. Work in small, reviewable commits. **Do not begin by implementing a large platform.** First refine the experience and produce a thin vertical slice.

## First hardware target

- Raspberry Pi 5 attached to TV
- Sony DualSense controller
- Elgato Stream Deck Mini (six LCD keys)
- Webcam
- Optional later: phones, Pico WH, headphones, sensors and household electronics

## Design stance

- Creative freedom wins when values conflict.
- Family play and physical interaction are the purpose; the TV is supporting theater.
- Parents may be directors, dungeon masters, inventors, co-players or observers, changing roles mid-session.
- AI stays behind the fiction, not a chatbot visible to children.
- The exact affordances of hardware matter; **do not flatten every device into generic buttons**.
- Family adventures are the product boundary; this is not intended as a general-purpose installation engine.

## Pack contents

- `AGENTS.md`: Codex working contract
- `CLAUDE.md`: equivalent guidance for Claude Code
- `CODEX_START_HERE.md`: first prompts
- `docs/vision.md`: product definition
- `docs/principles.md`: design priorities and tradeoffs
- `docs/experience-blueprint.md`: session lifecycle and parent modes
- `docs/architecture.md`: candidate architecture, boundaries and AI layers
- `docs/hardware.md`: hardware-specific capability descriptions
- `docs/privacy-safety.md`: family/child privacy and AI boundaries
- `docs/workshop.md`: opt-in AI-assisted open-source contribution workflow
- `docs/roadmap.md`: phased implementation and acceptance criteria
- `docs/game-modes/draw-the-world.md`: candidate first demonstrator
- `docs/research/prior-art.md`: prior-art leads to independently verify
- `docs/decisions.md`: confirmed decisions, assumptions, unknowns
- `.github/ISSUE_TEMPLATE/`: starter issues

## License

Not chosen. Choose an open-source license before publishing; do not assume one.
