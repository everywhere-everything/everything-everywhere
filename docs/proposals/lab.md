# The lab

Status: built. Every device kind has an experiment; nothing is tried on the Pi or real devices yet.

## What it is

A developer mode for trying mechanics, technology, tools, devices and visuals on the real TV without a round of a game. The director has a **Dev lab** page in its top navigation, always visible. Opening the lab there sends the TV to its own page, `/tv/lab/`, from whichever game or screen it shows; closing it sends the TV back to the chosen game. The Dev lab page picks one experiment at a time and holds its controls; the TV shows it.

- The lab lives only in the session. The Pi does not save it, so a restart always comes back to normal play.
- Opening the lab stops a round in play. A start while the lab is open runs the preflight and then returns to waiting; it never starts a round.
- Experiments are small modules: a TV part in `app/pages/tv/lab/src/`, a Dev lab page panel in `app/pages/director/src/`, and their state in `Session.lab`, checked by `parseCommand` like every other command. They use the same shared code as the games (`dualsense-hid.ts`, `preflight-show.ts`, `tune.ts`, `narrator.ts`), so what works in the lab works in a game.
- Nothing from the lab is kept: no recordings, pictures or scans unless a parent keeps them the way the setup page already does. Child privacy holds as everywhere else.

## Game flow bench

For working on how a game plays rather than on a device. It is a page under the Dev lab in the director's navigation; it runs on the laptop and never changes the TV or the session, only reading the family's language and world from it as a starting point. So far there is one, for the cockpit, at `/director/flow`.

- **Start from any moment**: take-off, each kind of fault just broken, a fault left open for 15 seconds, the last 15 seconds; a seed picks the colours and the rings.
- **Time**: play, pause, one tick, one second, speeds from a quarter to four times.
- **Takes**: every input is recorded with the tick it happened on. The world is pure and seeded, so the scrubber plays the take again to any moment and it comes out the same. Doing anything at an earlier moment drops what came after and starts a new branch. A take can be copied as text and pasted back to share a moment.
- **Players**: an autopilot flies towards the rings and away from asteroids, or the arrow keys, or nobody. The real phone screens run in two frames, fed what the TV would send them; their camera is replaced by pretend buttons.
- **Kit**: device counts and presets, cast by the same binding as the real cockpit. Every device in the kit has pretend controls for what it could do; only the cast one counts, and the others show in the timeline as ignored.
- **Plan**: the cockpit's plan parameters (seconds of flight, time between breakdowns, which kinds happen).

The simulation is in `app/games/cockpit/tv/src/flow.ts` (tested in the cockpit tests); the page in `app/pages/director/src/flow/`. Feel numbers in `world.ts` are still constants: tuning them from the bench means making them settings first.

## The rule: every device is part of the lab

Every kind of device Machine Room knows (`DEVICE_KINDS` in `app/devices/capabilities.ts`) has a part in the lab: an experiment that shows everything the device reports and lets the Dev lab page drive everything it can do. A new device is not finished until it has one. `LAB_DEVICES` in `app/shared/lab.ts` lists each kind with its experiment or what is still to build, and a test fails when a kind is missing.

The experiment should show the device's own features (rule 5 in `AGENTS.md`), not a generic list of buttons.

## Experiments

Each device kind and the experiment that tries it (`LAB_DEVICES` in `app/shared/lab.ts`):

| Experiment | Devices | On the TV | From the Dev lab page |
| --- | --- | --- | --- |
| Controllers | DualSense, other gamepads | sticks, triggers, buttons, gyro, accelerometer, touchpad, battery; any gamepad's axes and buttons | light bar, player and mic lights, rumble, trigger effects |
| Preflight and sound | Raspberry Pi (Piper) | the preflight, the tunes, every narrator sentence | run the preflight, play tunes and sentences in either language and voice |
| TV screen | TV | edges and safe area, resolution and frame rate, colour bars, every world, motion | choose the test |
| Scenes and looks | (visuals) | each game's own scene under a look | scene, time of day, weather, light, title card |
| Listening | Raspberry Pi (whisper.cpp), DualSense microphone | what was heard, forgotten when the lab closes | listen for five seconds |
| Keyboard and mouse | keyboard, mouse | every key with the games' uses, pointer trail, clicks, wheel | |
| Phones | phone | each phone's tilt, touch, camera colour or objects, delay | make the phones vibrate |
| Pico button panel | Pico panel | every press | the light strip's colour and pattern, a buzz |
| Stream Deck | Stream Deck | the keys as set, lighting when pressed | each key's colour or picture, brightness |
| Music keyboard | music keyboard | held keys and velocity, knobs, pedals, bend, against the learnt profile | play notes and the chime back |
| Spotify speaker | Spotify speaker | what plays, how loud, how long Spotify takes | play, pause, volume, time it |
| Webcam | webcam | the live picture and the colour in its middle | on or off |
| Printer | printer | the chosen page as it will print | choose a layout, print it |
| Scanner | scanner | the latest scan | scan, keep or throw away |
| Parent stand-in | a parent at the director | what the room is asked to show, the answer and how long it took | ask for a colour or object, confirm |

Before trying them on the Pi: run `--setup` again so the kiosk may use a webcam, and copy the new `app/devices/pico-panel/firmware/panel.py` and `main.py` to the Pico panel.

## Decisions

- **The Dev lab** (*user*). A developer mode to try mechanics, technology, tools, devices and visuals on the TV, controlled from a Dev lab page that is always visible in the director's navigation. The TV's page is `/tv/lab/` and the TV follows `Session.lab`. The lab is not saved, so a restart returns to normal play. A large on/off switch at the top opens the TV screen experiment, which needs no devices.
- **Every device is part of the lab** (*user*). Each device kind has an experiment that shows what it reports and drives what it can do, and a new device is not finished without one. `LAB_DEVICES` in `app/shared/lab.ts` lists each kind, and a test fails when one is missing.
- **Answers.** What happens in the lab goes into the activity log (kind `lab`) and the page shows the Activity panel. Phone camera readings are logged only when they change, and the TV's note after listening gives the number of words heard, never the words. Experiments whose devices are not set up are shown but disabled, with what they need (*user*).
- **Starting a round.** A `start` closes the lab and begins a round (*user*).
- **Flow bench** (*user*). A director page at `/director/flow`, under the Dev lab, that runs the real cockpit world, TV renderer and phone screens in the laptop's browser without the Pi or the TV. See above.
