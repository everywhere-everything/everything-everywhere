# Mix and match: capabilities, inventory, bindings and a game designer

Status: **the game designer, storyteller and art director were removed; the rest stands.** Earlier status: **all four steps built, first versions**. Families and directors combine their own hardware, software, tools and living space. The platform's job is to make any combination playable, and richer the more it has. Only a Raspberry Pi and a TV are required.

## The idea: games need capabilities, devices offer them

A game never asks for "a DualSense". It asks for what a role must do, such as steer in two directions, pick a colour, or turn a dial. Each device says which of those it can offer and how well. Devices keep their full, specific descriptions (non-negotiable 5): a capability is a promise a device can keep, not a lowest common denominator.

| Capability | Meaning | Offered by (best first, today) |
| --- | --- | --- |
| `steer2d` | Continuous two-way steering | DualSense stick or tilt, any gamepad stick, phone tilt, keyboard arrows, mouse |
| `pick-colour` | Choose one of four colours | Pico button panel, Stream Deck keys, phone buttons, DualSense face buttons (△○✕□), keyboard 1–4 |
| `dial` | A level from 0 to 1 | Phone slider, DualSense trigger, keyboard [ ] |
| `sense-colour` | Recognise a real object's colour | Phone camera, parent confirms on the director |
| `sense-object` | Recognise which everyday object is shown | Phone camera (recognised on the phone), parent confirms on the director |
| `private-screen` | Information only one player sees | Phone, the parent's laptop, a "no peeking" rule |
| `haptic`, `light` | Feedback in the hands or the room | DualSense, phone vibration, Pico motor and NeoPixels, screen shake |
| `speak`, `listen`, `music` | Voice and sound | Piper / ElevenLabs, whisper.cpp with the DualSense microphone, WiiM via Spotify, TV speakers |
| `parent` | A person as sensor or actuator | The director page: "they showed red ✓" |

## Primitives

1. **Device manifests**: each adapter declares the capabilities it offers, with a quality rank and notes (latency, needs HTTPS, works offline).
2. **Inventory**: what the family owns and has connected now, plus its places (rooms, corners) and objects, kept in the Pi's database and edited on the setup page.
3. **Roles and needs**: a game describes its players as roles with capability needs, required or optional, and constraints ("the repairer must not see the TV").
4. **Binding**: matches each role's needs to what is available, best first, falling back to the parent where a person can stand in. The result is shown to the parent and drives layouts (such as the Stream Deck becoming the repair panel).
5. **Rules as data**: game modules with parameters an agent can set without writing code.
6. **Content slots**: phrases, looks, playlists, the public-domain library, family art and voices.
7. **Safety profile**: per capability, what data may leave the device and what needs consent.
8. **Simulation**: virtual devices to dry-run a design.

## Agents

| Agent | When | Does |
| --- | --- | --- |
| Game designer (main model) | Before play | Reads the inventory, places, ages and the story so far; picks a module and parameters; casts roles onto devices with fallbacks; writes a setup checklist; asks the art director to dress it; hands an approved plan to the storyteller |
| Art director (fast model) | Within a design | Looks, music, public-domain art, title cards |
| Parent | Before play | Approves or tweaks the plan, optionally after a dry run |
| Storyteller / gamekeeper | During play | Runs the plan: its levers, events and narration |
| Coding agent (workshop) | Offline | Turns a missing mechanic into a reviewed pull request (non-negotiables 6 and 8: no model-written code runs during live play) |

## Steps

1. **Inventory and manifests** in the database, on the setup page: declared items and live connections side by side.
2. **The cockpit on bindings**: its roles and needs as data, a binding solver, and new alternatives so any kit can play it. The pilot can steer with a phone's tilt or any gamepad. The repairer can use a second DualSense (face buttons, the L2 trigger as the dial), the Stream Deck as a colour panel, or the keyboard. The parent can stand in for the camera. The director shows the kit it found.
3. **A game plan format**, with the cockpit and Firefly Jar expressed in it.
4. **Game designer, version 1**: composes plans from the existing modules and hands them to the storyteller after the parent approves.
