# Pi platformer runbook

## Local development

Use Node 25 or newer, yarn 1.22, Python 3 and Docker. `yarn install` fetches Vue, Vite and `ws`. Tested with Node 25.6.1, yarn 1.22.22, Python 3.14.3 and Docker 29.0.1 on the development Mac.

```sh
yarn test
yarn test:deploy
yarn dev
```

Open <http://localhost:8080/tv/> for the TV and <http://localhost:8080/director/> for the director. Arrows/A/D move, Space jumps, Shift runs, P pauses, R restarts. `?` opens controls and controller diagnostics. Plug a controller into the machine running the browser and press a button after focusing the page. A controller connected to the Pi does not control a browser on the Mac.

`yarn build` writes the game to `dist/platformer`, the director to `dist/director` and the bundled server to `dist/server/main.js`. Nothing is typechecked: the game uses Node's type stripping and Vite strips types too. The Pi runs Node only inside the container. The browser and game make no external asset or API requests.

## First set-up of a new Pi

`yarn setup [--host machine-room.local] [--user machineroom]` from a Terminal window (`deployment/setup.py`): makes the SSH key in `.local/ssh/` if there is none and copies it to the Pi with `ssh-copy-id` (the Pi account password, typed by the person), makes the phones' certificate for the host name and the address it resolves to when the current one does not cover them, then runs `deploy.py --setup`. Until getting started is marked done on the setup page, the TV shows the welcome screen (`/tv/welcome/`). Not yet run against a freshly flashed Pi.

## SSH and deployment

Pi: `machine-room`, account `machineroom`. The family's LAN address is in the ignored `.family` file; DHCP may change it. Key and host trust file are in ignored `.local/ssh/`. Never commit that directory or copy it to the Pi.

```sh
yarn deploy --host machine-room.local --check
# First setup: installs Docker and the TV services (asks for the sudo password), then deploys.
yarn deploy --host machine-room.local --setup
# Later updates: build the image, ship it over SSH, retag and restart the container and TV.
yarn deploy --host machine-room.local
# Return to the previous image (requires a previous deployment).
yarn deploy --host machine-room.local --rollback
```

First setup requests the Pi account's sudo password interactively. The installer sets desktop auto-login and disables display blanking, preserves existing labwc desktop startup, and adds a TV startup hook. No reboot is automatic. The user has requested and approved this Pi setup; further deployment remains an explicit action, not a background workflow.

For an already running desktop, start the installed TV service:

```sh
ssh -i .local/ssh/machineroom_ed25519 -o UserKnownHostsFile=.local/ssh/known_hosts machineroom@machine-room.local 'systemctl --user start machine-room-tv.service'
```

The game and director are served by the `machine-room` container on port 8080 of every Pi network interface (host networking), so anyone on the home Wi-Fi can open the director. The image is built for arm64 on the Mac from `dist/` only and loaded with `docker save | ssh docker load`; it contains the family art and voices, so it must never be pushed to a registry. The Pi keeps `machine-room:current` and `machine-room:previous`; Docker's `--restart unless-stopped` brings the container back after reboots. The container runs read-only, without capabilities and with logging disabled. The kiosk account is in the `docker` group, which is root-equivalent, so deploys need no sudo. Desktop startup imports the display environment before launching kiosk Chromium. Current desktop sessions normally already provide that environment. Application request logging is disabled; controller diagnostics are in-memory and visible only when opened. The dedicated game-only Chromium profile uses `--password-store=basic` to avoid a desktop keyring creation prompt on auto-login. Do not use this profile for accounts or saved credentials.

## Recovery

Over the same SSH connection:

```sh
docker ps --filter name=machine-room
systemctl --user status machine-room-tv.service
systemctl --user stop machine-room-tv.service
systemctl --user restart machine-room-tv.service
vcgencmd get_throttled
```

