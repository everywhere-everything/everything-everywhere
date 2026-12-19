# Jamback: a music game where everything can be played

Status: **the storyteller and game designer mentioned below were removed.** Earlier status: **proposed**, for the user to review. Written by the model (Claude) on 2026-10-14 at the user's request: a new game around music that uses every device, where the phone camera's colour changes the song and a recognised object becomes a sound. The user named it Music Box, then renamed it Jamback the same day. The rules and the mappings are the model's design. **Jam mode is built** (step 1 below, [spec](../game-modes/jamback.md)); the rest is proposed. Open questions are at the end.

## Experience goal

One child runs to the kitchen for a saucepan because the song needs a drum, another holds a red jumper up to the phone and the whole song turns quick and loud, and the parent stamps the pedal for the chorus while everyone shouts the count-in.

## Prior art and what to take from it

| Work | What it does | Take | Leave |
| --- | --- | --- | --- |
| Specdrums (Sphero, 2017) | A ring with a colour sensor: tap any coloured surface and the app plays the sound set for that colour; clothes and sticky notes become keys | Any coloured thing in the room is an input; colours are a vocabulary children already have | The rings, its sound packs |
| PO-33 K.O. (Teenage Engineering), Casio SK-1 (1985), Keezy | Tiny samplers: record a mug or a voice through the microphone, then play it across the keys or on a step sequencer | Record a real thing, then play it pitched on the keyboard and in a loop | Their sounds, layouts and looks |
| Imaginary Soundscape (Qosmo, 2017) | A model picks environmental sounds to match a picture | What is seen chooses what is heard | Cloud retrieval of other people's recordings (ethics, privacy) |
| DropMix (Harmonix, 2017) | Cards on an NFC board swap the layers of a song; a party mode asks players for "something red" or "a bass" | Requests that send players looking; one thing placed is one layer of the song | Licensed songs, cards, scoring |
| Incredibox | Drag a sound onto a performer; each performer loops; certain combinations unlock a bonus | One object is one performer; combinations are rewarded | Art, beatbox sounds, characters |
| Chrome Music Lab (Kandinsky, Song Maker), Blob Opera | Drawing and dragging make music that always sounds right | Pentatonic scales and quantising so no input sounds wrong | Their visuals |
| Makey Makey, Nintendo Labo Toy-Con Piano | Bananas as keys; cardboard tokens slotted into a piano change its instrument | A physical token changes the instrument; household things become controllers | Hardware and cardboard designs |
| Toshio Iwai (Electroplankton, Tenori-on) | Light and sound toys where the picture is the sequencer | Show the loop as something moving that a child can read from the sofa | Art, sounds |
| Ableton Live, any looper | Changes are launched on the next bar | Every change waits for the next bar, so it always lands in time | Everything else |

All of these are common ground as mechanics. Every sound in the game is synthesised in code or recorded by the family in the room (see [ethics](../ethics.md)).

## The game

### The song

The TV plays a looping four-bar song in the browser (Web Audio), never through Spotify: the WiiM is a second or more late ([ideas](../ideas.md)) and Spotify's songs cannot be changed while they play. The song has **six slots**, matching the Stream Deck Mini's six keys:

| Slot | Plays | Starts as |
| --- | --- | --- |
| Beat | Kick and snare pattern | A soft synthesised beat, so the room never starts in silence |
| Bass | Root notes of the chords | Empty |
| Chords | A pad or plucked chords | Empty |
| Tune | A short melody | Empty |
| Thing 1, Thing 2 | Sounds from the room | Empty |

Every change waits for the next bar. Every pitched sound is held to the song's scale (pentatonic by default), so nothing a child does sounds wrong.

### Colour: the mood of the song (phone camera)

The phone's colour screen (already built, `app/pages/phone/src/colour.ts`) names red, yellow, green, blue or none. A colour held steady for about a second changes the song at the next bar, with a sweep so the room hears it coming:

| Colour | Song |
| --- | --- |
| Red | Quicker, louder, drums busier, distortion |
| Yellow | Bright and bouncy, plucked sounds, major |
| Green | Woody: marimba and shakers, swung |
| Blue | Slow, deep and dreamy, long echo, the minor pentatonic |

The TV's scene, the DualSense light bar, the Pico NeoPixels and the Stream Deck backgrounds take the colour too. The model's suggestion for later: the camera's average brightness as a filter (cover the lens and the song goes muffled, shine a torch and it opens), which needs no new permission.

