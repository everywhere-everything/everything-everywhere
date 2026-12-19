# Onboarding: a new family's first Machine Room

Status: **first version built**, not yet tried on a freshly flashed Pi. Raised 2026-10-14.

A new family is an enthusiast parent, probably working with a coding agent. Onboarding is making their own clone of the repository and setting up their own Pi from it. The same clone is where they contribute from, so the path from "my device is not here" to a reviewed pull request starts on day one.

## Install

1. Flash the card with Raspberry Pi Imager: hostname `machine-room`, the account `machineroom`, the home Wi-Fi, SSH on. Any other hostname or account works when passed to the scripts.
2. Clone the repository and run `yarn install`.
3. `yarn setup` (optionally `--host` and `--user`): makes the SSH key in `.local/ssh/` and prints the line to add on the Pi, makes the home certificate for the Pi's name, then runs the first `--setup` deploy. It must run in a Terminal window, because the Pi asks for the sudo password.
4. The TV shows a welcome screen with a QR code to the setup page.

The image holds no family content: drawings, the background photo and voice takes live in the Pi's data folder (`~/machine-room/data/family-art/`), uploaded from the setup page or sent once by `yarn deploy` from `.local/family-art/`. Whether to publish a shared image to a registry, so a family need not build one, is **unresolved**.

## First run

Until the family finishes onboarding, the TV shows the welcome screen instead of a game: the Machine Room name, the world's look, and a QR code and address for the setup page. The setup page opens with a Getting started panel: the language, a world from the shelf, the family's art and voices, and "plug in what you have". Marking it done sends the TV to the chosen game; the director can show the welcome screen again.

## Plug in what you have

The setup page lists what the Pi sees on USB next to the inventory. Devices it knows (DualSense, Stream Deck, a music keyboard) show by name. Anything else is an **unknown device**, with what USB says about it: vendor and product IDs, maker and product names, and the kinds of interface (HID, audio, MIDI, video, storage).

For an unknown device, **Share this device** builds a device report: what USB says, what the parent says it is and what it can do. The parent reads the whole report before anything leaves the Pi. It never holds USB serial numbers, network addresses, names or anything the children made. The Pi sends nothing itself: the parent copies the report into an issue, or gives it to their coding agent with the `add-device` skill.

## Ways to contribute, easiest first

1. **Report**: a device report, or a "works on my Pi" result for hardware the runbook lists as untested.
2. **Data**: a world, a game plan or a device manifest. Worlds and plans pass `checkWorld` and `checkPlan`, so they are the easiest to review.
3. **Adapter**: code for a new kind of device, following the `add-device` skill.
4. **Game use**: roles in a game's casting (`app/games/<game>/casting.ts`) that use a new capability.

Every contribution is a pull request a person reviews (non-negotiable 8). Nothing from a family's own session goes in one without the parent choosing it (non-negotiable 7, [workshop](../workshop.md)).

## Unresolved

- Where the public repository lives. The issue templates assume GitHub.
- Publishing a shared image.
- One folder per kind of device, so an adapter is one folder and one registration rather than changes across the server, protocol, preflight and director. The music keyboard touched 19 files; it would be the first to move.
- The platformer's character outlines (`CHARACTERS` in `app/games/platformer/tv/src/render.ts`) are fitted to this family's drawings. Another family's drawings play, but the hitbox and facing may not fit until these are data too.

## Decisions

- **One path** (*user*). Set-up and a family's first contribution are one path. Family art and voices live in the Pi's data folder, not the image.
- **Choices the user can revisit.** `yarn setup` makes the SSH key and certificate and runs the first `--setup`. Until onboarding is marked done the TV shows a welcome screen with a QR code to the setup page. The server reads the USB device list from `/sys/bus/usb/devices` and lists devices it has no manifest for. A device report leaves the Pi only by the parent copying it, never with serial numbers or addresses. The setup page turns any picture into a PNG (white paper made transparent) and any recording into a mono WAV in the browser, so families need no tools.
- **Not decided.** Where the public repository lives, and publishing a shared image.
