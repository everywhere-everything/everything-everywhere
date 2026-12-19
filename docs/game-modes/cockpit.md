# Cockpit

Status: **decided for the prototype**. Requested by the user on 2026-10-12: a cockpit with the phones on the sides and the Stream Deck in the middle; one child flies while the other goes to the back to repair the engine; the craft is a spacecraft (the user's follow-up); wrong repairs make the craft malfunction and move uncontrollably; the pilot gives feedback on how the repairs are going. The detailed rules below are the agent's design. Inspiration and resemblances are in [credits](../credits.md).

## The room

```text
            TV: the view into space, and the dashboard
   [phone]   [left seat]  [Stream Deck]  [right seat]   [phone]
                    (DualSense per seat, optional)

                 ... the back of the room ...
         [Pico panel: coloured buttons, lights, battery]
```

- **Pilot**: steers the spacecraft through glowing rings with the DualSense (left stick or d-pad; keyboard arrows on the TV), reads the dashboard and the pilot phone, and tells the engineer what to do: "the red one is loose!", "more... more... stop!". The phone has 👍 Better! and 👎 Worse! buttons that pop up big (and buzz, where the phone can) on the engineer's phone.
- **Engineer**: goes to the back with a phone. Fixes the engine with the Pico panel's coloured buttons, the phone's spanners and pressure dial, and the phone's camera.
- **Stream Deck** (between the seats): Start, **Swap seats** (nothing changes on the devices: the TV says "Swap places!" aloud and in a banner, and the two players change seats in the room), **Toot** (the horn), Switch game.
- **Director** (laptop): ask the players to swap seats, break something now, fix everything, plus the phone QR codes.

## The engine

Four parts: red, yellow, green and blue. When something breaks the narrator says what, then how to fix it with the device cast for that repair ("Adjust the pressure on the music keyboard."), never the code. Something breaks 8 seconds after take-off and then every 15 to 28 seconds after the last fix; the director can break something at once. Only one fault at a time.

| Fault | The dashboard shows | Fix |
| --- | --- | --- |
| Needs its reset code (`loose` in code) | The part flashes with ↻ and dots for the digits entered; the mission label and the pilot's phone show a five-digit code from 1 to 4, each digit on its button's colour (1 red, 2 yellow, 3 green, 4 blue) | The pilot reads the code out; the engineer taps it in on the phone's keypad, or presses it on the four coloured buttons of the Pico panel, Stream Deck or a second controller. A wrong digit starts the code again |
| Worn out | The part flashes with a crack; the mission and the pilot's phone say which of ten colours to find (red, yellow, green, blue, orange, purple, pink, brown, white, black) | Show something of that colour to the phone's camera, which shows the colour it measures and the three nearest colour names |
| Needs swapping | The part flashes with a question mark; the pilot's phone and the narrator say which object to find (a cup, a banana, a teddy bear, and so on) | Find that object and show it to the phone's camera ("Show an object"). A different object from the list does nothing |
| Pressure | The part flashes with ⇅; the gauge shows a green zone | Turn the phone's dial, or tilt the phone (forwards for more, back for less, from where the dial stood), until the needle sits in the green zone for a second |

The engineer cannot see which part is broken: the Pico panel only shows that something is (an amber light running round), and the engineer's phone shows only the kind of job (enter a reset code, fit a part, show an object, turn the dial) and how many digits are in, never which part, object or code. The pilot has to say.

**Left open**: there are no wrong repairs. A wrong digit only starts the code again; showing the wrong colour or object, fixing the right part the wrong way, or turning the dial the wrong way simply does nothing, and the engineer's phone says so. What costs something is time. From the moment a fault opens the craft is shoved in a new random direction every second, harder the longer the fault stays open (a steady rise, up to five times the first shove), and the stick loses grip as it grows. The craft also shakes and rolls more, a level of malfunction (up to three) is added every six seconds, the warning lights flash, the pilot's controller rumbles and the Pico panel goes red. Fixing the fault calms everything at once.

**The fuse**: a reset code or the pressure left open for 15 seconds, or a worn part or an object to find left for 30 seconds (a search takes longer), blows up the engine and ends the flight like an asteroid hit, with "Boom!" on the TV. The mission label has a bar that burns down, red and flashing for the last five seconds, and both phones count the seconds down. The engineer's phone shakes while the craft is broken and buzzes each time it gets worse; what the pilot says and what an attempt did pop up over the top of the screen, so the controls never move.

**Rings** appear one every three seconds at a random place, always well away from the last ring and from where the craft is, so the pilot has to steer to every one: holding still catches nothing.

A broken engine also slows the craft. **Asteroids** fly towards the craft like rings do, about one every six seconds, never straight at the next ring. Touching one ends the flight at once: the TV flashes red, the controllers thump, and the screen says "Crashed!" with the rings gathered. The shoving of an open fault is what makes that likely, since the pilot cannot hold a line. A flight lasts two minutes (a game plan may change that, 30 to 300 seconds); the score is the number of rings gathered, and a crashed flight keeps its rings. The TV keeps the best score of any flight, and the end screen says when it was beaten. The earlier rules (wrong repairs, no crashing) were replaced.

## Levels

A ladder of six levels (the levels and their numbers are the model's design). Each adds at most one new thing; docking safely opens the next, and a crash or a blown engine tries the same level again. The level is kept on the Pi, shown on the TV's start screen with what is new, and can be set on the director. While a game plan is active it sets up the flight instead. The flow bench can load any level's settings. Docking safely on the last level throws a party: "Party!", confetti, a fanfare and the narrator.

| Level | Breakdowns | Code | Fuse (code, pressure / camera) | Asteroids every | Flight |
| --- | --- | --- | --- | --- | --- |
| 1 Lift-off | reset codes | 4 digits | 20 / 30 s | 8 s | 90 s |
| 2 Under pressure | + pressure | 4 | 20 / 30 s | 7 s | 90 s |
| 3 Spare parts | + worn parts | 5 | 15 / 30 s | 6 s | 120 s |
| 4 Asteroid field | the same, breaking sooner | 5 | 15 / 30 s | 4 s | 120 s |
| 5 Treasure hunt | + objects to find | 5 | 15 / 30 s | 5 s | 120 s |
| 6 Ace pilots | all, breaking sooner | 6 | 12 / 25 s | 4 s | 120 s |

## Any kit can play

The cockpit casts its two roles onto whatever is there (`app/games/cockpit/casting.ts`, with the general solver in `app/devices/binding.ts`; [mix and match](../proposals/mix-and-match.md)). The director's Cockpit panel shows the kit it found and offers a stand-in for the parent.

Each kind of repair has one device: the best one in the table below that is there. Required needs are cast before optional ones. The server and the TV take a repair only from that device, so pressing a colour on the phone does nothing while the Pico panel is the one for tightening. The parent's stand-in on the director always works, and the TV's keyboard covers a repair no device was cast for.

| The pilot steers with | The engineer tightens and sets the pressure with | New parts are fitted with |
| --- | --- | --- |
| A DualSense (stick or d-pad); any other gamepad; a phone tilted like a yoke ("Steer by tilting" on the pilot's phone); the arrow keys | Tightening: the Pico panel; else a second DualSense (△ ○ ✕ □ for green, red, blue, yellow), the engineer's phone or the Stream Deck (which then becomes four colour keys); else keys 1–4. Pressure: a music keyboard; else the DualSense's L2 or the phone's dial; else [ ] | The engineer's phone camera; a second DualSense (R1 + colour, on trust); the parent on the director ("New red part") |

The smallest kit is the TV, the Pi, one keyboard and a parent.

## Explaining the point

Each start screen on the TV says what the game is for before anyone presses start, and the phones say each player's job while waiting: the pilot flies and reads the mission off the TV, the engineer listens and fixes. The same goes for Firefly Jar and the platformer.

## Devices and feedback

| Device | Use |
| --- | --- |
| TV | Space with stars, a ringed planet and a planet below; golden rings to fly through and asteroids to dodge; (no banner over the window any more: the mission is on the board computer) the mission while a fault is open (a dot in the part's colour and the job in words: tighten the red part, replace the yellow part and find something yellow, swap the green part and find a teddy bear, tune the pressure of the blue part), so the pilot can read it out, and under it the next step with the device cast for it ("Engineer: press red on the button panel, 2 more times"); a loose part shows its turns as pips that fill; the spacecraft's red nose (sparks while malfunctioning); a cockpit dashboard: caution lights along the glare shield, the engine's four parts each with its own lamp, a round pressure gauge, the board computer's screen with the mission (the job, the reset code as coloured digits, the next step with the device) and the status in green capitals, or the engineer's camera above the mission during a camera job, a fuse dial burning down, and readouts of rings, seconds left, level, pilot and best score; "TOOT!" |
| DualSense (pilot's) | Stick flies. Light bar green when fine, amber while broken, flashing red while malfunctioning; rumble grumbles harder the longer a fault is left, thumps when it gets worse and on a crash; R2 shudders while malfunctioning; the mute light pulses while something is broken |
| DualSense (other seat) | The engineer's kit: shows the engine on its light bar, buzzes when the engine gets worse, L2 has a little resistance as the dial. With one controller, it always flies |
| Pilot phone | What is broken and what to tell the engineer, a warmer/colder bar for the pressure, Better/Worse buttons, horn |
| Engineer phone | Only the control for the open job, and only when the phone is the device cast for it: four spanners (loose), the pressure dial and "Tilt to set the pressure" (pressure; the dial follows the engine's dial, so a new flight or seat starts without a jump), or the camera, turned on with a tap ("Camera on": phones only allow it that way), which sends its picture to the TV like Madscan's and reads the colour (worn) or object (swap) from the same picture on the phone, until the job is done. Otherwise no controls. A line saying the kind of job (never which part or object: the pilot says that); a message after every attempt (fixed, one turn done, or that did nothing); the camera screens say whether they look for a colour (four colour dots, the one seen lights up) or an object (the ten objects, the one seen lights up); Better/Worse pop-ups; the screen shakes while malfunctioning |
| Pico panel | Coloured buttons (tighten), NeoPixels (waiting, running, something broken, malfunction level, landed, crashed), optional vibration motor each time the malfunction gets worse |
| Stream Deck | Start, swap seats, horn, switch game |
| Music keyboard (MIDI) | A knob, fader or wheel the Pi has learnt sets the pressure dial; a key sets it by its place from the lowest to the highest key learnt |

Player 1's name is the left seat's, player 2's the right's.

## Rules in code

`app/games/cockpit/tv/src/world.ts` is a pure fixed-tick simulation with a seeded generator, tested in `app/games/cockpit/tests/`. Phones and the panel send `cockpit-repair`, `cockpit-feedback` and `cockpit-horn` to the server, which passes them on to the TV as `cockpit-input`; the TV sends a `cockpit-view` (fault kind and colour, dial closeness, the dial, the outcome of the latest repair attempt, malfunction, rings) back for the phones and panel. The pressure target is never sent.

## The picture

The TV draws the cockpit in 3D with Three.js (`app/games/cockpit/tv/src/view3d.ts`). Space, the rings and the asteroids are a 3D scene seen from a camera that follows the craft; the rings and rocks sit where the 2D projection put them, so the picture matches the rules in `world.ts`. In front of it is a fixed 3D cockpit: the window frame, the nose and the dashboard as a console. The dashboard, and what is painted over the window (the cross, sparks, the crash), are still drawn by `render.ts` on the 2D canvas, which is hidden and used as the console's texture. Without WebGL, or with `?view=2d`, the TV shows the 2D picture; the flow bench always does.

## Not yet checked

The 3D picture's speed on the Pi and how it looks on the TV. Everything with hardware: the DualSense feel, the phones' camera colour and object reading in real light, the Pico panel, and the HTTPS certificate on real phones. See [the runbook](../pi-setup.md).

## Decisions

Choices the user made are marked *user*. The rest were the model's and can be revisited. The numbers are in the sections above.

- **Premise** (*user*). Phones on the sides, the Stream Deck in the middle, one pilot and one engineer in the back, set in a spacecraft. The three fault kinds, rings, malfunction levels and pressure dial are the model's design.
- **Length and score** (*user*). A flight is about the rings gathered in a fixed time (`seconds`, 30 to 300, default 120). The best score is kept in the TV browser's local storage, so it is per TV, not per family or world.
- **No wrong repairs** (*user*). A wrong colour, object or dial move only does nothing, and the engineer's phone says so. The craft gets harder to fly the longer a fault stays open and calms when it is fixed. Asteroids come every six seconds and any hit ends the flight (the user chose this over three hull points). A crashed flight keeps its rings.
- **Reset code** (*user*). A loose part needs a five-digit reset code read out by the pilot and tapped in by the engineer. The digits are 1 to 4, one per coloured button in part order, so the Pico panel, Stream Deck and a second controller can enter it. A fuse of 15 seconds for the code and the pressure, 30 for camera jobs. A blown engine ends the flight like an asteroid hit. In code the fault keeps the name `loose` and the press `tighten`.
- **One device per job** (*user*). The cast (`app/games/cockpit/casting.ts`) decides the one device for each kind of repair. The server and TV take a repair only from that device. The parent's stand-in always works, and the TV keyboard covers a repair no device was cast for.
- **Swapping and naming** (*user*). Swapping places is done in the room: the Stream Deck key and the director's button only make the TV say "Swap places!". The repairer is called Engineer wherever it is shown, and the role's id in code stays `repairer`. Rings appear at random, at least a quarter of the view from the last ring and the craft, so holding still scores nothing.
- **Camera on the TV** (*user*). The engineer's phone turns the camera on with a tap and sends the picture to the TV, which shows it in the dashboard while a worn part or an object job is open. See [phone app](../phone.md).
- **Levels** (*user*). A ladder of six levels, each adding at most one new thing, and docking safely opens the next. A crash or blown engine retries the same level (the model took the kinder choice). The level is kept with the family and settable on the director. An active plan sets up the flight in place of the level. Docking safely on the last level ends with a party.
- **Colours, objects and controls.** A worn part asks for one of ten colours, read on the phone by nearness to reference shades in CIELAB. The object recogniser reads ten COCO objects (*user*). Options (☰) pauses and resumes a flight, and the director can break any kind of breakdown, even one the level leaves out (*user*).
- **The picture** (*user*). The cockpit is drawn in 3D with Three.js, with a dashboard whose 2D drawing is the console's texture. Three.js loads only for the TV game, and without WebGL, or with `?view=2d`, the game stays 2D. The flow bench still shows the 2D picture. The 3D look replaces the picture-book ink look for the window. One board computer holds the mission, reset code, status and the engineer's camera. The camera's video element sits on the page behind the canvas, because Chrome may pause a muted video that is off the page.
- **Star map** (*user*, not built). A mode in which the printer prints a star map at the start and a navigator guides the pilot. A route map in early levels and a lookup table later, a detour for a wrong gate, an engineer as an optional third player, the navigator facing away, and a fresh map only for each finished mission. See [the proposal](../proposals/star-map.md).
