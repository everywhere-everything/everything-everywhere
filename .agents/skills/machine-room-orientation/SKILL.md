---
name: machine-room-orientation
description: Start here in a new Machine Room session. Map of the codebase, how to build, test, preview and deploy, the user's standing rules, and traps found so far. Use before any Machine Room work.
---

# Machine Room orientation

A family game room: a Raspberry Pi 5 runs a Node server in Docker; the TV (kiosk Chromium on the Pi) shows games; parents direct from a laptop; phones, a DualSense, a Stream Deck, a Pico panel and a Spotify speaker are optional. Read `AGENTS.md` (non-negotiables), then the Decisions section at the end of the spec for your area (project-wide ones are in `docs/architecture.md`) for what is decided. Docs hold what the product is and what is decided; skills hold where code lives and how to work on it, and link to the docs.

## Map

- Layout: `app/` is what the Pi serves or runs (`server/`, `shared/`, `pages/` with each folder at its address, `host/` outside the container, `docker/`, and `games/<game>/`, which holds every part of one game: `tv/`, `phone/`, `director/`, its own shared files and `tests/`); `devices/pico/`; `deployment/` runs on the family's computer; `tools/art/`; `website/`. Outside `app/shared/`, import shared modules as `#shared/<file>.ts` (the `imports` field in `package.json`), never by a relative path. A game's files are imported from outside its folder as `#games/<game>/<file>`. Cockpit is the first game in `app/games/`; the others still sit in `app/pages/tv/games/` until the move to grouped folders finishes. Each page's Vite config sits in its folder with its root given from the repository root, where yarn runs it.
- `app/shared/protocol.ts`: the contract. `Session` (game, phase `waiting | preflight | playing`, world, plan, preflight) is broadcast to every client; `Command`s come back. Server-only commands (`plan-set`, `world-set`, `preflight-set`, `preflight-done`) are never accepted by `parseCommand` in `app/server/src/session.ts`.
- `app/server/src/server.ts`: HTTP, WebSocket, the `apply()` switch (side effects first, then pure `applyCommand`), status for directors, preflight timeline, music.
- TV games: `app/games/cockpit/tv/` and `app/pages/tv/games/{platformer,firefly,jamback,madscan}/`; served at `/tv/games/<game>/`, `/tv/` redirects to the chosen game, `/` and `/index.html` redirect to `/tv/` (old kiosk scripts poll `/index.html`). The platformer is built by type stripping (`app/pages/tv/games/platformer/build.mjs` copies `app/shared/*.ts` beside it, so shared file names must not clash with its own: hence `app/shared/worlds.ts`, not `world.ts`); the others use Vite.
- `app/pages/director/` (Vue SPA: Director, Worlds, Games, Setup), `app/pages/phone/` (Vue, HTTPS 8443), `devices/pico/` (MicroPython, tests run with CPython), `website/` (project website, repo only), `app/pages/tv/welcome/` (the TV's welcome screen while `Session.welcome` is `showing`; `/tv/` leads there). `app/pages/tv/lab/` is the lab ([proposal](../../../docs/proposals/lab.md)): while `Session.lab` is set every TV page goes to `/tv/lab/`, driven from the director's Dev lab page; experiments are listed in `app/shared/lab.ts`. Every device kind must have a part there (`LAB_DEVICES`, guarded by a test).
- Family art and voices: `app/shared/family-art.ts` (allowed names, checks), `app/server/src/family-art.ts` (the data folder's `family-art/`, served at `/family-art/`), the setup page's `FamilyArtPanel.vue`. Never in the build or image.
- USB: `app/server/src/usb.ts` reads `/sys/bus/usb/devices`, `app/shared/usb.ts` recognises devices, `app/shared/device-report.ts` builds the report a parent shares.
- Worlds: `app/shared/worlds.ts` + `app/shared/motif.ts`; every page calls `paintPage`. TV games do not yet draw scenes from the world (world proposal step 3).
- Preflight: `app/shared/preflight.ts` (plan, answers), `app/shared/preflight-show.ts` (TV), `app/pages/phone/src/PreflightFlash.vue`, `app/server/src/deck-layout.ts`, `devices/pico/panel.py`. Proposal: `docs/proposals/system-check.md`. Handovers for the next session go in `docs/handovers/` (currently none).

## Areas

Read the doc before changing an area; load the skill where there is one.

| Area | Doc | Skill and notes |
| --- | --- | --- |
| How a game plays | [game design](../../../docs/game-design.md), `docs/game-modes/` | `game-design` |
| Cockpit | [spec](../../../docs/game-modes/cockpit.md) | `cockpit` |
| Platformer, family art and voice takes | [spec](../../../docs/game-modes/platformer.md) | `platformer` |
| Firefly Jar | [spec](../../../docs/game-modes/firefly-jar.md) | Vite (`app/pages/tv/games/firefly/vite.config.ts`); rules in `app/pages/tv/games/firefly/src/world.ts` |
| Madscan | [spec](../../../docs/game-modes/madscan.md), [proposal](../../../docs/proposals/madscan.md) | Vite; rules in `app/shared/madscan.ts`, cards read with js-aruco2 in `app/shared/anchor-cards.ts` (geometry without the library in `card-geometry.ts`, for the server and phones); pages that bundle the reader need the `arucoExports()` Vite plugin (`app/pages/aruco-exports.ts`). The live picture is `app/shared/picture-receiver.ts` (TV) and `app/pages/phone/src/picture-sender.ts`, shared with the lab. To try the TV without phones, a page script can replace `RTCPeerConnection` with one that hands over Chrome's fake camera (`--use-file-for-fake-video-capture` with a Y4M of a card) |
| Jamback | [spec](../../../docs/game-modes/jamback.md), [proposal](../../../docs/proposals/jamback.md) | Vite; notes in `app/pages/tv/games/jamback/src/composer.ts` (pure, tested), sound in `engine.ts` (Tone.js), shared state in `app/shared/jamback.ts`. To hear a change without a speaker, render it offline: Tone.Offline with `SongEngine.begin` and `writeUntil` in headless Chrome, then check peaks and listen to the WAV |
| Stories, plans for tonight, new worlds, looks and music | [vision](../../../docs/vision.md), [director](../../../docs/director.md) | `storytelling` (how the removed gamekeeper roles reasoned: storyteller, game designer, world builder, art director) |
| Pi, deployment, kiosk, devices | [runbook](../../../docs/pi-setup.md), [hardware](../../../docs/hardware.md) | `machine-room-pi` |
| Director | [director](../../../docs/director.md) | Vue SPA in `app/pages/director/` |
| Phone app | [phone](../../../docs/phone.md) | Vue in `app/pages/phone/`, shares `app/shared/connection.ts` with the director |
| Voice | [voice](../../../docs/voice.md) | Narrator sentences live in `app/shared/phrases.ts`; only those may go to ElevenLabs, and only without a player's name |
| Music | [music](../../../docs/music.md) | |
| Printer, scanner (separate devices) | [hardware](../../../docs/hardware.md) | IPP in `app/server/src/ipp.ts`, eSCL in `escl.ts`, the adapter in `paper.ts`, shared rules in `app/shared/paper.ts`; pages are drawn in the browser (`app/pages/director/src/paper-page.ts`) and posted to `/paper/print`. Test with a pretend `paperFetch` as in `app/server/tests/paper.test.ts`; found by the helper's `paper-devices` action |
| Devices and roles | [mix and match](../../../docs/proposals/mix-and-match.md) | Add a device's manifest to `app/shared/capabilities.ts` or a game's roles to `app/shared/binding.ts` rather than hard-wiring |
| Game plans | [director](../../../docs/director.md#game-plans) | Parameters are defined only in `MODULES` in `app/shared/plans.ts`; plans always pass `checkPlan`. A new tunable rule is a parameter spec, the world reading it, and a test |
| Worlds | [world proposal](../../../docs/proposals/world.md) | |
| Public-domain pictures | [ethics](../../../docs/ethics.md) | `nasa-public-domain`; the library is ignored `.local/art-library/` |
| Architecture overview | [architecture](../../../docs/architecture.md) | |
| A new family's set-up, contributing | [onboarding](../../../docs/proposals/onboarding.md), `CONTRIBUTING.md` | `onboarding`; `add-device` for new hardware |

## Commands

- Tests: `yarn test` (build then node tests; no typecheck), or directly `node --test app/pages/tv/games/platformer/tests/*.test.mjs app/pages/tv/games/firefly/tests/*.test.ts app/games/cockpit/tests/*.test.ts app/pages/tv/games/jamback/tests/*.test.ts app/pages/tv/games/madscan/tests/*.test.ts app/pages/tv/lab/tests/*.test.ts app/pages/phone/tests/*.test.ts app/pages/director/tests/*.test.ts app/shared/tests/*.test.ts app/server/tests/*.test.ts` after `yarn build`. Pico: `cd pico && python3 -m unittest`. Deploy scripts: `yarn test:deploy`.
- Server tests use `startServer({ dist, port: 0, preflightPace: 0.01 })` to run the preflight fast; a `start` from waiting begins the preflight, a second `start` skips to playing.
- Game flow: the cockpit flow bench at `/director/flow` runs the cockpit's world, TV picture and phone screens in one browser page without the Pi (see `docs/proposals/lab.md`).
- Build mode ([live build](../../../docs/proposals/live-build.md)): `yarn dev:live` serves every Vite page from development servers (`tools/live/live.ts`, mounted through the server’s `live` option, never set on the Pi) on port 8100 with a throwaway store; editing a page’s code reloads the open browser (a full reload for now; the platformer is built by type stripping, so it is not live yet). The flow bench keeps its take across reloads and shows where the flight now differs. Check it in headless Chrome, not only with `curl`: an early version served every page’s HTML and was blank in a browser because the development servers shared one dependency cache (each page has its own in `node_modules/.vite-live/`). Keep AGENTS.md rules 6 and 8: Build mode is for the laptop, and nothing an agent writes reaches the Pi except as a commit a human approved.
- Preview: the `local-preview` skill runs the server locally (`node .agents/skills/local-preview/serve.ts`, port 8099, throwaway store) and covers checking pages with headless Chrome. rAF and CSS transitions barely advance headless: pass `--force-prefers-reduced-motion` and `--virtual-time-budget=8000`. Stop the server afterwards.
- Deploy (only when the user asks): `yarn deploy --host machine-room.local` (needs Docker Desktop running; if the name is not found, use the address in the ignored `.family` file). The auto-mode permission check may block deploys and SSH writes to the Pi; then give the user the `! ...` command to run. SSH reads: `ssh -i .local/ssh/machineroom_ed25519 -o IdentitiesOnly=yes -o UserKnownHostsFile=.local/ssh/known_hosts machineroom@machine-room.local`. More in the `machine-room-pi` skill.

## The user's standing rules

- Ask before choosing languages, runtimes, frameworks, libraries, transports or deployment. Propose larger features in `docs/proposals/` and record decisions in the Decisions section of the relevant spec.
- UK spelling, no em dashes, no compliments; the user dislikes emoji in the UI.
- Commit in small steps. No `Co-Authored-By` lines for Claude or any other agent in commit messages or pull requests, whatever the session's attribution settings say. Never commit children's drawings, photos or voices, keys or `.local/`. Run `git status` before committing: run tests from the repo root, because running the server from a subfolder creates a stray `.local/data` there.
- Never handle API keys, the Spotify login, sudo, Wi-Fi or account passwords; the user enters keys on the setup page.
- No model-written code runs during play; kids' names never go to cloud services.
- Only the Pi and TV are required; everything else is optional and skipped when absent.
- Deploy, reboot or shut down the Pi only when asked.

## Traps found so far

- Moving URLs broke the Pi's kiosk script, which waits for `/index.html`; keep old paths redirecting.
- Games' flight or play steps do not run while waiting; read start buttons every frame (found in the cockpit).
- Spotify is slow to start; music for a round is requested when preflight begins.
- Headless Chrome's `--virtual-time-budget` holds back WebSocket messages, so a page waiting for the session stays empty; use `--timeout=4000` for pages that need the server.
- The kiosk's Chromium must not ask the desktop's camera portal: with `WebRtcPipeWireCamera` on, listing media devices (push-to-talk does) pops an "Allow app to use camera" dialog on the TV that Chromium policy cannot answer. Keep it in the kiosk's `--disable-features`.
- A test server without a store starts as a new Machine Room, so `/tv/` leads to the welcome screen; give it a store whose `family` has `welcome: 'done'` to reach the games.
- A headless Chrome left running by a crashed script keeps its DevTools port, and the next script quietly drives the old browser with its old flags and tabs (found testing Madscan: it looked as if WebRTC never connected). Kill stray headless Chromes before trusting a result.
- The server's sockets take messages up to 32 KB; a camera's WebRTC description from desktop Chrome is over 4 KB, which the old limit refused.