To disable TV auto-start, remove only the `# Machine Room TV startup` block from `~/.config/labwc/autostart`. The original user file is backed up as `autostart.before-machine-room`; preserve later user edits when restoring. Desktop auto-login/blanking can be changed with `sudo raspi-config`. The installer makes no Wi-Fi changes. Use Raspberry Pi Imager customization for fresh OS/Wi-Fi/SSH setup; do not reflash a working installation.

## Evidence and remaining checks — 2026-10-12

Verified over SSH: Raspberry Pi 5 Model B Rev 1.0, aarch64, Debian/Raspberry Pi OS desktop based on Trixie 13.7, Chromium and labwc installed. `lsusb` detects `054c:0ce6` Sony DualSense over USB. `vcgencmd get_throttled` returned `0x0` at inspection. Supply model/rating and stability under game/controller load remain unverified.

Deployment verified: release activation, loopback HTTP response, both user services active, Chromium kiosk running with zero service restarts at inspection. TV auto-start installed; no reboot performed. A keyring creation prompt was reported and the browser launch was updated to use the dedicated basic password store described above.

Automated: 18 controller/physics tests and four deployment/rollback tests pass. A scripted input route reaches the flag without a respawn. Mac Chromium smoke check exercised keyboard input, pause/resume and diagnostics; no page exceptions or external requests, canvas fills a 1280×720 viewport. Physical button input, rumble, four-controller play and a 30-minute Pi stability run remain to be checked. Gamepad API cannot prove cable transport or advanced DualSense capability.

Update 17:58: release `20261012T155845Z-11205` deployed with the children's player drawing; the Pi serves `family-art/player.png` and both `machine-room-web` and `machine-room-tv` user services are active. `wlr-randr` reports the TV on HDMI-A-1 at 1920×1080, 60 Hz, and the session script calls `display.py` at startup. Persistence after a reboot is not yet verified; the user reported the lag gone.

Update 18:09: release `20261012T160922Z-12321` deployed with the picture-book style and the stylised cupboard background. Both user services active, TV service with zero restarts; each Chromium process under 20% CPU in a single `top` sample, 52.1°C, `throttled=0x0`. Smoothness during play has not been measured.

Update 18:19: release `20261012T161856Z-13795` deployed with sound cues and swaying platforms. With user approval, the installer's WirePlumber rule and updated browser script (adding `--autoplay-policy=no-user-gesture-required`) were written directly over SSH instead of a sudo `--setup` run; the previous browser script is kept as `machine-room-browser.before-sound`. After restarting WirePlumber, `wpctl status` shows HDMI as the default sink ahead of the DualSense. Chromium runs with the flag and has a PipeWire stream. Audible sound on the TV has not been confirmed.

Update 18:33: release `20261012T163325Z-15529` deployed with family voice takes, player 2 and the two-player keyboard. Art, `sounds.json` and takes are served; services active with zero restarts. Two DualSense sinks were present and HDMI remained the default sink, so the WirePlumber rule holds with two controllers. Voices were confirmed audible on the Mac; two-controller play on the TV has not been observed.

Update 18:39: the TV was reported "zoomed in". A screenshot showed a pinch-zoomed page (no saved zoom; the DualSense touchpads are pointer devices), and the output had fallen back to 4096x2160 at 30 Hz with an empty kanshi config. With the same approval as the audio change, a kanshi profile for the TV and the browser script with `--disable-pinch` were written over SSH (previous script kept as `machine-room-browser.before-pinch`), kanshi was reloaded with SIGHUP, and release `20261012T163903Z-15925` added a page-level pinch guard. Output confirmed back at 1920x1080 60 Hz. Reapplication after a real HDMI reconnect has not been observed.

Update 18:50: the user ran `--setup` with the polkit power rule. `CanPowerOff` and `CanReboot` returned `yes` for the desktop account over SSH; `systemctl poweroff` then shut the Pi down without a password and it stopped answering on the network. Startup on the next power-on is not yet observed.

