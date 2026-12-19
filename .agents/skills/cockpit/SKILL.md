---
name: cockpit
description: Change, tune, test and preview the Cockpit game (pilot flies through rings while a repairer in the back fixes the engine via phone, Pico panel, DualSense or Stream Deck). Use for any cockpit rule, fault, device, phone screen, narration, plan parameter or play-test change. Load game-design too when the change alters how the game plays.
---

# Cockpit

The rules as decided are in [the cockpit spec](../../../docs/game-modes/cockpit.md); the choices are in the spec's Decisions section. Read the spec before changing play. The user decides the rules; agent-designed rules are labelled as such in the spec and in [credits](../../../docs/credits.md).

## One device per repair

`cockpitKit` in `app/games/cockpit/casting.ts` turns the cast into one device for each repair kind; the server sends it with every `session` message as `kit`. The server drops a `cockpit-repair` from any other device (`accepts`), the TV does the same for its keyboard and controllers, the phone shows a control only for the open job when it is the cast device, and the TV's mission label names that device. A new repair input must be given a manifest offer, or it will be ignored.

## The one thing not to break

The information split. The repairer's screens may say the kind of job and how many code digits are in, never the part's colour, the object or the reset code, and the pressure target is never sent to any device. The narrator never says the code. The pilot has to say it; that is what makes the children talk.

## Where things live

| To change | Edit |
| --- | --- |
| Rules, timings, faults, unrest, asteroids, scoring | `app/games/cockpit/tv/src/world.ts` (pure, fixed tick at 120 Hz, seeded `random`; constants at the top are in ticks via `SECOND`) |
| The mission label text | `app/games/cockpit/tv/src/mission.ts` and `mission.*` keys in `app/shared/i18n.ts` (English and Dutch) |
| Drawing (space, rings, asteroids, dashboard, gauge, mission) | The 3D view (space, rings, asteroids, window frame, nose, the dashboard as a console): `app/games/cockpit/tv/src/view3d.ts` (Three.js). The dashboard and what is painted over the window: `app/games/cockpit/tv/src/render.ts`, which also draws the whole 2D picture for the flow bench and for `?view=2d`; helpers in `app/shared/ink.ts` |
| Sound | `app/games/cockpit/tv/src/sound.ts` (Web Audio, synthesised only) |
| DualSense: pilot stick, repair kit, rumble, light bar, triggers | `app/games/cockpit/tv/src/controls.ts` |
| Frame loop, inputs from keyboard, gamepads, phones, overlay, best score, narration, the view sent to phones | `app/games/cockpit/tv/src/main.ts` |
| Phone screens | `app/games/cockpit/phone/PilotScreen.vue`, `RepairScreen.vue`; in `app/pages/phone/src/`: `CameraScan.vue` (colour), `ObjectScan.vue` + `objects.ts` (MediaPipe, ten COCO objects), `tilt.ts`, `colour.ts`; texts in `app/shared/i18n.ts` (`repair.*`, `pilot.*`) |
| Messages | `app/shared/protocol.ts`: `cockpit-*` commands, `CockpitInput`, `CockpitView`, `PART_COLOURS`, `FETCH_OBJECTS`, `MAX_MALFUNCTION`, `GAME_EVENTS.cockpit`; server validation in `app/server/src/session.ts` (`parseCommand`) |
| Narrator lines (may go to ElevenLabs) | `app/shared/phrases.ts` (`cockpit-*`, Dutch); only those lines may be spoken by a cloud voice |
| Plan parameters | `MODULES.cockpit` and the built-in plans in `app/shared/plans.ts`; `settingsFrom` in `main.ts` turns a plan into `CockpitSettings` |
| Roles, needs and device casting | `COCKPIT_ROLES`, `FAULT_NEEDS` in `app/games/cockpit/casting.ts` (the general solver, `bind`, is in `app/devices/binding.ts`); device capabilities in `app/devices/capabilities.ts` |
| Stream Deck keys and icons | `app/devices/stream-deck/server/deck-layout.ts`, `app/devices/stream-deck/server/deck-icons.ts` |
| Pico panel | `app/devices/pico-panel/firmware/panel.py` (MicroPython; `yarn test:pico`) |
| MIDI dial | `app/devices/music-keyboard/server/midi.ts` |
| Director's Cockpit panel | `app/pages/director/` (see `docs/director.md`) |

## Recipes

- **Tune a feel number** (ring speed, unrest growth, grip loss, asteroid rate): change the constant in `world.ts`, run the world tests, and note the new value and why in the spec if it is described there. If families should be able to change it, make it a plan parameter instead (next item).
- **New plan parameter**: add the spec to `MODULES.cockpit.parameters` (min, max, default), read it in `settingsFrom`, carry it in `CockpitSettings`, make `world.ts` use it, add a test. Plans always go through `checkPlan`.
- **New fault kind**: add it to `FaultKind` in `protocol.ts`, the `Fault` union and `breakSomething`/`repair` in `world.ts`, the mission text (both languages), the repairer's job line (kind only), the TV part icon in `render.ts`, a narrator phrase, the fault option in `MODULES.cockpit`, and the capability it needs in `FAULT_NEEDS`, with a fallback the parent can stand in for. A plan without the needed device must leave it out.
- **New repair input device**: give the device a manifest in `app/devices/capabilities.ts` so the binding casts it; send `cockpit-repair` actions through the server, never straight to the TV.
- **New thing shown on phones**: extend `CockpitView` and its check in `session.ts`; keep secrets (part colour for the repairer, pressure target for everyone) off it.
- **Read start buttons every frame**: flight steps do not run while waiting (a trap found before).

## Test and preview

- `yarn build`, then `node --test app/games/cockpit/tests/*.test.ts` (world, controls, mission, casting, levels). Server and phone tests cover the messages: run the full list from the orientation skill before committing, from the repo root.
- World tests are replays: create a world with a seed, step it with scripted `Inputs`, assert on events and state. Write them in the four-phase layout.
- Still preview of the TV: `.local/tmp/cockpit-preview/` has an `entry.ts` that builds a world with a chosen fault (`?fault=loose|worn|pressure|fetch&age=<seconds>&lang=nl&crashed=1`) and calls `render` once. Build it with `npx vite build --config .local/tmp/cockpit-preview/vite.config.mjs`, then screenshot `index.html` with headless Chrome at 1280x720 (`--force-prefers-reduced-motion --virtual-time-budget=8000`). The folder is ignored; recreate it from this description if it is gone.
- Flow bench: `/director/flow` on the server preview, linked from the Dev lab page. The real world, TV picture and phone screens on one page: start from a moment, pause, step, scrub back through a recorded take, autopilot, any kit with pretend devices. Use it to try a rule or a screen change before the TV. Its logic is `app/games/cockpit/tv/src/flow.ts`; when `Inputs`, `World` or a fault changes, keep `startWorld` and the tests in `tests/flow.test.ts` in step.
- Whole game in a browser: run the `local-preview` skill's server and open `/tv/games/cockpit/`, `/phone/` and `/director/`. Keys: arrows fly, 1-4 tighten, `[` `]` move the dial; `?` shows diagnostics.
- Hardware (DualSense feel, camera colour and objects in real light, the Pico panel, phone certificates) is not checked until tried on the Pi with the family. Say so rather than claiming it works.

## After a change

Update the spec's tables when play changes, record a user decision in the spec's Decisions section, and add any new resemblance to `docs/credits.md`. Deploy only when the user asks.
