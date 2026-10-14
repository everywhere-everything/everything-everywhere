# The lab

Status: the first slice is being built (decision 86); the rest is the todo list below.

## What it is

A developer mode for trying mechanics, technology, tools, devices and visuals on the real TV without a round of a game. The director has a **Dev lab** page in its top navigation, always visible. Opening the lab there sends the TV to its own page, `/tv/lab/`, from whichever game or screen it shows; closing it sends the TV back to the chosen game. The Dev lab page picks one experiment at a time and holds its controls; the TV shows it.

- The lab lives only in the session. The Pi does not save it, so a restart always comes back to normal play.
- Opening the lab stops a round in play. A start while the lab is open runs the preflight and then returns to waiting; it never starts a round.
- Experiments are small modules: a TV part in `app/pages/tv/lab/src/`, a Dev lab page panel in `app/pages/director/src/`, and their state in `Session.lab`, checked by `parseCommand` like every other command. They use the same shared code as the games (`dualsense-hid.ts`, `preflight-show.ts`, `tune.ts`, `narrator.ts`), so what works in the lab works in a game.
- Nothing from the lab is kept: no recordings, pictures or scans unless a parent keeps them the way the setup page already does. Child privacy holds as everywhere else.

## The rule: every device is part of the lab

Every kind of device Machine Room knows (`DEVICE_KINDS` in `app/shared/capabilities.ts`) has a part in the lab: an experiment that shows everything the device reports and lets the Dev lab page drive everything it can do. A new device is not finished until it has one. `LAB_DEVICES` in `app/shared/lab.ts` lists each kind with its experiment or what is still to build, and a test fails when a kind is missing.

The experiment should show the device's own features (rule 5 in `AGENTS.md`), not a generic list of buttons.

## Todo

Built in the first slice:

- [x] The lab itself: `Session.lab`, the commands, `/tv/lab/`, the Dev lab page, the TV following the lab from every game and the welcome screen.
- [x] **DualSense** (controllers): sticks, triggers, every button, gyro, accelerometer, touchpad fingers, battery and connection; light bar, player lights, mic light, both rumble motors and the adaptive trigger effects set from the Dev lab page.
- [x] **Other gamepad** (controllers): every axis and button as the Gamepad API reports them; rumble where the browser offers it.
- [x] **TV** (preflight and sound): the preflight show on its own, the wake-up tune and the finale through the TV's speakers.
- [x] **Raspberry Pi** (preflight and sound): every narrator sentence, in either language, with Piper or ElevenLabs.

Still to build, one experiment or panel per device:

- [ ] **TV, screen**: the picture's edges (overscan and safe area), the resolution and frame rate the TV reports, colour bars, and every world's palette, type and motif side by side.
- [ ] **Raspberry Pi, listening**: push-to-talk with the DualSense microphone, the caption whisper.cpp hears, in either language; nothing kept.
- [ ] **Keyboard**: every key the TV's browser receives, with the keys the games use marked.
- [ ] **Mouse**: a pointer trail and clicks on the TV.
- [ ] **Phone**: tilt, touch, vibration, the camera's colour and the object detector's boxes and labels, shown on the phone and reported to the TV; the delay from phone to TV.
- [ ] **Pico button panel**: every press shown on the TV; each NeoPixel set from the Dev lab page; the vibration motor if fitted.
- [ ] **Stream Deck**: every key press shown on the TV; a colour, a word or a picture drawn on any key from the Dev lab page; brightness.
- [ ] **Music keyboard (MIDI)**: notes, velocity, knobs, pedals and bend shown live on the TV against the learnt profile; the chime; sending notes back to keyboards with their own sound.
- [ ] **Spotify speaker**: play, pause, volume and what is playing; the delay between asking and hearing, measured against a click on the TV.
- [ ] **Webcam**: the live picture on the TV (never kept or sent), colour sensing, once a webcam is wired up at all.
- [ ] **Printer**: try page layouts from the Dev lab page, preview them on the TV, print one.
- [ ] **Scanner**: scan to the TV, discarded unless a parent keeps it.
- [ ] **A parent at the director**: the confirmations a parent stands in for (a colour or object shown), tried without a round.
- [ ] Visuals: the art director's looks (time of day, weather, light, a title card) and each game's scene, set from the Dev lab page.
