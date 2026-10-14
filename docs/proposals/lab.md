# The lab

Status: built (decisions 86 and 87). Every device kind has an experiment; nothing is tried on the Pi or real devices yet.

## What it is

A developer mode for trying mechanics, technology, tools, devices and visuals on the real TV without a round of a game. The director has a **Dev lab** page in its top navigation, always visible. Opening the lab there sends the TV to its own page, `/tv/lab/`, from whichever game or screen it shows; closing it sends the TV back to the chosen game. The Dev lab page picks one experiment at a time and holds its controls; the TV shows it.

- The lab lives only in the session. The Pi does not save it, so a restart always comes back to normal play.
- Opening the lab stops a round in play. A start while the lab is open runs the preflight and then returns to waiting; it never starts a round.
- Experiments are small modules: a TV part in `app/pages/tv/lab/src/`, a Dev lab page panel in `app/pages/director/src/`, and their state in `Session.lab`, checked by `parseCommand` like every other command. They use the same shared code as the games (`dualsense-hid.ts`, `preflight-show.ts`, `tune.ts`, `narrator.ts`), so what works in the lab works in a game.
- Nothing from the lab is kept: no recordings, pictures or scans unless a parent keeps them the way the setup page already does. Child privacy holds as everywhere else.

## The rule: every device is part of the lab

Every kind of device Machine Room knows (`DEVICE_KINDS` in `app/shared/capabilities.ts`) has a part in the lab: an experiment that shows everything the device reports and lets the Dev lab page drive everything it can do. A new device is not finished until it has one. `LAB_DEVICES` in `app/shared/lab.ts` lists each kind with its experiment or what is still to build, and a test fails when a kind is missing.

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

Before trying them on the Pi: run `--setup` again so the kiosk may use a webcam, and copy the new `devices/pico/panel.py` and `main.py` to the Pico panel.
