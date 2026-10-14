# Preflight: a system check that is also the show

Status: **step 1 built** (decision 68) and on the Pi; changed on 2026-10-13 to run every device at the same time (decision 79), so the route below, which passes the spark from device to device, describes the original idea. Raised 2026-10-13. Decided by the user: it runs at **every** start (changed by decision 97: the first start, after a new device joins, or four hours on), it **does not wait** for the children (each device answers by showing its part), and it is called **Preflight**. The microphone step is dropped, since nobody waits to shout.

The user: an exciting system check that runs at game start and uses every device. It changes colour and passes sounds and music from the TV to the speaker, to the phone, to the controller. It doubles as a system check and a demo of everything the room can do.

**Laptop (2026-10-13, decision 73):** the director page takes part too, as "Laptop", whenever a director page is open. At the same moment as the other devices the whole page floods with the world's colour and motif, the tab title changes and the wake-up tune plays (the finale chord at the end). It answers only if its tab is visible. Browsers keep a page silent until someone has touched it, so the tune may be silent if the preflight was started from the Stream Deck or the TV before anyone clicked on the page; the flood still shows.

## The idea

A spark of the world's accent colour wakes the room. It travels from device to device, and each device has to answer before the spark moves on: a child presses the glowing key, taps the phone, squeezes the trigger. When every device has answered, all of them go off together, the music starts on the speaker and the game begins.

The children see a show. The parent sees, in Device status, which devices answered and which did not. Nothing is checked that the children did not just watch working.

It wears the active world: its colours, its motif drifting across the TV, its words ("Star Harbour, wake up!", "All crew to stations"), its kept songs for the finale.

## The route (about 40 seconds with everything connected)

Each step names what it shows and what proves it works. A missing device is skipped without a word, so a Pi and a TV alone still get a short wake-up (decision 55).

| # | Device | What happens | Proof |
| --- | --- | --- | --- |
| 1 | TV | The screen goes dark, the world's sky fades in, the motif starts drifting. The Pi's voice says "<world name>, wake up!" and the four-note **wake-up tune** plays on the TV. | The TV page reports in; Piper made the line. Whether it was *heard* is the parent's call (step 8). |
| 2 | Stream Deck | The tune's notes run across the keys in the world's colours; one key keeps glowing. "Press the glowing key." | The key press. |
| 3 | Pico panel | NeoPixels chase round, the motor buzzes once. "Press any button." | The button press. |
| 4 | Phones | Each screen floods with the accent colour and shows "Tap to catch the spark". The tap plays the tune on the phone and vibrates it (Android; iPhones do not vibrate from a web page). | The tap. The tap is also what lets the phone play sound at all. |
| 5 | Controllers | The spark arrives in each controller in turn: the light bar fills with colour, the rumble rolls from left motor to right, the player lights show its number, the trigger clicks. If the controller's own speaker works (see below), the tune plays from it. "Squeeze the trigger." | The squeeze, per controller. It also tells each child which player they are. |
| 6 | Microphone | "Hold the mute button and shout <a world word>!" What the Pi heard appears on the TV in big letters. | whisper recognised something. The voice is processed live and never kept (rule 7). |
| 7 | Speaker | The spark jumps into the speaker: the TV shows it leaving the screen, and the wake-up song, already playing quietly since step 1, rises. | Spotify reports the song playing on the speaker. |
| 8 | Everything | Finale: every light in the accent colour, all controllers rumble together, phones flash, the Stream Deck and panel light up, the motif bursts on the TV, the music swells. "All systems go!" The game starts. | The director shows the results; anything unproven (TV sound) has a tick for the parent. |

The **wake-up tune** is one short original phrase, the same on every device, so the children hear the sound *travel*. The speaker is the exception. A Spotify speaker can only play Spotify tracks, not our own sounds, so the tune hands over to the world's song there.

## Rules

- **Never blocks the game.** Each step waits at most about 8 seconds for an answer, then marks the device as not answering and moves on. The parent can skip the whole thing from the director, and Options or Enter skips it on the TV.
- **Answers are optional, the show is not.** If no one presses the glowing key, the spark still moves on, and Device status says the Stream Deck was not confirmed.
- **Full once, short after.** The full wake-up runs at the first start of the evening, or after devices change. Later starts get a five-second version: the finale only.
- **Fixed code, world data.** The route and timings are hand-written. The world provides colours, words, motif and song. No model writes or picks steps (rule 6). The storyteller may add one line to the finale if a story is running.
- **Private.** The microphone step does not record. The TV shows only what was heard, and it is forgotten after the round, like push-to-talk now.

## How it would work

- The server runs the timeline. It already knows every device and talks to the phones, the Pico panel and the Stream Deck. A new session phase, `waking`, sits between `waiting` and `playing`, with the current step and each device's result.
- Every screen draws its own part from the session, as with everything else: the TV draws the sky and drives the controllers (it holds them over WebHID), the phone draws its flood and plays the tune, the Pico and the Stream Deck light up on the server's command.
- Answers come back as the inputs these devices already send: a key press, a tap, a trigger squeeze, a push-to-talk result.
- Results go to Device status: answered, not answered, or skipped (absent). The gamekeeper can read them ("the panel did not answer: check its battery").

## Unknowns to test before relying on them

- **The controller's speaker.** Over USB the DualSense shows up as a sound device on the Pi (seen twice in `wpctl status`). Chromium may be able to play the tune on it by choosing that device for one sound (`AudioContext.setSinkId`). That is untested on the Pi and may need a browser setting. Without it, step 5 works with light, rumble and trigger alone.
- **Spotify start-up time.** Assume it is slow (decided 2026-10-13). The server asks for the wake-up song at step 1, quietly, and it becomes the game's background music, continuing into the world's kept songs, rather than starting fresh when play begins. Steps 1 to 6 have their own sounds on the TV, so it does not matter when within them the song arrives; step 7 makes it louder.
- **Phone sound before a tap.** iPhones play no sound until the page is touched, which is why step 4 asks for a tap first.

## Steps to build

1. The timeline, the `waking` phase, the TV sky, the voice line, the tune on the TV and phones, the Stream Deck, the Pico panel, the controllers' light, rumble and trigger, the finale, results in Device status. Skippable and short after the first run.
2. The microphone step and the speaker hand-over.
3. The controller speaker, after the hardware test.

## Questions for the family

- Every start, or only the first one of the evening (proposed: full once, then the five-second finale)?
- Should it wait for the children to answer, or run as a hands-off show with the parent ticking things off?
- A name the children would use: "the wake-up", "the systems check", or something per world ("pre-flight" in a spacecraft, "dawn chorus" in a forest)?
