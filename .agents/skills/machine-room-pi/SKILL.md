---
name: machine-room-pi
description: Build, test and manage this repository's Raspberry Pi platformer and USB DualSense prototype. Use for Machine Room Pi deployment, TV startup or controller work.
---

# Machine Room Pi

Read [the Pi runbook](../../../docs/pi-setup.md) for commands and measured hardware results. Read [the platformer spec](../../../docs/game-modes/platformer.md) before changing gameplay.

- The isolated prototype uses TypeScript, Canvas and the browser Gamepad API. `yarn build` strips types with Node's experimental `stripTypeScriptTypes`; it does **not** typecheck. Tested development tools: Node 25.6.1, yarn 1.22.22 and Python 3.14.3. The Pi only needs Python and Chromium, not Node or yarn.
- `world.ts` owns pure fixed-tick simulation. Rendering and device polling cannot mutate game rules. Replay tests exercise deterministic state; browser tests are separate evidence.
- Preserve raw axes/buttons and named DualSense affordances. A standard mapping is required for movement. Browser Gamepad does not report USB transport, gyro, touchpad coordinates, adaptive triggers or light bar control. Linux USB enumeration does not prove browser input or rumble works.
- The user wants black and white shapes and symbols so children can create the style. Do not add themes, decorative graphics or branding without a new request.
- Deploy only `dist/platformer`, using `scripts/pi/deploy.py`. `current` and `previous` are managed symlinks to complete releases. The user explicitly invokes deployment; no CI deployment or reboot hooks.
- SSH identity and host keys live in ignored `.local/ssh/`. Keep the private key out of commits, logs, artifacts and the Pi. Never record the account or Wi-Fi password.
- Kiosk startup is a desktop-user systemd service launched from labwc. Preserve labwc defaults when creating a user autostart file, otherwise panel/network/audio startup may disappear. Display environment must be present before starting Chromium.
- Chromium's fresh profile prompted for a keyring password on this auto-login desktop. Use `--password-store=basic` for the dedicated game-only profile; do not save accounts or credentials there.
- A local command error such as `Operation not permitted` can be the agent's permission boundary; it is not evidence that the Pi is offline. Retest after permissions change.
- `throttled=0x0` is an observation at that instant, not proof of an adequate supply under load. A 5 V / 1 A supply is insufficient for the Pi 5 requirements. Never override USB power limits to compensate.

Run `yarn test`, `yarn test:deploy`, and `bash -n scripts/pi/install-kiosk.sh` for relevant changes. Confirm actual browser and hardware behavior separately, and record the limits of what was tested.
