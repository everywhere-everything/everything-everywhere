---
name: cockpit
description: Change, tune, test and preview the Cockpit game (pilot flies through rings while a repairer in the back fixes the engine via phone, Pico panel, DualSense or Stream Deck). Use for any cockpit rule, fault, device, phone screen, narration, plan parameter or play-test change. Load game-design too when the change alters how the game plays.
---

# Cockpit

The rules as decided are in [the cockpit spec](../../../docs/game-modes/cockpit.md); the history is decisions 50, 61, 62, 70, 71, 75 and 76 in [decisions](../../../docs/decisions.md). Read the spec before changing play. The user decides the rules; agent-designed rules are labelled as such in the spec and in [credits](../../../docs/credits.md).

## The game in one breath

Two seats, two roles. The **pilot** sees the problem (the TV's mission label, the pilot phone) and flies; the **repairer** in the back of the room can act but cannot see which part or object: the pilot has to say. An open fault costs time, never points: the craft is shoved harder every few seconds and the stick loses grip, so asteroids get likely. A flight lasts `seconds` (default 120); the score is rings gathered; an asteroid ends the flight but keeps the rings; the best score is per TV (local storage). Wrong repairs do nothing (decision 75).

Keep the information split. The repairer's screens may say the kind of job, never the part's colour or the object, and the pressure target is never sent to any device. That split is what makes the children talk.

## Where things live

| To change | Edit |
| --- | --- |
| Rules, timings, faults, unrest, asteroids, scoring | `examples/cockpit/src/world.ts` (pure, fixed tick at 120 Hz, seeded `random`; constants at the top are in ticks via `SECOND`) |
| The mission label text | `examples/cockpit/src/mission.ts` and `mission.*` keys in `shared/i18n.ts` (English and Dutch) |
| Drawing (space, rings, asteroids, dashboard, gauge, mission) | `examples/cockpit/src/render.ts`, helpers in `shared/ink.ts`; static scenery is painted once offscreen |
| Sound | `examples/cockpit/src/sound.ts` (Web Audio, synthesised only) |
| DualSense: pilot stick, repair kit, rumble, light bar, triggers | `examples/cockpit/src/controls.ts` |
| Frame loop, inputs from keyboard, gamepads, phones, overlay, best score, narration, storyteller events, the view sent to phones | `examples/cockpit/src/main.ts` |
| Phone screens | `phone/src/PilotScreen.vue`, `RepairScreen.vue`, `CameraScan.vue` (colour), `ObjectScan.vue` + `objects.ts` (MediaPipe, ten COCO objects), `tilt.ts`, `colour.ts`; texts in `shared/i18n.ts` (`repair.*`, `pilot.*`) |
| Messages | `shared/protocol.ts`: `cockpit-*` commands, `CockpitInput`, `CockpitView`, `PART_COLOURS`, `FETCH_OBJECTS`, `MAX_MALFUNCTION`, `GAME_EVENTS.cockpit`; server validation in `server/src/session.ts` (`parseCommand`) |
| Narrator lines (may go to ElevenLabs) | `shared/phrases.ts` (`cockpit-*`, Dutch); only those lines may be spoken by a cloud voice |
| Plan parameters and storyteller levers | `MODULES.cockpit` and the built-in plans in `shared/plans.ts`; `settingsFrom` in `main.ts` turns a plan into `CockpitSettings` |
| Roles, needs and device casting | `COCKPIT_ROLES`, `FAULT_NEEDS` in `shared/binding.ts`; device capabilities in `shared/capabilities.ts` |
| Stream Deck keys and icons | `server/src/deck-layout.ts`, `server/src/deck-icons.ts` |
| Pico panel | `pico/panel.py` (MicroPython; `yarn test:pico`) |
| MIDI dial | `server/src/midi.ts` |
| Director's Cockpit panel | `director/` (see `docs/director.md`) |

## Recipes

- **Tune a feel number** (ring speed, unrest growth, grip loss, asteroid rate): change the constant in `world.ts`, run the world tests, and note the new value and why in the spec if it is described there. If families should be able to change it, make it a plan parameter instead (next item).
- **New plan parameter**: add the spec to `MODULES.cockpit.parameters` (min, max, default), read it in `settingsFrom`, carry it in `CockpitSettings`, make `world.ts` use it, add a test. Plans always go through `checkPlan`.
- **New fault kind**: add it to `FaultKind` in `protocol.ts`, the `Fault` union and `breakSomething`/`repair` in `world.ts`, the mission text (both languages), the repairer's job line (kind only), the TV part icon in `render.ts`, a narrator phrase, the fault option in `MODULES.cockpit`, and the capability it needs in `FAULT_NEEDS`, with a fallback the parent can stand in for. A plan without the needed device must leave it out.
- **New repair input device**: give the device a manifest in `shared/capabilities.ts` so the binding casts it; send `cockpit-repair` actions through the server, never straight to the TV.
- **New thing shown on phones**: extend `CockpitView` and its check in `session.ts`; keep secrets (part colour for the repairer, pressure target for everyone) off it.
- **Read start buttons every frame**: flight steps do not run while waiting (a trap found before).

## Test and preview

- `yarn build`, then `node --test examples/cockpit/tests/*.test.ts` (world, controls, mission). Server, phone and binding tests cover the messages: run the full list from the orientation skill before committing, from the repo root.
- World tests are replays: create a world with a seed, step it with scripted `Inputs`, assert on events and state. Write them in the four-phase layout.
- Still preview of the TV: `.local/tmp/cockpit-preview/` has an `entry.ts` that builds a world with a chosen fault (`?fault=loose|worn|pressure|fetch&age=<seconds>&lang=nl&crashed=1`) and calls `render` once. Build it with `npx vite build --config .local/tmp/cockpit-preview/vite.config.mjs`, then screenshot `index.html` with headless Chrome at 1280x720 (`--force-prefers-reduced-motion --virtual-time-budget=8000`). The folder is ignored; recreate it from this description if it is gone.
- Whole game in a browser: run the server preview from the orientation skill and open `/tv/games/cockpit/`, `/phone/` and `/director/`. Keys: arrows fly, 1-4 tighten, `[` `]` move the dial; `?` shows diagnostics.
- Hardware (DualSense feel, camera colour and objects in real light, the Pico panel, phone certificates) is not checked until tried on the Pi with the family. Say so rather than claiming it works.

## After a change

Update the spec's tables when play changes, record a user decision in `docs/decisions.md`, and add any new resemblance to `docs/credits.md`. Deploy only when the user asks.