### Objects: the thing becomes a sound (phone camera, then microphone)

The phone's object screen (already built, MediaPipe EfficientDet-Lite0 on the phone) recognises a thing. What happens next is the biggest open question (see below). The proposal is two layers:

1. **Its family of sound, always.** Each recognised object belongs to a family that decides which slot it plays in and how: hard things you drink or eat from (cup, bowl, bottle, spoon) ring and go in the tune; soft things (teddy bear, pillow) thump as the bass drum; things with pages or a lid (book, laptop) are snares and claps; fruit (banana, apple, orange) bounce as plucked notes; anything else is a "mystery thing" with its own odd sound. An unrecognised object still plays: recognition only labels it. The family sounds are synthesised in code.
2. **Its real sound, if the parent allows it.** After the object is recognised, the phone says "Tap it!" and listens for one short, sharp sound. It keeps that sound only (from just before the hit to at most 0.6 seconds), trims and fades it, and sends it to the TV, where it replaces the synthesised voice in that object's slot. The music keyboard then plays it up and down the keys, as on a sampler. Without a microphone, or with recording off, layer 1 plays.

The TV shows each slot's thing as its icon with the shape of its sound, so "the cup" is a character in the band.

### A row of things: "cup cup banana" (sequencer)

The user's request (2026-10-14): players order objects in front of the camera, and the order is the rhythm. The model's design:

- **Left to right is the rhythm.** Things set out in a line in front of the phone's camera play one per eighth note, from left to right, and loop. The detector already gives each thing a box; the row is the boxes sorted by their middle. "Cup cup banana" plays ring, ring, bounce, ring, ring, bounce...
- **A gap is a rest.** A space wider than about one thing between two things counts as a silent step, so "cup, gap, cup, banana" has a hole in it.
- **Any length loops.** Four or eight steps fit the bar. Three steps against the four beats make a three-over-four cross-rhythm that slides against the beat and comes round again every three bars. At most eight steps, gaps included.
- **Rearrange to remix.** A row counts once the camera has read the same row for about a second (as the phone already waits for a steady object), so a hand reaching in does not change it. Swapping the banana and a cup changes the beat from the next bar.
- **Each thing sounds as its kind.** The same kind of thing always sounds the same, so the row sounds like it reads. Later, height could set the pitch: lift the banana and it plays higher, within the scale.
- **Where it plays.** What a thing slot holds becomes a row. One thing shown close up is a row of one and plays its own rhythm, as now. Two or more side by side play as a sequence. A second phone, or the same phone again, fills the other thing slot, for two rows against each other.
- **What the children see.** The phone shows the row as it reads it ("cup · cup · banana"), so they know what the camera sees. The TV draws the row inside its slot, with each step lighting as it plays.
- **Fallbacks.** Without a phone, the parent sets the row on the director, and the TV's keys add steps.
- **Privacy** is unchanged: only the things' names and their order leave the phone.
- **Risks.** EfficientDet-Lite0 is a small model, and several small things far from the lens will be missed or misnamed more often than one thing held close. It currently returns at most five things per frame (`ObjectScan.vue`), and a row needs up to eight. It is untested; the play test should find how many things it reads reliably, and from how far. A stand that holds the phone at the end of the table, looking along it, would help.

It resembles step sequencers (the Roland TR-808's row of steps, Tenori-on), tangible music tables such as the Reactable, and tapping out "we will rock you" patterns with cups. Mechanics only; no patterns or sounds are taken.

### Everything can be played

Each device is used for what only it can do (non-negotiable 5). All are optional; the smallest kit is below.

| Device | What it plays |
| --- | --- |
| Phone | Camera: colour and objects. Microphone: real sounds of things (if allowed). Tilt: bend the tune up and down. Touch: big pads for the two Things |
| Music keyboard | The newest thing across the keys (a cup played in a melody), velocity as loudness; drum pads trigger the slots; sustain pedal holds a chord as a drone; a learnt knob sets the echo. A keyboard with its own sound also plays the bass line back to itself |
| DualSense | Gyro tilt sweeps a filter ("wah"); the touchpad is a slide (left to right pitch, up and down echo); L2 swells the volume, with trigger resistance rising as the song builds; rumble on every beat so a child feels the time; light bar in the song's colour |
| Stream Deck Mini | One key per slot, showing its icon and flashing on its beats; press to mute or bring back; hold for a solo |
| Pico panel | Buttons as drum pads with NeoPixels lit on the beat; the vibration motor as a metronome. Later: crocodile clips and fruit on the Pico's pins as touch keys (Makey Makey's idea), so a banana really is a key |
| TV | The stage: the loop as a turning ring with the six slots around it, the world's scene in the song's colour, the count-in |
| Voice | The narrator counts in ("een, twee, drie, vier") and names what arrived ("Het kopje speelt mee!") |
| Director | The conductor's levers: next part (verse, chorus, drop), clear a slot, change colour, end with a big finish |
| Computer keyboard | Fallback for all of it: number keys for colour, letters as pads |
| WiiM speaker | Not used during play: Spotify pauses while Jamback runs |

