---
name: machine-room-pi
description: Deploy to and manage the Machine Room Raspberry Pi (Docker image, kiosk TV, display, sound, power, SSH), and work with its devices (DualSense over WebHID, Stream Deck, phones over HTTPS, Pico panel, voice in the image). Use for deployment, TV startup, device or hardware problems on the Pi.
---

# Machine Room Pi

Read [the Pi runbook](../../../docs/pi-setup.md) for commands and measured hardware results, and [hardware](../../../docs/hardware.md) for what each device does. Deploy, reboot or shut down only when the user asks.

## Deploy

- `yarn deploy --host machine-room.local` runs `deployment/deploy.py`: it builds an arm64 image from `dist/` (games, director, phone, the server bundled into one file by `app/server/vite.config.ts`), pipes `docker save` over SSH into `docker load`, retags `machine-room:current`/`previous` and recreates the container with `--restart unless-stopped`. Rollback swaps the tags. Needs Docker Desktop running on the Mac.
- The image contains family art and voices: never push it to a registry. No CI deployment or reboot hooks.
- The image installs only the runtime dependencies in `package.json` (`@elgato-stream-deck/node`, `@julusian/midi`, `better-sqlite3`) with `npx yarn@1.22.22 install --production --ignore-scripts`, since the Node image has no yarn; the native addons ship linux-arm64 prebuilds. Vue and `ws` are bundled, so they are dev dependencies.
- The container needs `--tmpfs /tmp` and `/data` (deploy adds them); the SQLite database there holds keys and family state.
- The auto-mode permission check may block deploys and SSH writes; then give the user the `! ...` command to run. A local `Operation not permitted` can be that boundary, not a sign the Pi is offline.
- Run `yarn test`, `yarn test:deploy` and `bash -n app/host/install-kiosk.sh` after changing deployment.

## SSH and secrets

- Identity and host keys in ignored `.local/ssh/`: `ssh -i .local/ssh/machineroom_ed25519 -o IdentitiesOnly=yes -o UserKnownHostsFile=.local/ssh/known_hosts machineroom@machine-room.local`. Keep the private key out of commits, logs, artifacts and the Pi.
- The Pi helper (`app/host/machine-room-helper.py`) goes to the Pi with every deployment and restarts, and settles the desktop when it starts: it adds the DualSense touchpads to `~/.config/labwc/rc.xml` (labwc runs with `-m`, merging it with the system's) so they do not move the pointer, without sudo. Desktop settings that the desktop user may change belong there, not in udev rules that need the password.
- Never ask for or handle the sudo, account or Wi-Fi password, the Spotify login or API keys. Pi administration goes only through the allowlisted helper (`app/host/machine-room-helper.py`).
- Power: a polkit rule from `install-kiosk.sh` lets the desktop account `systemctl poweroff` or reboot over SSH. Without it the command fails with `Interactive authentication required`.

## The TV kiosk

- Kiosk startup is a desktop-user systemd service launched from labwc. Preserve labwc defaults when writing a user autostart file, or panel, network and audio startup may disappear. The display environment must exist before Chromium starts.
- The kiosk waits for `/index.html`; keep old paths redirecting.
- Chromium flags that matter: `--password-store=basic` (a fresh profile prompted for a keyring password), `--autoplay-policy=no-user-gesture-required` (gamepad presses are not user activation), `--disable-pinch` (each DualSense touchpad acts as a laptop touchpad and a pinch zoomed the TV; the page also blocks ctrl+wheel). Restarting `machine-room-tv` resets zoom.
- Display: the TV defaults to 4096x2160 at 30 Hz, which children felt as input lag. `app/host/display.py` picks 1920x1080 at 60 Hz at login, and a kanshi profile from `install-kiosk.sh` reapplies it after HDMI renegotiation. There is no `kanshictl`; reload with `pkill -HUP kanshi`. Check `wlr-randr` before blaming input code. `grim -s 0.5` screenshots; the output size shows the real mode.
- Sound: a USB DualSense becomes the default PipeWire sink over HDMI; `install-kiosk.sh` writes a WirePlumber rule lowering it. Check with `wpctl status`. The controller speaker is worth keeping for deliberate per-player sounds later.

## Power and heat

- `throttled=0x0` is one instant, not proof the supply is adequate under load. A 5 V / 1 A supply is not enough for a Pi 5; never override USB power limits.
- If `/proc/device-tree/cooling_fan/status` reads `disabled`, the firmware found no fan at boot (cable not seated). The Pi stopped at about 80 °C without it.

## Devices

- **DualSense**: full features through WebHID, USB only (`app/devices/controllers/dualsense.ts` for report bytes, `app/devices/controllers/dualsense-hid.ts` for devices). A normal browser needs one click on "Connect PS5 controllers"; the kiosk is pre-approved by `/etc/chromium/policies/managed/machine-room.json`, with a udev rule for hidraw. The Gamepad API alone does not give gyro, touchpad coordinates, adaptive triggers or light bar. Linux USB enumeration does not prove browser input or rumble works.
- **Stream Deck and MIDI**: driven by the server (`app/server/src/deck*.ts`, `app/devices/music-keyboard/server/midi.ts`), loaded lazily so the server runs without the native addons; tests and `STREAM_DECK=off` skip the deck.
- **Phones**: HTTPS on 8443 for the camera. `deployment/tls/make-certs.sh` makes a name-constrained home CA in ignored `.local/tls/` (`ca.key` never leaves the Mac); the server listens on 8443 when `TLS_DIR` is set.
- **Pico panel**: MicroPython in `app/devices/pico-panel/firmware/`; `yarn test:pico` runs it under CPython, including against the built server. `app/devices/pico-panel/firmware/wifi_secrets.py` is ignored.
- **Voice in the image**: Piper and whisper.cpp are pinned and checksummed in `app/docker/Dockerfile`; whisper is built for `armv8.2-a+dotprod+fp16`, never `GGML_NATIVE` on the Mac. To test locally, build the image and run it with `--read-only --tmpfs /tmp -v <dir>:/data -e DATA_DIR=/data -e STREAM_DECK=off -p 18080:8080`, then `curl /voice/phrase/cockpit-fixed` and POST a WAV to `/voice/listen`.
- The household's spare electronics are listed in the ignored `.family` file; read it before proposing hardware.

## Headless Chrome on the Mac

`requestAnimationFrame` barely advances, so animated states need a still preview that steps the world and calls `render` once. It enforces a 500 px minimum width (screenshot phone layouts at 500 px). A `--user-data-dir` profile can hang after the screenshot; use the default temporary profile. A small Swift script with Core Image's `CIDetector` can decode a QR screenshot.

Confirm real browser and hardware behaviour separately, and record what was and was not tested in the runbook.