Update 19:20: the director app and Docker deployment are built and tested on the Mac only (36 Node tests, 7 deploy tests; the arm64 image served the game and director in Docker Desktop; headless Chrome showed the TV waiting screen and the round starting from a scripted director). Not yet run on the Pi: `--setup` with `docker.io`, image load, the container after a reboot, and a laptop reaching the director over Wi-Fi. The old `~/machine-room/releases` folders stay on the Pi until removed by hand.

Update 21:00: Firefly Jar, the WebHID DualSense driver, the Stream Deck keys and the dashboard are built and tested on the Mac only (73 Node tests, deploy tests; screenshots of the game, the director and rendered key icons). `--setup` now also writes the Chromium WebHID policy and a udev rule for DualSense and Elgato hidraw devices, and the container gets hidraw access for the Stream Deck. None of this has run on the Pi or with real controllers or a real Stream Deck yet.

Before calling hardware acceptance complete, test movement/jump/analog run/pause/restart, unplug/reconnect, optional rumble, all players reaching the flag, startup after a reboot, startup without internet, and a 30-minute session without crashes or power warnings. No camera or microphone capture is needed for these checks.

References: [official Pi kiosk guide](https://www.raspberrypi.com/tutorials/how-to-use-a-raspberry-pi-in-kiosk-mode/), [Pi power requirements](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html#power-supply), [browser Gamepad API](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API). Documentation describes capabilities; measured results above describe this setup.

Update 22:35: the cockpit game, the phone app, the Pico panel code, HTTPS for the phones and the director's QR codes are built and tested on the Mac only: 103 Node tests, 14 Pico tests under CPython (including the Pico's WebSocket client against the real server), 8 deploy tests. Headless Chrome showed the cockpit waiting screen, a still preview in flight with a loose and a pressure fault, both phone roles, and the director with a QR code that macOS Core Image decodes to the phone address. A scratch certificate from `deployment/tls/make-certs.sh` verified with `openssl verify`, and `curl --cacert` fetched the phone app over HTTPS from the bundled server. Not yet done: making the real certificate, deploying it, installing it on a phone, the camera in real light, the Pico on real hardware, and headless animation (rAF does not advance in headless Chrome on this Mac, so flying was checked with a still preview).

### Phones and the Pico panel