### Two modes

- **Jam** (a toy, no goal): fill the slots, change colours, play along. Good first, and as the warm-up in every round.
- **Requests** (the game): a creature from the family's world wants a song and shows a request card on the TV in pictures: a colour, a kind of thing and sometimes a slot ("something blue, something you can drink from, a deep sound"). Only the TV shows it. The child at the TV is the caller and tells the finder with the phone, who goes looking in the room; the drummer keeps the beat going meanwhile. A met request makes the creature dance and sing along; three requests is a concert, with the family's song played back once from the top. Time pressure is gentle: while the song waits, the creature starts to doze and the music thins out; it wakes the moment something new joins (pressure from time, not punishment). A third kind of request, musical locks, has the creature play three notes with the room's own sounds for the keyboard player to play back.

Roles swap between requests ("Swap places!", as in the cockpit).

### Roles and fallbacks

| Role | Needs | Best first | Fallback |
| --- | --- | --- | --- |
| Finder | `sense-colour`, `sense-object`, optionally a new `sample-sound` | Phone | Parent confirms on the director; computer keys pick a colour and a family |
| Drummer | A new `strike` (a hit, with force if possible) | Music keyboard pads, Pico panel, DualSense, Stream Deck | Computer keyboard |
| Player | A new `play-pitch` | Music keyboard, DualSense touchpad, phone tilt | Computer keyboard |
| Caller | Sees the TV | Any child | The narrator reads the request |
| Conductor | Levers | The parent on the director or the Stream Deck | The storyteller's levers |

Smallest kit, TV and Pi with a computer keyboard: colours by number keys, objects by family keys, synthesised sounds only. It is a jam with requests, played by the parent and a child.

### What the gamekeeper may do

The storyteller and designer get levers and plan parameters, never code: choose the creature and its requests, the scale, the tempo range, how long until it dozes, whether recording is allowed this round (only if the parent has allowed it). Request cards come from data checked like a plan.

## Privacy

- The camera stays as it is: pictures never leave the phone; only a colour or an object's name goes on.
- **Recording sounds is new.** It is the first time audio from the room would be kept, even briefly, and it will often catch a child's voice or a shout. The proposal: off by default, switched on by the parent on the setup page; only one sound of at most 0.6 seconds, made only after "Tap it!"; sent over the home network to the TV and held in memory; never written to disk, logged or sent outside the house; forgotten when the round ends; the setup page says so plainly. Whether this fits rule 7 is the user's decision.

## How it would be built

The rules are a pure `world.ts` (slots, colour, mood, tempo, part, requests, the creature's patience) with replay tests; the audio engine only reads the world. A new TV game at `app/games/jamback/tv/` with Vite like the cockpit. Steps, each usable on its own:

1. The song and the six slots on the TV, colour from computer keys and the director, Jam mode. **Built.**
2. The phone's colour and object screens send to Jamback; family sounds per object; a row of things as a sequencer. **Built**.
3. Music keyboard, DualSense, Stream Deck and Pico mappings, through new capabilities in `app/devices/capabilities.ts` and roles of its own, cast by `app/devices/binding.ts`.
4. Recording a thing's real sound, if the user approves it.
5. Requests mode, the creature, plan parameters and storyteller levers.

## To watch for in a play test

Whether children understand that the colour changed the song (does the change need to be bigger?); whether the finder runs or waits; whether the drummer gets bored between requests; what they record (things, or each other's voices); whether a busy song turns to noise with six slots full; latency from a phone tap or a keyboard key to the TV's sound (untested; the WebSocket route through the server adds some).

## Questions for the user

1. **Recording real sounds**: allowed at all, and if so on the terms above? Or synthesised family sounds only?
2. ~~Audio on the TV~~: decided, Tone.js.
3. ~~Jam first or Requests first~~: decided, Jam first.
4. ~~The row~~: decided, a row is what a thing slot holds.
