# Hardware vocabulary — exact affordances matter

**Required: a Raspberry Pi and a TV. Everything else is optional**. An instance without controllers, a Stream Deck, phones, a Pico panel or a speaker is complete; the director hides what is absent.

The first sections are the original concept. What is built is under [what the prototype uses](#what-the-prototype-uses-2026-10-12); devices declare what they can do in `app/devices/capabilities.ts`, which the games cast their roles onto ([mix and match](proposals/mix-and-match.md)).

## First test rig

### Raspberry Pi 5 + TV
Host world state, presentation, local network and device connections. Validate performance and actual HDMI/audio/browser runtime. Do not assume all model inference can run locally.

### DualSense controller
Potential affordances include sticks, face/shoulder buttons, touchpad position/gesture, gyroscope/accelerometer, rumble/haptics, adaptive triggers and light bar. **Actual OS/driver/library support must be tested**; do not promise full functionality on Linux without proof. Examples: tilt to balance a ship, trace a sigil on touchpad, haptic feedback for proximity, trigger resistance for a fictional mechanism.

### Stream Deck Mini
Six **individually addressable LCD keys** whose symbols can change with narrative context. Not merely six fixed buttons. Examples: a key morphs from lantern to key; icons become an alien alphabet; pressing combinations forms spells. Validate SDK, Linux device access and display update latency.

### Webcam
Camera-based observation of paper drawings, household-object arrangements, constructions and gestures. Use local CV for geometry where feasible; AI can interpret fictional semantics. Handle lighting, camera placement, occlusion and uncertainty; obtain parental consent for capture.

## Future devices

- Phones: join via local PWA QR code; private clues, touch, camera, microphone and (browser-dependent) motion sensors. Secure contexts/HTTPS and iOS permission behavior need testing.
- Raspberry Pi Pico WH: custom circuits, switches, LEDs and sensors with electrical safety checks.
- Headphones: private audio clues and asymmetric roles.
- Other controllers, lights and sensors: contribute through adapters with rich, device-specific manifests.

## Capability description model (concept)

Each device advertises: identity, input/output features, dynamic affordances, limitations, permission requirements, calibration state, latency class and tested support. This allows AI to invent interactions across devices without treating them as interchangeable generic controls.

## DualSense over Bluetooth (researched 2026-10-12, not tested)

Since the PS5 system update of 17 September 2025, a DualSense stores up to four pairings: hold PS plus a face button for five seconds to pair a slot, and PS plus that button to switch. The Pi could take a slot without unpairing the PS5. On the Pi, Linux `hid-playstation` supports Bluetooth, but browser input, rumble and light bar over Bluetooth are unverified; the controller speaker is USB-only there; and the Pi 5 shares one radio between Bluetooth and 2.4 GHz Wi-Fi, so 5 GHz Wi-Fi is preferable if latency appears. Switching the controller back to the PS5 looks like a disconnect and pauses the game. Sources: [PlayStation Blog](https://blog.playstation.com/2025/07/23/new-ps5-system-update-beta-previews-dualsense-wireless-controller-pairing-across-multiple-devices), [Gematsu](https://www.gematsu.com/2025/09/ps5-system-software-update-launches-september-17-adds-dualsense-wireless-controller-pairing-across-multiple-devices-power-saver).

## What the prototype uses (2026-10-12)

**DualSense over USB, WebHID in Chromium**. `app/devices/controllers/dualsense.ts` reads input report 0x01 (sticks, triggers, buttons, gyroscope in °/s, accelerometer in g, two touch points, battery) and writes output report 0x02 (rumble motors, light bar, player lights, mute light, both adaptive triggers). Layouts follow Linux `hid-playstation`; trigger modes (0x01 resistance, 0x02 section, 0x06 vibration, 0x05 off) follow community research. Gyroscope and accelerometer are uncalibrated (full-scale conversion, no factory calibration report). The browser's Gamepad API keeps working alongside. On the Pi, a Chromium policy pre-approves the controllers for the kiosk page and a udev rule grants hidraw access.

**Stream Deck Mini, from the server** with `@elgato-stream-deck/node` and its native `node-hid`. Six 80×80 LCD keys whose icons follow the game and the director's levers (`app/devices/stream-deck/server/deck-layout.ts`, `deck-icons.ts`). The container gets the host's `/dev` but may only open hidraw devices, and udev gives the `plugdev` group access to Elgato devices only.

**Music keyboard (MIDI), from the server** with `@julusian/midi` (RtMidi over the ALSA sequencer). Any class-compliant USB keyboard or controller; the first one found is used (`app/devices/music-keyboard/server/midi.ts`). MIDI keyboards do not describe themselves, so the Pi learns each one from what is played (`app/devices/music-keyboard/midi-profile.ts`): the key range and so its size, knobs (a control taking three or more values), buttons (only 0 and 127), pedals, drum pads (channel 10), pitch bend, aftertouch, program buttons and touch sensitivity. It also sends the MIDI identity request, which many keyboards answer with maker, model and firmware. Whether it makes sound is asked of the parent after a test chime. Profiles are kept per keyboard name in the Pi's database; the setup page's Music keyboard panel shows them and says how to teach it. In the cockpit a learnt knob sets the pressure dial, and so does a key, by its place across the keys learnt (C2 to C7 until an octave has been seen). In the preflight it plays a rising C major chime back to the keyboard, which only a keyboard with its own sound makes heard. The container reaches `/dev/snd/seq` through the `audio` group and a device rule for ALSA's major number. Not yet tried on the Pi; the family's keyboard model is not yet known.

**Phones, from the browser**: the [phone app](phone.md) over HTTPS on port 8443 with a home certificate authority, touch controls and the rear camera reading a colour on the phone.

**Pico WH panel**: MicroPython in [`app/devices/pico-panel/firmware/`](../app/devices/pico-panel/firmware/README.md), buttons, NeoPixels and an optional vibration motor, on a battery pack, over Wi-Fi to the server's WebSocket.

**Printer, over the home network**: the server prints with IPP Everywhere (IPP/2.0 over plain HTTP, port 631, written from RFC 8010 and RFC 8011 in `app/devices/paper/server/ipp.ts`), with no drivers and no new dependencies. A page is drawn in the browser (the director or a game) as an A4 PNG at 300 dpi and posted to `/paper/print`. The server reads the PNG (`app/devices/paper/server/png.ts`, Node's zlib) and sends PWG Raster (`app/devices/paper/server/pwg.ts`, PWG 5102.4), which every IPP Everywhere printer takes, at the resolution and colour type the printer asks for; a printer without it gets a one-page PDF. JPEG pages are still taken and sent as JPEG or wrapped in a PDF. The family's Brother HL-L2400DWE takes only PWG Raster at 600 dpi in 8-bit grey (and Apple's URF), which is why raster was added. The setup page's Printer panel finds it or takes a typed address and prints a test page with corner marks. Device status shows ready, busy, needs attention (out of paper, a jam, toner or ink low) or not answering, asked every 30 seconds. It takes no part in the preflight, so no round wastes paper. USB-only and HTTPS-only printers are not reached. Untested on the Pi and with any real printer.

**Scanner, over the home network**: the server scans with eSCL/AirScan (XML over HTTP, `app/devices/paper/server/escl.ts`), with no drivers and no new dependencies. A scan of the glass (A4 or the glass's size, 300 dpi when offered, JPEG) waits in memory until the parent keeps it (into the family's art as `scans/scan-N.jpg`) or discards it. The setup page's Scanner panel finds it or takes a typed address and scans a page. Device status shows its state like the printer's. It takes no part in the preflight. USB-only and HTTPS-only scanners are not reached. Untested on the Pi and with any real scanner.

Both are found by the Pi helper's `avahi-browse` (Bonjour: `_ipp._tcp` for printers, `_uscan._tcp` for scanners), keeping only resolved devices, or by a typed address, which must be a home address (`.local` or a private range). `avahi-browse` is installed by the deploy's `--setup`; without it the setup page says so instead of finding nothing.

**What is plugged in**: the server reads the Pi's USB list from `/sys/bus/usb/devices` (vendor and product ids, the names the device gives itself, its interface classes; never serial numbers) and matches it against the manifests (`app/devices/usb.ts`). A gamepad is recognised when the TV's browser reports the same ids. The setup page lists the rest as unknown, with a device report to share. Reading sysfs inside the container is untested on the Pi.

None of these has been tested with real hardware yet; record results in [the runbook](pi-setup.md). The family's other parts are listed in the ignored `.family` file.

## Decisions

- **DualSense and Stream Deck** (*user*). WebHID in the TV's Chromium for the DualSense (raw USB reports, pre-approved by Chromium policy, udev access on the Pi). The Stream Deck Mini is driven by the server with `@elgato-stream-deck/node` through USB passthrough into the container.
- **MIDI keyboard** (*user*). Read on the server with `@julusian/midi`, not Web MIDI in the TV, so it also works on the Mac. The Pi learns each keyboard from what is played (a profile per keyboard name in the database), because MIDI keyboards do not describe their keys or controls. The parent says after a test chime whether it makes sound. Capabilities stay as declared (`dial`) until a game uses more.
- **Printer and scanner** (*user*). Network standards written in our own code (IPP Everywhere to print, eSCL to scan), with no CUPS or SANE in the image and no new dependency. Devices are found through the Pi helper's Bonjour browse. A scan is kept only when the parent says so, as family art, and never sent to the cloud. The printer and scanner are separate devices everywhere.
- **Printing** (the model's choice). Pages are drawn at 300 dpi in the browser and sent as PNG, and the server writes PWG Raster at the printer's resolution and best colour type, or a PDF for printers without raster. The family's Brother HL-L2400DWE takes only PWG Raster and Apple's URF.
- **Capabilities.** Games ask for capabilities that devices declare (`app/devices/capabilities.ts`). The family's inventory of devices and places lives in the Pi's database and is shown on the setup page next to what is connected.