- Make the certificate once on the Mac: `deployment/tls/make-certs.sh` (default name `machine-room.local`; `yarn setup` adds the Pi's address, and runs it again if the address changes). `ca.key` stays in `.local/tls/`; `yarn deploy` copies only `server.key`, `server.crt` and `ca.crt` to `~/machine-room/tls/` and the container serves HTTPS on port 8443. The container reads the key as uid 1000; if HTTPS does not start, the server says "No HTTPS for the phones" and carries on without it (logs are off, so run the image by hand to see it).
- Install the certificate on each phone from the director's Phones panel, then open the phone app from the second QR code. See [phone app](phone.md).
- The Pico panel: see [`devices/pico/README.md`](../devices/pico/README.md). It connects to `machine-room.local` on port 8080, or to `SERVER_HOST` in `wifi_secrets.py`.

Update 22:41: the user ran `--setup` from a Terminal window (the agent's `!` prompt has no TTY, so sudo cannot ask for the password there). It installed Docker 26.1.5, the Chromium WebHID policy and the udev rule, but the deploy step stopped because Docker Desktop was not running on the Mac. After starting it, `yarn deploy` loaded the image and started the container. The Stream Deck was not found at first: node-hid's prebuilt addon needs `libusb-1.0.so.0`, missing from the slim image, so the Dockerfile now installs `libusb-1.0-0` and `libudev1`. With release `20261012T204011Z-54155` the dashboard shows "Stream Deck Mini" connected, Wi-Fi at -32 dBm, and the phone app answers over HTTPS on 8443 with the home certificate (checked with `curl --cacert` from the Mac). Inside the container the firmware throttle flags read as unknown. The TV service was inactive and the Pi had not been rebooted after setup. The Pi read 76-79 °C while nearly idle, `throttled=0xe0000` (frequency capped, throttled and soft temperature limit since boot), and no fan or cooling device was registered in `/sys/class/thermal`: check that the Active Cooler is fitted and plugged into the fan header.

Update 22:52: release `20261012T204912Z-59181` deployed with the space cockpit and the iPhone configuration profile (`/ca.mobileconfig`, served as `application/x-apple-aspen-config`; `plutil -lint` passes). The user's iPhone had only saved the bare `.crt` to Files; the profile has not yet been tried on it. The Pi was then shut down at the user's request (`systemctl poweroff`; it stopped answering). Next session: power on, confirm the TV kiosk starts after this first boot since setup, install the profile on the iPhone, try the cockpit with the Stream Deck, DualSense and phones, and check the Active Cooler (76-79 °C nearly idle, no fan registered).

### Voice and music

- `--setup` must run again (from a Terminal window, for sudo) so the kiosk may use the controller microphones: it adds `AudioCaptureAllowedUrls` to the Chromium policy.
- Chromium 154 on the Pi's Wayland desktop asks the desktop's camera portal (xdg-desktop-portal) whenever a page lists its media devices, so pressing a controller's mute button for push-to-talk showed an "Allow app to use camera" dialog on the TV (found 2026-10-14). The kiosk now starts Chromium with `WebRtcPipeWireCamera` disabled, so it reads cameras directly and the Chromium policy (`AudioCaptureAllowedUrls`, `VideoCaptureAllowedUrls`) decides without a prompt. Needs `--setup` again.
- The container now gets a memory-only `/tmp` (64 MB) and the writable `~/machine-room/data` as `/data`: the SQLite database (`machine-room.db`: credentials from setup page, names, settings, playlists) and the voice cache. Deploys and rollbacks leave it alone. Back it up by copying the folder while the container is stopped. See [voice](voice.md) and [music](music.md).
- Each deploy ships the whole image (about 235 MB) over SSH, so deploys take longer than before.
- The kiosk's Chromium listens for DevTools on port 9222 of the Pi itself only (added 2026-10-14 to look into Jamback being silent on the TV). From the Mac: `ssh -i .local/ssh/machineroom_ed25519 -o IdentitiesOnly=yes -o UserKnownHostsFile=.local/ssh/known_hosts -N -L 9223:127.0.0.1:9222 machineroom@machine-room.local`, then open `http://127.0.0.1:9223/json` or `chrome://inspect` with `localhost:9223`. On the Pi it was written straight into `~/.local/bin/machine-room-browser` (the previous script is kept as `machine-room-browser.before-debugging`); `--setup` writes the same. A second Chromium started on the Pi for testing must also get `--password-store=basic`, or a keyring password dialog appears on the TV.

### Gamekeeper

- `--setup` must run again (Terminal window, for sudo) to install the Pi helper (`machine-room-helper.service`, a user service with lingering) and copy `machine-room-helper.py`; deploy then mounts `~/machine-room/helper/` into the container. Without it the gamekeeper still chats and runs games, but cannot look after the Pi.
- The gamekeeper's credentials, chat and usage are in the same database as everything else. See [gamekeeper](gamekeeper.md).

Update 18:00, 13 October: after release `20261013T155059Z-24717` the TV browser did not start (9 restarts, no Chromium). The browser script installed by the earlier `--setup` waits for `/index.html` before opening, and that address returned 404 once the TV moved under `/tv/`; the DualSense was on USB but nothing reported it to the director. The server now forwards `/index.html` (and `/`) to `/tv/`, so older kiosk scripts keep working; a fresh `--setup` writes the new addresses.

Update 18:49, 13 October: the Pi stopped answering during the playtest at 79.6 °C with `throttled=0x50000`. Its `cooling_fan` device-tree node was `disabled` (the firmware enables it only when it finds a fan at boot), so the Active Cooler was not connected. After the user reseated the fan, ten minutes after boot the fan reads 3849 rpm (`pwm-fan` level 1 of 4, PWM 75), 56.0 °C, `throttled=0x0`, `usb_max_current_enable=1` and EXT5V 5.10 V. The supply is the Raspberry Pi 45 W USB-C. The cause of the stop is unconfirmed: the journal does not survive a reboot.

### WebGL in the kiosk

Checked on 2026-10-18 through the kiosk's remote debugging port (an SSH tunnel to 9222, `SystemInfo.getInfo` and a `webgl2` context made in the open cockpit page): Chromium 154 on Wayland draws with the GPU through ANGLE on OpenGL ES (`--use-angle=gles`), on V3D 7.1 with Mesa 26.2.2. GPU compositing, 2D canvas, rasterisation and WebGL are hardware accelerated; Vulkan and WebGPU are off. The page gets WebGL 2.0, a 4096 px texture limit and 4× multisampling, at device pixel ratio 1 on 1920×1080.

A test scene, run the same day in a blank kiosk tab through the same port and closed afterwards: raw WebGL 2 (no Three.js), one instanced draw of torus rings of 3,072 triangles each, turning and flying at the camera, lit per pixel with fog and 4× antialiasing, full screen at 1920×1080, 4 seconds per step. Frame rate is the browser's own count (`requestAnimationFrame`) with the display at 60 Hz:

| Rings | Triangles | Frames a second | Frames over 20 ms |
| --- | --- | --- | --- |
| 0 | 0 | 60 | 0 of 210 |
| 20 | 61 k | 60 | 0 of 210 |
| 100 | 307 k | 59.1 | 3 of 207 |
| 300 | 922 k | 57.4 | 9 of 202 |
| 1,000 | 3.1 M | 45.1 | 46 of 151 |
| 3,000 | 9.2 M | 23.6 | 55 of 65 |

The cockpit page alone ran at 60 with no slow frames. The same scene laid over the running cockpit page, so that both drew every frame, managed only 41 frames a second with 20 rings (the cause, the cockpit's own drawing or putting two full-screen canvases together, was not separated), which suggests a 3D view should replace the 2D window drawing, not sit on top of it. 59 °C before and after, `throttled=0x0`. Not measured: Three.js's own overhead, many separate draw calls (one per object, as a scene graph does by default), textures, shadows, transparency, and long sessions.

### The helper on every deploy

`yarn deploy` copies `machine-room-helper.py` to the Pi and restarts the helper if it is running, so new read-only actions (such as `wifi`, for the band on Device status, and `power`, for the power draw) arrive without another `--setup`. The `iw` it runs is expected to be installed on Raspberry Pi OS; not yet checked or run on the Pi.

### Family art and voices

Since decision 80 the image holds no family content. Drawings, the background photo and voice takes live in `~/machine-room/data/family-art/`, uploaded from the setup page's Family art and voices panel. `yarn deploy` sends what `.local/family-art/` holds and the Pi lacks, and never replaces or removes files there. They are backed up with the rest of the data folder.

## Decisions

- **Board and access.** The user has a Raspberry Pi 5 with 8 GB, an account named `machineroom`, and a dedicated SSH key kept in the ignored `.local/ssh/`. Credentials are never written in docs. The agent never handles the sudo password.
- **TV start.** The game runs in a Chromium kiosk under labwc, started on boot. The user authorised showing reviewed prototypes on the TV.
- **Resolution.** The TV once ran at 4096 by 2160 at 30 Hz, which made play laggy. The kiosk prefers an advertised 1080p/60 mode at startup, and a kanshi profile pins it after every HDMI renegotiation.
- **Touchpads.** The DualSense touchpads acted as laptop touchpads and a pinch zoomed the TV. Pinch is disabled in the kiosk and the page. The Pi helper adds the touchpads to labwc's own settings when it starts, so no sudo password is needed.
- **Power.** The user approved a polkit rule that lets the kiosk account power off and reboot without a password (inhibitors are still respected). The setup page's Power panel sends `pi-shutdown` through the Pi helper after a second confirmation.
- **Bluetooth.** The user set Bluetooth controllers aside. Since the September 2025 PS5 update a DualSense holds up to four pairings, so using one on the Pi need not unpair it from the PS5. Bluetooth input, rumble and latency on the Pi are unverified.
