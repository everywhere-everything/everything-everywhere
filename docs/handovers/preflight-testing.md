# Handover: testing preflight on the Pi

Written 2026-10-13 for the next session. Read the `machine-room-orientation` skill first.

## Where it stands

Preflight is built and committed (decision 68, [proposal](../proposals/system-check.md); commits `81a2d6c` and `5a1d5cb`), and deployed to the Pi; the controller output and Spotify search were fixed on 2026-10-13 (commits `f5b0a56`, `25ec4a0`), and the all-at-once change is decision 71.

At every start every connected device shows its part at the same moment (decision 79), then a finale starts the round. It never waits for the children. Each device answers by showing its part, and the director's Device status lists which answered.

| Device | Shown by | Answers when |
| --- | --- | --- |
| Screen | TV page (`app/shared/preflight-show.ts`): sky, motif, "<world>, wake up!" spoken by Piper, wake-up tune | the TV page sends `preflight-ack` |
| Stream Deck | server (`app/server/src/deck-layout.ts`): keys light one by one | the deck is connected when the step starts |
| Button panel | Pico (`devices/pico/panel.py`): strip fills, motor buzzes | the Pico sends `preflight-ack` |
| Phones | `app/pages/phone/src/PreflightFlash.vue`: colour flood, tune, vibration | each phone sends `preflight-ack` |
| Controllers | TV page: light bar, rumble left to right, player number, R2 resistance, all controllers at once | the TV page has at least one controller |
| Speaker | Spotify, asked for at the start of preflight | Spotify reports the song playing |
| Finale | everything: chord, "All systems go!", all lights, rumble | (no answer) |

All devices show their part together for 4.5 s, then the finale runs for 3.5 s. Absent devices are skipped. Start during preflight skips to play; Stop goes back to waiting.

Verified so far, on the Mac only: 207 Node tests and 18 Pico tests pass, and a headless Chrome screenshot of the TV shows the sky, the title, a ticked Screen station and the spark. Nothing has run on real hardware.

## Before testing

1. The user deletes the stray `devices/pico/.local/` (a test database from running the server inside `devices/pico/`; untracked, not ignored): `! rm -r devices/pico/.local`.
2. The user deploys, or approves you doing it: `yarn deploy --host machine-room.local` (Docker Desktop must be running). The auto-mode permission check may block deploys and any SSH writes to the Pi. Then give the user the `! ...` command instead.
3. Check the release and the TV browser over SSH (reads are allowed):
   ```
   ssh -i .local/ssh/machineroom_ed25519 -o IdentitiesOnly=yes -o UserKnownHostsFile=.local/ssh/known_hosts machineroom@machine-room.local \
     'docker inspect machine-room --format "{{range .Config.Env}}{{println .}}{{end}}" | grep RELEASE; systemctl --user show machine-room-tv -p ActiveState -p NRestarts; vcgencmd measure_temp; vcgencmd get_throttled'
   ```
4. Check the fan is still found: `cat /proc/device-tree/cooling_fan/status` should read `okay`. Without it the Pi stopped at about 80 °C on 13 October.

## What to test, with the family

Start from the director (`http://machine-room.local:8080/director/`) with the cockpit selected, the DualSense on USB, at least one phone joined, and the Stream Deck plugged in.

1. **The TV.** The sky fades in over the game, Piper says "<world>, wake up!", and the tune plays from the TV, not the controller. Is the text readable from the sofa? Is the frame rate still fine? The TV reports fps in Device status.
2. **The Stream Deck.** The keys light one after another in the world's colour, glow softly, then go full at the finale. Afterwards they return to the game's keys.
3. **Phones.** Does the screen flood with colour? On an iPhone, the tune only plays if the page was touched since it loaded, and there is no vibration. On Android both should work.
4. **The controller.** The light bar fills, the rumble rolls from left to right, the player lights show 1, and R2 feels stiff during its turn. The light stays soft until the finale. Afterwards the cockpit's own lights and rumble take over again: check they do.
5. **The speaker.** Does music start at some point during preflight, and does the Speaker station get a tick? Spotify may be too slow for the 3-second step. If so, the Speaker station shows "no answer" even though the music arrives later.
6. **Skip and stop.** Press Start (now "Skip preflight") partway through: play starts immediately. Press Stop partway through: back to waiting, and the controllers go quiet.
7. **Pressing Options on the controller** starts the preflight from the waiting screen. Holding it must not skip the preflight straight away.
8. **Device status → Preflight** lists each device as answered or "no answer", with "Ran at" or "Skipped at".
9. **Every game.** Repeat once in Firefly Jar and the platformer. The platformer has no WebHID, so its controllers only rumble.
10. **How it lands with the children.** Excited, bored after the third time, or confused? They chose "every start", so a long preflight matters.

Watch the temperature and `throttled` before and after.

## Likely problems and where to look

- **The TV shows nothing:** the page may not have received the session. Check `/tv/` loads and the TV service is active. The canvas has class `preflight` with z-index 1000.
- **The controller does nothing:** the cockpit and Firefly hand their controllers to the preflight while `preflight.active()`. Check `pads.pads` is non-empty (WebHID policy) and that the report shows "usb".
- **The voice is silent:** the narrator is off in the director, or Piper is missing (Device status → voice). It uses `/voice/say`.
- **The tune is silent on the TV:** the kiosk needs `--autoplay-policy=no-user-gesture-required`. It is in the browser script.
- **The speaker never answers:** see `startMusic('preflight')` in `app/server/src/server.ts`. With a gamekeeper the art director chooses (slower); without one, the world's kept songs play.
- **Timing feels wrong:** step lengths are `TOGETHER_MS`, `FINALE_MS` and `CONTROLLER_SHOW_MS` in `app/shared/preflight.ts`.

## Afterwards

- Record what was seen, with times, release and readings, as an "Update" in `docs/pi-setup.md`, and change the status line of `docs/proposals/system-check.md`.
- Put anything the family wants changed into the proposal as decisions, and ask before larger changes.
- Not started: the controller's own speaker playing the tune (Chromium `AudioContext.setSinkId` to the DualSense sink, untested), and copying the new `devices/pico/panel.py` and `devices/pico/main.py` onto the Pico.
