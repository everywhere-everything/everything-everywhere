# Jamback

Status: **Jam mode built, first version**, plays on the Pi's TV, not yet tried with the family. The design and what comes next are in the [proposal](../proposals/jamback.md).

A song the room plays together. The TV plays a looping four-bar song; the family switches members of the band on and off, changes its colour and part, and brings in things. Every change is heard from the next bar, and every pitched note stays in the song's scale, so nothing sounds wrong.

## The band

Six members, matching the Stream Deck Mini's six keys: **beat**, **bass**, **chords**, **tune**, and two **things**. A round starts with only the beat. Each thing sounds as its kind: ring, thump, snap, bounce or boing (mystery). A single thing shown or chosen plays once straight away, then its own rhythm in the first empty thing slot; with both full the oldest leaves.

## A row of things ("cup cup banana")

A thing slot holds a row: things lined up in front of a phone's camera play left to right, one per eighth note, and loop. A gap wider than the things either side is a rest; a row has at most eight steps. A row of three slides across the bar lines and comes round every three bars. The phone by the left seat plays its row as Thing 1, the one by the right seat as Thing 2. The phone sends a row once it has read the same one for about a second, so the children can rearrange things while the song plays; the TV draws the row beside its slot with the playing step lit.

How things sound: cups, bowls, bottles, glasses, vases, spoons and forks ring; teddy bears and bags thump; books, laptops, remotes, phones, keyboards, mice, scissors and clocks snap; fruit, vegetables, doughnuts and balls bounce; anything else the detector names is a mystery. People, pets and furniture are left out.

## Colours

| Colour | Song | Tempo |
| --- | --- | --- |
| Red | Fast and loud: four to the floor, off-beat bass, supersaw stabs, an arpeggio, in F minor | 124 |
| Yellow | Bright and bouncy: disco drums, funky square bass, plucked chords, a hook, in C major | 112 |
| Green | Woody and swinging: boom-bap with a heavy shuffle, shakers, marimba, in D dorian | 94 |
| Blue | Slow and dreamy: half-time drums with rolling hats, a sliding 808, soft keys and a bell, in A minor | 76 |

A new colour or part is announced by a rising sweep to the bar line. The **chorus** opens with a crash, adds open hats and doubles the tune an octave up; the **break** drops the kick and bass, holds the chords and closes the sound down, with a snare build every fourth bar. The kick pumps the rest of the band (sidechain), more in red than in green.

## Playing it

- **TV keys:** Enter starts, M mutes, 1–4 colours, Q W E R T Y switch the members, A S D F G bring in a ring, thump, snap, bounce or boing, Z X C verse, chorus, break.
- **Phones:** "Show a colour" changes the song's colour with the camera; "Line things up" plays a row. Only the colour's name, or the kinds of sound in their order, leave the phone.
- **Director:** the Live panel has the colour, the part, a button per member, buttons to bring in or let go of things, and a row builder for when no phone reads one.
- **Stream Deck:** while the song plays, each key is one member in the song's colour; press to switch it. Waiting, it offers Start and the next game.

Not yet: the music keyboard, the DualSense, the Pico panel, real sounds of things, Requests mode, the creature.

## Code

`app/games/jamback/tv/src/`: `composer.ts` (the notes of each bar, pure and seeded), `engine.ts` (Tone.js instruments, effects and the bar clock), `render.ts` (the drum and the band), `controls.ts` (keys), `main.ts`. The phone's row reading: `app/games/jamback/phone/row.ts` and `RowScan.vue`; its screen `JambackScreen.vue` beside them. Shared state and its rules: `app/games/jamback/jamback.ts`; commands in `app/shared/protocol.ts`.

## On the Pi

Chromium renders the song on one audio thread, and the Pi 5 does that about ten times slower than a recent Mac. First tried on the Pi on 2026-10-14, the song was silent: at 48 kHz, with a 3.2 s convolution reverb and a chorus on the chords, the audio clock ran at 0.81 of real time with only the beat and 0.64 with the whole band, so the device starved (Chromium logged "The AudioContext encountered an error from the audio device or the WebAudio renderer"). The song now runs in its own 32 kHz context with a 1.8 s reverb and no chorus; in headless Chromium on the Pi, beside the kiosk, the clock kept real time (1.02) with the whole band. Heard on the TV through the kiosk the same day.

What costs most, measured offline on the Mac at 48 kHz: the shared effects while nothing plays (about 9% of a core, half of it the reverb, which keeps processing even when silent), then the chords (6 to 11% depending on the colour, green's marimba the most). Instruments that are not playing cost almost nothing. A new instrument or effect should be checked on the Pi: watch `AudioContext.currentTime` against the wall clock through the kiosk's debugging port ([runbook](../pi-setup.md)); below 1.0 the TV goes quiet.

## Decisions

- **Name and scope** (*user*). First called Music Box, renamed Jamback the same day, in Dutch too. The game id and paths are `jamback`. Jam mode was built first, to test.
- **Audio** (the model's choice, open to revisit). Tone.js 15.1.22 (MIT, bundled into the TV page) over plain Web Audio for its synthesisers, effects and timing, and our own deterministic composer over generative models. Magenta.js has had no release since 2022, Strudel is AGPL, and model-generated audio is too heavy for the Pi and cannot be steered bar by bar. The song is synthesised in code on the TV, because a Spotify speaker is a second or more late.
- **The band.** Six members (beat, bass, chords, tune, two things) to match the Stream Deck, and four colours that set the song's key and mood (red fast and loud in F minor, yellow bright and bouncy in C, green woody and swinging in D dorian, blue slow and dreamy in A minor).
- **A row of things** (*user*). A thing slot holds a row, and one thing is a row of one. Rows have up to eight steps, left to right, one per eighth note. The object-to-sound families are the model's choice.
- **Not decided.** Recording real sounds. Not yet tried on a real phone or the Pi.
