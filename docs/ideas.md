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
