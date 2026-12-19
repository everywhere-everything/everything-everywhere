# Credits

Who made what, and what we drew on. Add to this as work happens (see [ethics](ethics.md)): every new asset, every design that leans on an existing work, and every new dependency.

## The family

| What | Made by | Where it lives |
| --- | --- | --- |
| Player characters | Drawings by the children | `.local/family-art/` and the Pi's data folder, never committed or built into the image |
| Player 1 cutout | A cleaned trace of the child's drawing, produced by Codex image generation | `.local/family-art/sources/player-traced.png` |
| Platformer background | A family photo of the games cupboard, stylised locally by `tools/art/stylise-background.sh` | `.local/family-art/` |
| Voice takes (Begint, Springen, Vallen) | Recorded by the family | `.local/`, never committed |

Children are not named in this public file (see [ethics](ethics.md)).

## Inspiration and references

| Our work | Drew on | Taken | Left out |
| --- | --- | --- | --- |
| Platformer | The platform game genre, which the user asked for as "Mario-like" | Running, variable-height jumps, platforms, collectibles, a finish flag | All Nintendo characters, levels, sprites, sounds and music; level geometry is original |
| Picture-book style | A page from a Dutch children's book the family shared (title not recorded) | Loose ink lines, watercolour washes, paper colour, polka dots, thought clouds | The book's characters, compositions and the image itself; it is not stored in the repository or build |
| Platformer level 2 (vacuum cleaners that lift you, balls swinging from the ceiling) | A drawing by a child in the family, described by the user on 2026-12-19. The drawing is not stored in this repository | Two things: balls on long lines with rays round them, and blocks in the ground that blow air upwards | The drawing itself; the level's geometry, speeds and the way both are drawn are the model's (Claude) |
| Platformer level 3 (a swinging spiky ball and a small platform) | A third drawing by a child in the family, described by the user on 2026-12-19. The drawing is not stored in this repository | A ball with rays on a long line, a small platform, an arrow | The drawing itself; the level's geometry is the model's (Claude) |
| Platformer level 5 (a boss with a club, hearts and a strength bar) | A fourth drawing by a child in the family, described by the user on 2026-12-19. The drawing is not stored in this repository | A figure with a club, three hatched blocks | The drawing itself; the fight's rules, numbers and how it is drawn are the model's (Claude) |
| Platformer level 4 (a spiky ball, little men to avoid, vacuum cleaners that lift you) | A second drawing by a child in the family, described by the user on 2026-12-19. The drawing is not stored in this repository | Stick figures, a ball on a line with rays, blocks that blow air upwards, a long ledge | The drawing itself; the level's geometry, the men's pacing and how they are drawn are the model's (Claude) |
| Firefly Jar | An idea from the model (Claude) on 2026-10-12, made to use the DualSense and give the parent a director's role. No game was consulted. It resembles: bug-catching with a net (Animal Crossing and motion-control net mini-games), "Red light, green light" and Johann Sebastian Joust (the owl), Astro's Playroom (trigger resistance and rain-like trigger patter) and catching fireflies in a jar in real summers | The general mechanics, which are common ground | Any characters, art, sounds or level designs from those games |
| Director role | Tabletop games' game master, from [the vision](vision.md) | A parent shaping play live | |
| Storyteller | The game master of tabletop role-playing games, from [the vision](vision.md); the user asked for a dungeon master who runs the game | A narrator who plans chapters, reacts to play and is steered by the parent | Any published setting, character or adventure; the storyteller is told to invent its own and never use existing stories |
| Cockpit | The user's brief (a spacecraft cockpit, a pilot and a repairer in the back, malfunctions, the pilot giving feedback). The rules are the model's (Claude) design, 2026-10-12, with no game consulted. It resembles: Keep Talking and Nobody Explodes (one player sees the problem, the other fixes it, and they must talk; since decision 102 also a code read out and keyed in against a timer before something blows up, which was the user's rule), Spaceteam (shouting instructions between phones), bridge simulators such as Artemis (stations around a shared screen), the playground game "warmer, colder" (the pressure dial), and the general picture of space travel in children's books (rings to fly through, a ringed planet, asteroids, docking) | Asymmetric information and talking it through, which are common ground | Any rules text, manuals, puzzles, art, sounds or names from those games |
| Cockpit's Star map mode ([proposal](proposals/star-map.md)) | The user's brief (a printed star map, a pilot and a navigator, symbols, number ranges or a lookup table of junctions). The signs, gates, detours and layouts are the model's (Claude) design, 2026-10-18. It resembles: Keep Talking and Nobody Explodes (the answer only on printed paper held by another player), rally co-drivers' pace notes, orienteering and treasure maps, choose-your-own-adventure books (a choice at each fork) | A navigator calling the way from paper, which is common ground | Any manual text, puzzles, notation, art or names from those |
| Jamback | The user's brief (a music game where everything can be played, colours change the song, objects become sounds). The rules and sounds are the model's design (Claude), 2026-10-14, after looking at: Specdrums (colours as keys), the PO-33 K.O., Casio SK-1 and Keezy (playing everyday sounds), Imaginary Soundscape (pictures choosing sounds), DropMix (layers of a song, requests), Incredibox (members joining a loop), Chrome Music Lab and Blob Opera (music that always sounds right), Makey Makey and Nintendo Labo's Toy-Con Piano (household things as controls), Toshio Iwai's Electroplankton and Tenori-on (the loop as a moving picture) and Ableton Live (changes on the next bar). The four colours lean on common genres: house, disco, boom-bap and lo-fi with an 808. The row of things ("cup cup banana", the user's idea) resembles step sequencers such as the Roland TR-808's and tangible music tables such as the Reactable | Layering loops, launching on the bar, pentatonic scales, sidechain pumping, step sequencing, genre conventions such as four-to-the-floor, which are common ground | Every melody, chord voicing, pattern, sound and picture from those works; all chords, patterns and tunes are written or generated in our own code |
| Object recognition (cockpit "needs swapping" fault) | Google's MediaPipe Tasks Vision (`@mediapipe/tasks-vision`, Apache-2.0) and its EfficientDet-Lite0 object detector model, trained on the COCO dataset (CC BY 4.0), downloaded from Google's model storage on 2026-10-13 and served from the Pi (`app/pages/phone/public/models/`) | The library, its WebAssembly and the model file unchanged; the ten COCO labels the game uses | Any other labels, and any use of the model beyond the phone's browser |
| Website tagline, "Play with everything everywhere all at once" | Chosen by the user; it echoes the title of the film *Everything Everywhere All at Once* (A24, 2022) | The rhythm of a well-known phrase, as a nod | The film's name as a title, its imagery, characters and marks; trademark clearance is still open ([decisions](decisions.md), open decision 9) |
| Worlds and their motifs | The user's request that every game share the family's world; the four built-in worlds and the motifs (stars, leaves, bubbles, embers, confetti, snow) are the model's (Claude) design, 2026-10-13 | Common picture-book subjects | Any existing setting, franchise or artwork |
| Walkie-talkie idea ([ideas](ideas.md)) | The open-source AIOC cable, as a candidate part | Nothing yet | |

Broader research leads for the platform as a whole are in [prior art](research/prior-art.md).

## Public-domain works

None ship yet. Images found with the [NASA public-domain skill](../.agents/skills/nasa-public-domain/SKILL.md) are kept in the family's ignored art library, each with its rights record. Any that ship in a build or the repository get a row here: title, NASA id, link and credit line ("NASA" or "NASA/JPL-Caltech").

## Made in code

- Stream Deck key icons are drawn pixel by pixel in `app/server/src/deck-icons.ts`, including the cockpit's seats, horn and rocket.
- The cockpit's space scene, planets, asteroids, rings, spacecraft nose, dashboard cogs and gauge are drawn with Canvas in `app/pages/tv/games/cockpit/src/render.ts`, with the shared picture-book helpers in `app/shared/ink.ts`. The phone app uses emoji from the phone's own font for its buttons.
- Game scenery, characters other than the family's, the owl, fireflies and the jar are drawn with Canvas in each game's `render.ts`.
- The art director's looks (time-of-day washes, mist, snow, stars, drizzle, title cards) are drawn in code in `app/shared/look.ts`; the art director only picks among them, and never makes images.
- Sound effects and tunes are synthesised with Web Audio in each game's `sound.ts`; nothing is sampled.
- Jamback's song is synthesised with Tone.js in `app/pages/tv/games/jamback/src/engine.ts` (drums from noise and tuned membranes, saw, square, FM and plucked-string voices); its chords, drum patterns and bass lines are written by the model in `composer.ts` and its tunes are generated there from a seed. The jamback drum and band pictures are drawn with Canvas in `render.ts`.
- The printer's test page and the website's printer picture are drawn in code by the model (Claude), 2026-10-14 (`app/pages/director/src/paper-page.ts`, inline SVG in `website/src/App.vue`).
- The narrator's Dutch and English sentences (`app/shared/phrases.ts`) and the on-screen texts in both languages (`app/shared/i18n.ts`) are written for Machine Room (the model wrote the English and Dutch wording, not a named source); the sentences are spoken by ElevenLabs or Piper.
- The architecture diagram (`docs/assets/architecture.svg`, in the README and on the website) is hand-written SVG by the model (Claude), 2026-10-14, laid out to the user's brief; no template or existing diagram was used.
- Text uses URW Gothic as installed on the Pi (Debian's URW base35 fonts), with system fallbacks. No font files are bundled.

## Technical references

- **DualSense USB reports** (`app/shared/dualsense.ts`): written in our own code from the publicly documented layout. The model's knowledge of it comes from community reverse-engineering, such as the Linux kernel's `hid-playstation` driver, SDL's PS5 support and projects like `dualsensectl`. No code was copied. Byte layouts are still to be confirmed on a controller.
- **Stream Deck**: driven through Elgato's `@elgato-stream-deck` library (below).
- **Music keyboard**: read through `@julusian/midi` (below). The MIDI messages read (note on, control change) follow the public MIDI 1.0 specification; which control numbers count as knobs or pedals, how a control is told to be a knob or a button, and the short list of maker IDs for the identity reply (from the MIDI Association's public manufacturer ID list, as the model recalls it) are the model's choices.
- **Pi health**: Raspberry Pi firmware's `get_throttled` bits, as documented by Raspberry Pi.

## Software

The printer and scanner code is written from public specifications, without third-party code: PWG Raster (PWG 5102.4) for printers that take only raster, PNG (W3C PNG specification) to read the browser's pages, IPP's encoding and model (IETF RFC 8010 and RFC 8011), IPP Everywhere (PWG 5100.14), and the eSCL scan protocol as described by Mopria and Apple (AirScan). Device discovery uses the Pi's own Avahi (`avahi-browse`, from Debian's `avahi-utils`, LGPL-2.1), run by the Pi helper outside the container.

Shipped in the server's Docker image (`yarn install --production`):

| Package | Version | Licence |
| --- | --- | --- |
| @elgato-stream-deck/node, core, node-lib | 7.8.0 | MIT |
| node-hid | 3.4.0 | MIT or X11 |
| better-sqlite3 | 13.0.3 | MIT; bundles SQLite (public domain) |
| @julusian/midi | 3.8.1 | MIT; bundles RtMidi by Gary P. Scavone (MIT-style) |
| node-addon-api (for @julusian/midi) | 6.1.0 | MIT |
| node-addon-api | 8.9.2 | MIT |
| jpeg-js | 0.4.4 | BSD-3-Clause |
| eventemitter3 | 5.0.4 | MIT |
| tslib | 2.8.1 | 0BSD |
| p-queue, p-timeout, p-finally | 6.6.2, 3.2.0, 1.0.0 | MIT |
| pkg-prebuilds | 1.1.0 | MIT |

Bundled into the built pages or server: Vue 3.5.43 (MIT), Tone.js 15.1.22 (MIT, by Yotam Mann) with standardized-audio-context 25.3.77 (MIT), ws 8.22.0 (MIT), @anthropic-ai/sdk 0.129.0 (MIT), openai 7.25.0 (Apache-2.0), qrcode-generator 2.0.4 (MIT, by Kazuhiko Arase; "QR Code" is a registered trademark of DENSO WAVE), Three.js 0.180.0 (MIT, by the three.js authors) for the cockpit's 3D view, js-aruco2 2.0.0 (MIT, by Damiano Falcioni and Juan Mellado, a port of ArUco by Rafael Muñoz Salinas, BSD; it carries notices from ArUco and OpenCV, BSD) for Madscan's anchor cards. Build tools: Vite 8.3.4 and @vitejs/plugin-vue 6.0.10 (MIT), Node.js.

Built into the Docker image for voice (downloads pinned and checked in `app/docker/Dockerfile`):

| Component | Version | Licence |
| --- | --- | --- |
| Piper (rhasspy/piper), speech | 2023.11.14-2, linux-aarch64 | MIT; bundles espeak-ng (GPL-3.0) and ONNX Runtime (MIT) |
| Piper voice `nl_NL-alex-medium` | rhasspy/piper-voices `c10ece1` | CC0 (dataset), per its model card |
| Piper voice `en_GB-alba-medium` (the English narrator; chosen by the agent, decision 69) | rhasspy/piper-voices `c10ece1` | CC BY 4.0 (dataset: University of Edinburgh, Centre for Speech Technology Research, "Alba"), per its model card; credit required |
| whisper.cpp (ggml-org), speech recognition | v1.9.4 | MIT |
| Whisper `ggml-base-q5_1` model (OpenAI Whisper, converted by ggerganov) | whisper.cpp models `5359861` | MIT |

Services, not distributed: ElevenLabs (text to speech, fixed sentences only), Spotify Web API (music on the WiiM Pro), the Anthropic API (Claude) and the OpenAI API (the gamekeeper).

Runtime platform, not distributed by this repository: MicroPython on the Pico (MIT), OpenSSL for the home certificate, the `node:26.11.1-trixie-slim` image (Node.js, MIT; Debian packages under their own licences), Raspberry Pi OS, Chromium, labwc, kanshi, Docker (`docker.io`).

## Made with

Code, docs and designs were written with OpenAI Codex and Anthropic Claude, directed and reviewed by the family.
