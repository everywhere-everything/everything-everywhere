---
name: machine-room-orientation
description: Start here in a new Machine Room session. Map of the codebase, how to build, test, preview and deploy, the user's standing rules, and traps found so far. Use before any Machine Room work.
---

# Machine Room orientation

A family game room: a Raspberry Pi 5 runs a Node server in Docker; the TV (kiosk Chromium on the Pi) shows games; parents direct from a laptop; phones, a DualSense, a Stream Deck, a Pico panel and a Spotify speaker are optional. Read `AGENTS.md` (non-negotiables), then `docs/decisions.md` (numbered, newest at the end of the list) for what is decided. Docs hold what the product is and what is decided; skills hold where code lives and how to work on it, and link to the docs.

## Map

- `shared/protocol.ts`: the contract. `Session` (game, phase `waiting | preflight | playing`, world, plan, preflight) is broadcast to every client; `Command`s come back. Server-only commands (`plan-set`, `world-set`, `preflight-set`, `preflight-done`) are never accepted by `parseCommand` in `server/src/session.ts`.
- `server/src/server.ts`: HTTP, WebSocket, the `apply()` switch (side effects first, then pure `applyCommand`), status for directors, preflight timeline, music. `server/src/gamekeeper/`: storyteller, designer, art director, world builder, chat tools (strict tool schemas: no `minimum`/`maximum`; a test guards this).
- TV games: `examples/{platformer,firefly,cockpit}/`; served at `/tv/games/<game>/`, `/tv/` redirects to the chosen game, `/` and `/index.html` redirect to `/tv/` (old kiosk scripts poll `/index.html`). The platformer is built by type stripping (`scripts/build-platformer.mjs` copies `shared/*.ts` beside it, so shared file names must not clash with its own: hence `shared/worlds.ts`, not `world.ts`); the others use Vite.
- `director/` (Vue SPA: Director, Worlds, Games, Setup), `phone/` (Vue, HTTPS 8443), `pico/` (MicroPython, tests run with CPython), `site/` (project website, repo only), `welcome/` (the TV's welcome screen while `Session.welcome` is `showing`; `/tv/` leads there).
- Family art and voices: `shared/family-art.ts` (allowed names, checks), `server/src/family-art.ts` (the data folder's `family-art/`, served at `/family-art/`), the setup page's `FamilyArtPanel.vue`. Never in the build or image (decision 80).
- USB: `server/src/usb.ts` reads `/sys/bus/usb/devices`, `shared/usb.ts` recognises devices, `shared/device-report.ts` builds the report a parent shares.
- Worlds: `shared/worlds.ts` + `shared/motif.ts`; every page calls `paintPage`. TV games do not yet draw scenes from the world (world proposal step 3).
- Preflight: `shared/preflight.ts` (plan, answers), `shared/preflight-show.ts` (TV), `phone/src/PreflightFlash.vue`, `server/src/deck-layout.ts`, `pico/panel.py`. Proposal: `docs/proposals/system-check.md`. Open handovers for the next session are in `docs/handovers/` (currently preflight testing on the Pi).

## Areas

Read the doc before changing an area; load the skill where there is one.

| Area | Doc | Skill and notes |
| --- | --- | --- |
| How a game plays | [game design](../../../docs/game-design.md), `docs/game-modes/` | `game-design` |
| Cockpit | [spec](../../../docs/game-modes/cockpit.md) | `cockpit` |
| Platformer, family art and voice takes | [spec](../../../docs/game-modes/platformer.md) | `platformer` |
| Firefly Jar | [spec](../../../docs/game-modes/firefly-jar.md) | Vite (`vite.firefly.config.ts`); rules in `examples/firefly/src/world.ts` |
| Pi, deployment, kiosk, devices | [runbook](../../../docs/pi-setup.md), [hardware](../../../docs/hardware.md) | `machine-room-pi` |
| Director | [director](../../../docs/director.md) | Vue SPA in `director/` |
| Phone app | [phone](../../../docs/phone.md) | Vue in `phone/`, shares `shared/connection.ts` with the director |
| Voice | [voice](../../../docs/voice.md) | Narrator sentences live in `shared/phrases.ts`; only those may go to ElevenLabs, and only without a player's name |
| Music | [music](../../../docs/music.md) | |
| Gamekeeper, storyteller, designer, world builder, art director | [gamekeeper](../../../docs/gamekeeper.md) | Load `claude-api` before changing Claude calls. Keep system prompts and tool definitions unchanged between calls so caching works. Test with the pretend providers in `server/tests/gamekeeper.test.ts`; never call a real model in tests |
| Devices and roles | [mix and match](../../../docs/proposals/mix-and-match.md) | Add a device's manifest to `shared/capabilities.ts` or a game's roles to `shared/binding.ts` rather than hard-wiring |
| Game plans | [director](../../../docs/director.md#game-plans) | Parameters are defined only in `MODULES` in `shared/plans.ts`; plans always pass `checkPlan`. A new tunable rule is a parameter spec, the world reading it, and a test |
| Worlds | [world proposal](../../../docs/proposals/world.md) | |
| Public-domain pictures | [ethics](../../../docs/ethics.md) | `nasa-public-domain`; the library is ignored `.local/art-library/` |
| Architecture overview | [architecture](../../../docs/architecture.md) | |
| A new family's set-up, contributing | [onboarding](../../../docs/proposals/onboarding.md), `CONTRIBUTING.md` | `onboarding`; `add-device` for new hardware |

## Commands

- Tests: `yarn test` (build then node tests; no typecheck), or directly `node --test examples/platformer/tests/*.test.mjs examples/firefly/tests/*.test.ts examples/cockpit/tests/*.test.ts phone/tests/*.test.ts director/tests/*.test.ts shared/tests/*.test.ts server/tests/*.test.ts` after `yarn build`. Pico: `cd pico && python3 -m unittest`. Deploy scripts: `yarn test:deploy`.
- Server tests use `startServer({ dist, port: 0, preflightPace: 0.01 })` to run the preflight fast; a `start` from waiting begins the preflight, a second `start` skips to playing.
- Preview: a script in `.local/tmp/` importing `server/src/server.ts` and calling `startServer({ dist: 'dist', port: 8099, ... })`, then headless Chrome `--screenshot`. rAF and CSS transitions barely advance headless: pass `--force-prefers-reduced-motion` and `--virtual-time-budget=8000`. Stop the server afterwards.
- Deploy (only when the user asks): `yarn deploy --host machine-room.local` (needs Docker Desktop running; if the name is not found, use the address in the ignored `.family` file). The auto-mode permission check may block deploys and SSH writes to the Pi; then give the user the `! ...` command to run. SSH reads: `ssh -i .local/ssh/machineroom_ed25519 -o IdentitiesOnly=yes -o UserKnownHostsFile=.local/ssh/known_hosts machineroom@machine-room.local`. More in the `machine-room-pi` skill.

## The user's standing rules

- Ask before choosing languages, runtimes, frameworks, libraries, transports or deployment. Propose larger features in `docs/proposals/` and record decisions in `docs/decisions.md`.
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
- A test server without a store starts as a new Machine Room, so `/tv/` leads to the welcome screen; give it a store whose `family` has `welcome: 'done'` to reach the games.
