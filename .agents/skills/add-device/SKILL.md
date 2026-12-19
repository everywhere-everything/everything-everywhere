---
name: add-device
description: Add support for a new kind of hardware to Machine Room, usually starting from a device report copied from the setup page. Covers the manifest, recognising it on USB, the adapter, container access, preflight, director, tests, docs and credits. Use when a family wants a device the platform does not know yet, or when a device report is pasted.
---

# Adding a device

Read [hardware](../../../docs/hardware.md), [mix and match](../../../docs/proposals/mix-and-match.md) and the non-negotiables in `AGENTS.md` first, rule 5 especially: keep what is special about the device, never flatten it into generic buttons. The music keyboard is the worked example: commits `3ca1284` (the device) and `d2ece93` (learning each keyboard from what is played).

## Before writing code

- Propose a short plan to the person and wait: what the device offers, which capabilities, where it is read (the server or the TV's browser), what library if any. **Ask before adding a library** and say its licence; it must be compatible with MIT. Record the answer as a decision.
- Find out what the device really does, from the device report, its maker's documentation or measurements. Do not claim support that has not been tried on a Pi; say "untested on the Pi" in the docs until it has been.

## Where a device touches

| Step | Where |
| --- | --- |
| Manifest: name, capabilities with quality and notes, how it is detected, what it needs | `app/devices/capabilities.ts` (`DEVICE_KINDS`, `MANIFESTS`) |
| Recognise it on USB, so it stops showing as unknown | `recognise()` in `app/devices/usb.ts`, with a test in `app/devices/tests/usb.test.ts` |
| Read it on the server (native libraries, loaded lazily so the server runs without them) | `app/server/src/<device>.ts`, started in `startServer`, counted in `connected()`, in `Status` (`app/shared/protocol.ts`) and the activity snapshot (`app/server/src/activity.ts`) |
| Or read it in the TV's browser (Gamepad API, WebHID) | `app/shared/` beside `dualsense-hid.ts`; the Chromium WebHID policy and udev rule in `app/host/install-kiosk.sh` |
| Container access | `device_access()` in `deployment/deploy.py` (cgroup rule by major number and group), system libraries in `app/docker/Dockerfile` |
| Preflight part (it lights or sounds at every start) | `app/shared/preflight.ts`, the label in `app/shared/i18n.ts` (every language) |
| Director | `DeviceStatus.vue`, `InventoryPanel.vue`, a setup panel if it needs teaching or configuring |
| Lab experiment (required): shows everything it reports and drives everything it can do, from the Dev lab page | `LAB_DEVICES` in `app/shared/lab.ts`, the TV part in `app/pages/tv/lab/src/`, the panel in `app/pages/director/src/`; see [lab](../../../docs/proposals/lab.md) |
| Use in a game | a role's needs in the game's casting, such as `app/games/cockpit/casting.ts`, or a game's own input |

A server or TV adapter that is not plugged in must change nothing: the director hides it and games play without it.

## Tests

- Never touch real hardware in tests. Give the adapter a fake library, as `app/devices/music-keyboard/tests/midi.test.ts` does with `MidiLibrary`.
- Fixtures hold no serial numbers, names or recordings.
- `yarn test` from the repo root, and `yarn test:deploy` when the deploy script changed.

## Docs

- A section in `docs/hardware.md` under what the prototype uses: what it offers, how it is read, what is untested.
- A line in the Decisions section of `docs/hardware.md` with what the person chose and what the agent chose.
- `docs/credits.md`: the library, its version and licence; any public documentation the protocol was written from.
- Ideas for later in `docs/ideas.md`, not built.

## Opening the pull request

Small commits, then a pull request with the device report (or a link to its issue), what was tested on which hardware, and what was not. A person reviews and merges (non-negotiable 8); never merge or deploy it yourself.
