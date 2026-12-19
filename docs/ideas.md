# Ideas

Possibilities the family has raised, not yet planned or decided. Each needs the user's go-ahead (and their tech choices) before work starts.

## Game characters talking over the kids' walkie-talkies

Raised 2026-10-12. The kids have Alecto walkie-talkies (model not yet known). The Pi would speak to them, and perhaps listen, while they play around the house: physical-first play the TV only supports.

- Alecto walkie-talkies are PMR446 (licence-free, 446 MHz). The Pi must not transmit itself: a radio module or SDR on PMR446 is not type-approved, so it would be illegal. The Pi talks *through* a second, legal PMR446 handheld tuned to the kids' channel and privacy code (CTCSS).
- Most kids' Alecto models have no headset socket. A PMR446 handheld with a Kenwood-style 2-pin socket (Retevis makes some; check the exact model is sold as PMR446 in the EU) is easier to wire up.
- Interface: USB sound card into the radio's microphone input, and push-to-talk through a GPIO pin with an optocoupler or relay, or the radio's VOX (simpler, but clips the first syllable). The open-source AIOC ("All-In-One-Cable") plugs into a Kenwood socket and appears as a USB sound card with a push-to-talk control; availability and compatibility are unverified.
- Software: key push-to-talk, wait about 300 ms, play the audio, release. A hard transmit time limit, so a bug can never jam the channel. A "say this on the radio" button belongs in the [director](director.md).
- Listening to the kids (radio speaker output into the sound card input) captures children's voices: process live, never record or store by default (AGENTS.md rule 7).
- PMR446 is not private: anyone nearby on the channel hears everything, and privacy codes only filter what your own radios play. A handheld left at the Pi as a fixed station is common but a grey area in the rules; never add antennas or power.
- Nothing above is tested. Next: the Alecto model number, and whether the user wants talking to the kids only or two-way.

## The Pi's own sounds on the WiiM Pro

Raised 2026-10-12. Music on the WiiM is built: the Pi plays the family's kept songs over Spotify Connect ([music](music.md)). What is still an idea is playing the Pi's own sounds there.

- Spotify Connect only lets the Pi say what Spotify should play, so it cannot send its own audio that way.
- To play the Pi's own audio (game sounds, the family's voice takes, generated narration), the WiiM also accepts AirPlay 2, Google Cast and UPnP/DLNA, and has a documented HTTP API (`httpapi.asp?command=setPlayerCmd:play:<url>`) that plays a URL. The Pi would serve the audio file over HTTP and ask the WiiM to play it. Simplest of the options; untested on this unit.
- Streams to the WiiM arrive a second or more late, so it suits narration and ambience; quick game sounds stay on the TV. Playing a file would also interrupt the Spotify music, which would then need resuming.
- Next, if wanted: the WiiM's address and firmware, and one test of the HTTP API with a file served by the Pi.

## Nintendo Switch controllers

Raised 2026-10-13 ("we don't have one, but useful to know"). Nothing tested; there is no Switch in the house.

