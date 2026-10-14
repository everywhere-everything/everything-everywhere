---
name: onboarding
description: Help a new family set up their own Machine Room from a fresh clone (Pi Imager, yarn setup, the TV's welcome screen, the setup page's Getting started), and share back a device or result. Use when someone is installing Machine Room for the first time, moving it to a new Pi, or asks how to contribute what they have.
---

# Onboarding a new family

What is decided is in [the onboarding proposal](../../../docs/proposals/onboarding.md) and decisions 80 and 81. The runbook is [docs/pi-setup.md](../../../docs/pi-setup.md). Only a Raspberry Pi 5 and a TV are required (decision 55).

## Install, step by step

1. **What the computer needs**: Node 25+, yarn 1.22, Python 3, Docker Desktop (running; the image is built on the computer for arm64), OpenSSL, and Raspberry Pi Imager.
2. **The card**: Raspberry Pi OS with desktop (64-bit) in Imager, with the hostname `machine-room`, the account `machineroom`, the home Wi-Fi and SSH on. Other names work when passed as `--host` and `--user`. The person types the Wi-Fi and account passwords into Imager themselves; never ask for them.
3. **The clone**: `git clone`, then `yarn install` and `yarn test`.
4. **`yarn setup`**, in a Terminal window (sudo on the Pi needs a terminal; the agent's `!` prompt has none). It makes `.local/ssh/machineroom_ed25519` and copies its public key to the Pi (the person types the Pi account password once), makes the phones' certificate for `machine-room.local` and the address it resolves to, and runs `deploy.py --setup`, which installs Docker, the kiosk and the helper and asks for sudo. Run it again after fixing anything: it makes only what is missing.
5. **Reboot the Pi** when the person is ready. The TV shows the welcome screen: a QR code and the address of `/director/setup`.
6. **Getting started** on the setup page: language, world, family art and voices, plug in what they have, phones. "Done" sends the TV to the games; the button below brings the welcome screen back.

## When it goes wrong

- `machine-room.local` not found: some routers block mDNS. Use the Pi's address (`--host 192.168.x.y`), and give the Pico panel `SERVER_HOST` in `devices/pico/wifi_secrets.py`.
- `docker build` fails: Docker Desktop is not running.
- The TV stays black: `ssh … systemctl --user status machine-room-tv.service`; the kiosk waits for `/index.html` to answer before opening Chromium.
- The Pi is hot or stops: check the Active Cooler is plugged into the fan header (see the runbook's 13 October entry).
- A different address later (DHCP): `yarn setup --host <new address>` makes a certificate for it and deploys.

## The family's own things

- Drawings, the background photo and voice takes: the setup page's Family art and voices panel, kept in the Pi's data folder. A family with files in `.local/family-art/` gets them sent by `yarn deploy` once.
- Notes about their kit for agents: the ignored `.family` file in the clone.
- Never commit `.local/`, `.family`, `devices/pico/wifi_secrets.py`, drawings, photos or voices.

## Sharing back

Start from the cheapest contribution (see `CONTRIBUTING.md`):

1. A device the Pi does not know shows as **Unknown** in the setup page's Plugged into the Pi panel. "Share this device" builds a report the parent reads in full and copies. Paste it into an issue, or, to build support, load the `add-device` skill with the report.
2. A result for hardware the runbook lists as untested: the "Works on my Pi" issue template.
3. A world or game plan the family made. There is no export button yet: the family's own are JSON under the `worlds` and `plans` keys of the `state` table in `machine-room.db` in the Pi's data folder. Check it holds no names, then open a pull request adding it to `app/shared/worlds.ts` or `app/shared/plans.ts`.

Before anything leaves the house, show the person exactly what will be shared (non-negotiable 7, [workshop](../../../docs/workshop.md)).