- **Joy-Cons and the Pro Controller** pair with Linux over Bluetooth (the kernel's `hid-nintendo` driver), and Chromium shows them to the games as ordinary gamepads. In the inventory they are the "Other gamepad" kind: steer, press, and pick a colour with the face buttons. Two Joy-Cons held sideways could be two players' controllers, which suits the cockpit and the platformer.
- **What would not come through:** motion, HD Rumble and the right Joy-Con's IR camera. The browser's Gamepad API does not expose them, so swinging a Joy-Con like a net in Firefly Jar would not work the way the DualSense does. Reaching them would need a small helper on the Pi that reads the controller directly: a separate decision.
- **The console itself** cannot run Machine Room or show its pages: the system is closed and has no usable browser.
- Next, if the family gets one: pair a Joy-Con with the Pi, check it in the TV's `?` diagnostics, and add a manifest if it behaves differently from other gamepads.

## Other machines than the Raspberry Pi

Raised 2026-10-13. Machine Room has two halves, and the Pi does both today: the **server** (Node in Docker: session, database, voice) and the **TV screen** (Chromium in kiosk mode on `/tv/`, with the controllers plugged into that machine). Anything that does both can stand in for the Pi, and the halves can run on different machines. Nothing below is tested except the Mac.

| Option | What it takes | Notes |
| --- | --- | --- |
| Other 64-bit ARM Linux boards (Raspberry Pi 4, Orange Pi 5, Radxa Rock 5) | Little or no change: the image is already built for 64-bit ARM | A Pi 4 is slower, mostly for speech recognition |
| The family's Mac | Already runs the whole thing in Docker (`machine-room-local`) | Chrome full-screen on an HDMI TV makes it the screen too, with the controllers plugged into the Mac |
| Intel or AMD mini PCs (such as a fanless N100), an old laptop, a Linux desktop | A second image build for 64-bit Intel: the Dockerfile pins only the ARM downloads of Piper and whisper | Often faster than a Pi and better cooled; the likeliest alternative worth adding |
| A smart TV, Google TV or Fire TV box, tablet or other laptop, as the screen only | The server runs elsewhere; the device opens `/tv/` | Controllers must connect to that device; the DualSense's extras need Chromium (WebHID), so most TV browsers get basic gamepads or none |
| Apple TV, Chromecast without Google TV, game consoles | Not possible | No browser, or a browser that cannot use controllers this way, and none can run the server |

Parts that are Pi-specific and would drop out quietly elsewhere: the temperature and power readings in Device status, the Pi helper (restart the TV, reboot, shut down), the kiosk set-up and the deploy scripts. The games and the director do not depend on them. With another machine, "only the Pi and the TV are required" would read "a Linux machine and a screen".

Next, if wanted: an Intel build of the image (Piper and whisper downloads for 64-bit Intel, pinned by checksum like the ARM ones), tried on a mini PC.

## The Zwift Ride bike as a controller

Raised 2026-10-13. The family has a Zwift Ride frame with a Zwift Cog (a smart trainer). Nothing tested; no cycling or Bluetooth Low Energy input exists in the code yet.

- **Likely to work:** a smart trainer normally broadcasts power, cadence and speed over Bluetooth using the standard Fitness Machine Service (FTMS) and Cycling Power profiles, which Chromium can read with Web Bluetooth. FTMS can also set resistance, so a game could make a hill or a headwind feel heavier. Not yet confirmed for this bike.
- **Uncertain:** the Ride's handlebar buttons and steering use Zwift's own Bluetooth protocol rather than a standard one, so they are probably not usable at first.
- **Connection limits:** bikes allow only a few simultaneous Bluetooth connections (Apple TV's limit is two). If Zwift or a phone app is connected, the Pi may be refused, so Zwift would have to be closed while playing. The Ride's own limit is not confirmed.
- **ANT+** cannot be read by a browser; it would have to be Bluetooth. The Pi 5 shares one radio between Bluetooth and 2.4 GHz Wi-Fi; cadence data is low rate, so this matters little.
- **Fit with the platform:** a "pedal power" capability in `app/devices/capabilities.ts` that the binding solver can cast, for example to fly the cockpit ship, charge a lantern or power Firefly Jar. Cycling data stays on the Pi like other family data.
- Next, if wanted: a small Web Bluetooth page that shows live power, cadence and speed from the bike, tried on the Mac first, then on the Pi's Chromium. Sources: [DC Rainmaker on Zwift Play's protocol](https://dcrainmaker.com/2023/06/controller-review-surprisingly.html), [Zwift Insider on the Apple TV connection limit](https://zwiftinsider.com/apple-tv-connection-limit).

## More ways to set the cockpit's pressure

Raised 2026-10-13, after the user liked the pressure dial. Today the repairer turns a phone slider, tilts the phone, squeezes a DualSense's L2 or turns a learnt knob on the music keyboard until the needle sits in the green zone for a second, while the pilot says "more, less, stop". Each idea below is another way to move the same needle, so a fault can ask for a different movement. None is built.

- **Blow or hum into the phone:** the needle follows how loud the microphone hears. Only a loudness number is read, never a recording or any speech, in line with the rule on children's voices. Needs the secure address and the microphone permission, as the camera does.
- **A real knob and a servo gauge on the Pico panel:** a potentiometer on the panel sets the dial, and a micro servo shows the needle's position as a physical gauge the pilot can see. Needs a servo and a potentiometer wired to the Pico, so a hardware decision.
- **Hold to charge:** hold a button or a Stream Deck key for a set time, so the needle rises while it is held and falls when it is let go. Overshooting costs nothing, as in the cockpit.
- **Shake to a rhythm:** shake the phone at the pace the pilot claps, with the needle showing how close the pace is.
- **Cover the lens or shine a torch:** the needle follows the brightness the camera sees, for a "cool it down" or "warm it up" job. Only an average brightness is read.
- Where they would fit: a new fault kind per idea, or a second way to fix the pressure fault. The binding solver in `app/devices/binding.ts` would cast them by capability (microphone level, a physical knob), so a kit without one leaves that fault out, as a kit without a camera leaves out worn parts.
- Next, if wanted: pick one. The microphone is the cheapest, since the phone app already has the permissions flow and the TV already shows a gauge.

## More uses for the music keyboard

Raised 2026-10-14, when the family's MIDI keyboard was added. Built so far: the cockpit's pressure dial, the preflight chime, and learning what each keyboard has. These are ideas the model suggested; none is built.

- **Velocity as strength:** in the platformer a soft touch tiptoes and a hard strike leaps.
- **Musical locks:** the TV (or the keyboard itself, if it has sound) plays three or four notes and the children play them back to open a door.
- **A jammed frequency:** a new cockpit fault where the repairer finds a tone by playing up and down, with the pilot saying "higher, lower".
- **Fireflies from keys:** in Firefly Jar each key releases a firefly; low keys make big slow ones, high keys small quick ones.
- **The parent's sound-effect board:** the low octave is thunder and wind, the high octave birds and the owl, and velocity sets the volume.
- **A duet or a tug of war:** two children on one keyboard, left half against right half.
- **Colour stickers:** four white keys with coloured stickers become a colour picker for the cockpit's repairs.
- **The sustain pedal** as a brake or a boost.
- What it needs: the Pi now learns each keyboard's size, knobs, pads, pedals, touch sensitivity and whether it makes sound, so a game can check what is there. Most of these ideas would add capabilities such as playing a pitch or striking with force to `app/devices/capabilities.ts`; capabilities stay as declared until a game uses them.

## More devices to support

Raised 2026-10-14, while MIDI support was being built. These are ideas the model suggested; none is built or tested, and the family owns none of them as far as the docs say. Each would be optional, like every device.

- **Smart lights (a WLED LED strip, or Philips Hue):** the first device that lights the room itself. The room glows red while a cockpit fault is open, takes the world's accent colour in the preflight and dims when a round ends. WLED takes a JSON request over Wi-Fi and Hue has a local REST API, so the server can drive either without a native library.
- **Buzz! quiz buzzers (PS2/PS3, USB):** four handsets on one dongle, each with a big red button that lights up and four coloured buttons. They are ordinary HID devices, so the server could read them with `node-hid` as it does the Stream Deck. They suit team rounds, "first to answer" moments, and the parent lighting one child's buzzer to pick them. Cheap second-hand.
- **NFC tags and a reader:** a USB reader (such as the ACR122U) on the server, or a PN532 board on the Pico panel. Stickers on toys, cards or the children's drawings make tapping one a key, a spare part or a spell. It could do the cockpit's "needs swapping" job without a camera, which keeps pictures out of it entirely.
- **LEGO Powered Up hubs (Bluetooth):** output to the physical world, the game moving the family's own LEGO model: a door that opens when a level is cleared, a ship that spins up on launch. The `node-poweredup` library talks to the hubs from Node. The Pi 5 shares one radio between Bluetooth and 2.4 GHz Wi-Fi (see [hardware](hardware.md)), and a motor near small children needs the same safety thought as the Pico's circuits.
- **A dance mat or USB foot pedals:** whole-body input, stamping to jump in the platformer or two children sharing one mat. Most USB dance mats appear as ordinary gamepads, so the "Other gamepad" kind may already work; the cheapest of these to try.
- **A thermal receipt printer (USB or Bluetooth):** paper the children can hold, such as a treasure map, a clue, the repairer's parts list or a pilot's licence at the end of a round. Cheap printers that speak ESC/POS are easy to drive from Node.
- **A Wii Balance Board and Wii Remote:** lean on the board to steer the cockpit; the Remote's motion and pointer suit Firefly Jar. Linux reads both with its `hid-wiimote` driver, but the browser cannot, so the server would read them.
- **A BBC micro:bit:** buttons, motion, a compass and a 5×5 grid of lights, and micro:bits can radio each other. Children could program their own controller for a game. It connects over USB or Bluetooth.
- **Zigbee sensors through a USB dongle and Zigbee2MQTT:** one cheap dongle brings door and drawer sensors, motion and vibration sensors and wireless buttons. Opening the real cupboard finds the spare part, a button hidden in another room starts a quest: the house becomes part of the game.
- **A drawing tablet (Wacom, XP-Pen):** the children draw straight into the game with pressure, or trace a sigil to cast a spell. The browser reads the pen and its pressure without extra drivers; it fits the family's drawings.
- **A smart plug with a local API (Shelly):** switches an ordinary fan or bubble machine, so there is wind when the ship flies fast and bubbles when a level is won. Shelly plugs take simple requests over Wi-Fi. Anything on mains near children needs a safety decision.
- **A Bluetooth kitchen scale:** weighing becomes a puzzle ("load exactly 300 grams of cargo" with toys from the room). Many scales send their readings over Bluetooth, but the protocols differ by make.
- **A Sphero or another small Bluetooth robot:** the game drives a robot across the floor, fleeing in a chase or searching for a lost firefly. Sphero's protocol has been worked out by others, and open libraries exist.
- **An old telephone handset:** a phone in the hall rings and a character gives a private clue to whoever picks up. It needs a USB sound card for the handset, and a hook switch and bell wired to the Pico. A physical form of the headphones idea in [hardware](hardware.md).
- **A projector as a second screen:** the floor or a wall beside the TV, with lava to jump over or stars across the ceiling during flight. It is another browser page like `/tv/`, so mostly a display question.
- **A Rock Band drum kit or Guitar Hero guitar:** toy instruments to hit and strum without playing real notes. A drum roll fires the cockpit's engines, the guitar's strum bar jumps in the platformer. Most appear as ordinary gamepads through a USB dongle, so the "Other gamepad" kind may already work.
- **Old TV remotes, through an infrared receiver on the Pico:** every house has spare remotes, and each child could have one as their own controller with many buttons. A cheap infrared receiver on the Pico decodes them and sends the presses over the panel's WebSocket. Each remote's codes would be learnt once, as the Pi learns each music keyboard.
- **A racing wheel with pedals (such as the Logitech G29):** a real wheel and accelerator for the pilot. Steering and pedals come through the Gamepad API; force feedback, such as the wheel shuddering while a fault is open, would need the server to talk to the wheel directly.
- **A bass shaker under the sofa:** a tactile transducer on the frame, driven by a small amplifier, turns low sounds into rumble the family feels: engines on take-off, a thud when an asteroid hits. It plays ordinary audio from the Pi, so it needs a second sound output rather than new device code.
- **E-ink badges for each child (Bluetooth price-tag displays):** a small screen on a lanyard showing a role ("Pilot", "Repairer"), a secret word or a team colour. E-ink keeps its picture without power. Cheap shelf labels can be reflashed with open-source firmware, but which models work changes often.
- Some of these sense the children (the scale, the Zigbee motion sensors), and the same privacy rules as the camera apply: only what the game needs, kept on the Pi.
- Next, if wanted: pick one. The dance mat needs no code to try; the lights are the smallest new device kind.

## The family's printer and scanner

Raised 2026-10-14, after the user chose printed anchor cards for Madscan (then called the hunt) ("printed things ftw"). The printer and scanner themselves are now devices (set-up, test page, scanning into the family's art); the uses below are the model's ideas and none is built. The make and model are not yet known.

- **Print, draw, scan:** printed sheets with a frame and corner marks that the children draw on, then scan. The marks let the Pi find each box exactly, so reading the sheet is deterministic. A flat scan has even light and no camera angle, which removes most of the risk in [Draw the World](game-modes/draw-the-world.md).
  - **Character sheets:** draw your pilot, your creature or your platformer hero inside the frame; the scan is cut out along it and joins the family's art.
  - **Level sheets:** draw platforms, ladders and diamonds in a grid; thick lines become platforms in the platformer.
  - **Song sheets:** a printed Jamback grid, eight steps by the six members; colour in a box to make it play. The phone camera could read the sheet too.
- **Card decks with codes:** printed cards, each with a picture and a code like the anchor cards. Instrument cards for Jamback (show the bass card to bring in the bass, as in DropMix), part cards for the cockpit, spell or key cards for the storyteller's chapters. The children can colour, sort and swap them. The same code reader as Madscan's anchors.
- **Manuals and secrets on paper:** a printed repair manual for the cockpit, as in Keep Talking and Nobody Explodes, written for the active world, so the repairer reads paper instead of a screen. Printed maps of the family's places with the world's names on them (the sofa is the Bridge).
- **The story so far, as a book:** at the end of a campaign, print the chapters with the children's drawings as a booklet. Kept at home, never shared (rules 7 and 8).
- **Real things, scanned:** leaves, fabric, wrapping paper and drawings of patterns become textures for a world's scenery and motif. Flat things such as a leaf or a key become virtual things for Madscan.
- **Labels for the kit:** seat signs (Pilot, Repairer), role cards for swapping, and labels for the Pico panel's buttons.
- **Privacy:** scans of drawings are family art and stay in the Pi's data folder. They are not sent to any cloud service unless a parent chooses to (rule 7). A scan can catch anything on the glass, so the director shows it before it is kept.

## Open questions

- What should the parent's private controls feel like during live play (voice, phone, Stream Deck, discreet cues)?
- What deeper emotional role should parent participation fulfil?
- What minimum AI and cloud functionality is acceptable, and what must work offline?
- What data retention and cloud processing consent model is appropriate for families?
- Trademark, game-title and domain clearance for Machine Room. The tagline "Play with everything everywhere all at once" echoes a film title.
- Where the public repository lives, and whether to publish a shared image.
- A separate coding agent for the [Workshop](workshop.md), and Draw the World as a game mode ([spec](game-modes/draw-the-world.md)).
- Whether a curated NASA art library is a platform concern (shipped and shared) or a family one (each household builds its own). For now it is per family.
