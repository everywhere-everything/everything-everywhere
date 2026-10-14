# Madscan: a searcher with a camera, a sitter who knows what to find

Status: **decided in part** (decision 91), not built. Written by the model (Claude) on 2026-10-14 from the user's brief, with virtual things only the TV can see added at the user's request: an Easter egg hunt using a live phone-to-TV connection, where one player (the searcher) goes through the house with a camera looking for specific things, but only the sitter at the TV knows what they are, and must shout directions. The user named it Madscan, allowed the live picture on the terms below, chose WebRTC, egg cards as the first targets and the camera view on the searcher's screen. The rest of the rules and devices are the model's design and not decided. The open questions are at the end.

## Experience goal

The sitter on the sofa yells "Back! Back! There, on the chair, go closer!" at the TV while the searcher creeps down the hall holding the phone out like a torch, and the whole room cheers when a teddy bear fills the screen.

## Prior art

| Work | What it does | Take | Leave |
| --- | --- | --- | --- |
| The Crystal Maze (TV, 1990) | A team outside a room watches one player through a window and shouts directions | One player moves, the others see and shout | Format, rooms, games, look |
| Keep Talking and Nobody Explodes | One player sees the problem, the others hold the manual | The information split: only the sitter knows the target | Puzzles, text |
| Emoji Scavenger Hunt (Google, 2018) | Find a real object matching an emoji before time runs out; the phone's camera recognises it | Recognising found things on the phone | The emoji and timer design |
| Hot and cold, Easter egg hunts | Someone who knows guides someone who looks | "Warmer, colder"; eggs hidden by a parent | Nothing to leave; common ground |
| Our cockpit (decision 71) | The pilot reads the mission; the repairer finds an object and shows the phone | Recognition on the phone, the same objects, "on trust" fallbacks | |

## The loop

| | Notices | Decides | Does | The game answers |
| --- | --- | --- | --- | --- |
| **Sitter** (at the TV) | The target card and the live picture from the searcher's phone | Where the target might be; whether the picture shows it | Shouts; presses arrows that appear on the searcher's phone | The phone buzzes and shows the arrow; the picture moves |
| **Searcher** (walking) | The shouting, arrows and buzzes on the phone | Which way to go and where to point | Walks, points the camera, gets close | The TV and phone celebrate when the target is in the picture |
| **Parent** (director) | Both, plus the house | When to help, which things are fair game | Picks or hides targets, confirms "found it" when recognition fails | |

The searcher never sees the target; the sitter never leaves the sofa. Roles swap after each round ("Swap places!", as in the cockpit).

## A round

1. The TV shows a list of three to five things to find, as pictures and words: an everyday object ("a cup"), a colour ("something yellow") or, later, one of the family's eggs. Only the TV and the director show it.
2. The searcher's phone shows the camera's view (decision 91), the sitter's arrows and the found count. It never shows the list.
3. The TV shows the live picture from the searcher's phone, big, with the list beside it.
4. When the phone recognises a thing on the list in the picture and holds it for about a second, the TV and phone celebrate and it is ticked off. Recognition works as now: the phone reports every steady thing it sees (by name), and the TV decides whether it is on the list, so the phone never knows the target.
5. The round ends when the list is done or the time runs out (a plan parameter, five minutes by default). The score is how many were found; the best is kept, like the cockpit's rings.

## Shouting is not enough upstairs

A searcher out of earshot still needs directions, so the sitter has buttons as well as a voice. Each press shows a big arrow or word on the searcher's phone and buzzes it (Android; iPhones cannot vibrate from a web page):

| Sitter's device | What it sends |
| --- | --- |
| Stream Deck Mini | Six picture keys: left, right, ahead, back, warmer, colder |
| DualSense | D-pad for arrows, R2 warmer, L2 colder; the light bar glows warmer or colder too |
| Pico panel | Its four buttons as left, right, warmer, colder; its lights show the found count |
| Keyboard | Arrow keys, W warmer, C colder |
| Voice (later) | Push-to-talk to the phone's speaker: the sitter's voice on the searcher's phone, live and never recorded |

## Targets

| Kind | Recognised by | Ready |
| --- | --- | --- |
| Everyday objects (cup, teddy bear, banana, book...) | The phone's object detector (EfficientDet-Lite0, as in decision 71) | Yes |
| Colours ("something red") | The phone's colour reading | Yes |
| The family's eggs | Printed egg cards, each with a big code in a coloured egg shape, hidden by a parent; read by a small code reader on the phone (such as jsQR, MIT, a new dependency) | First (decision 91); the real Easter egg hunt |
| Anything else | The sitter or the parent presses "Found it" (on trust) | Yes |

Chocolate eggs cannot be told apart by a camera, so the egg cards stand in for them. Or the card says where the chocolate is.

## Virtual things only the TV can see

The user's idea (2026-10-14): persistent virtual objects in the house, augmented-reality style, visible only on the TV. A golden egg floats above the sofa in the TV's picture; in the room there is nothing there. The searcher cannot see it even by looking, so the sitter is the only one who can find it. This makes the information split complete.

### Anchors: how the TV knows where a virtual thing is

A virtual thing needs something real to hang on, which the TV can find again in the live picture, today and next week.

| Option | How | For | Against |
| --- | --- | --- | --- |
| **A. Printed anchor cards** (recommended first) | Small square cards with a black-and-white code (ArUco-style markers), hidden or stuck around the house. The TV finds them in the live picture and works out where each card is and which way it faces. Each card can carry a virtual thing: an egg on it, beside it, or floating above it | Works with any phone, iPhone included, because the phone only sends video. Reliable and cheap to compute. Persistent for as long as the cards stay up. The family can decorate the border | Cards must be visible; about 10 cm wide to be read from two or three metres (to be measured). Needs a small marker reader, such as js-aruco (MIT, to be checked), a new dependency |
| B. The family's drawings as anchors | The children's drawings on the walls are learnt as image targets, and things hang on them (image tracking as in MindAR, MIT, to be checked) | No codes, just the family's own pictures | Heavier on the Pi. Needs pictures with enough detail. The drawings' features are kept on the Pi (family content, decision 80) |
| C. Markerless phone AR | The phone's own AR (WebXR with anchors) maps the room and places things in space | No cards at all | Android Chrome only: iPhone Safari has no WebXR AR. Anchors do not last between sessions in phone browsers. The phone would know where the things are, which leaks the secret |

### How it plays

- **Placing.** The parent places things once. Walk the phone past a card, and on the director choose "put a golden egg here" (on the card, beside it, or above it). Placements are kept in the Pi's database per family, so the house stays "haunted" between rounds. A plan can also scatter the round's things over the cards at random.
- **Drawn on the TV only.** The TV finds the cards in the live picture and draws each virtual thing in perspective, scaled and tilted with its card, so it seems to sit in the room. The searcher's phone shows the plain camera picture, or nothing.
- **Grabbing.** The searcher taps "Grab!" when the sitter shouts "Now!". The TV checks whether a virtual thing is near the middle of the picture and close enough (its card large enough). Found things vanish from the TV with a sparkle and count. A grab that misses only answers "nothing there" (decision 75's rule: a wrong move does nothing).
- **Kinds of virtual things.** Eggs to collect. Later: a creature that moves to another card when the camera finds it (chase), keys that open a virtual chest, or things for the storyteller's chapters.
- **Secret kept.** The marker reading happens on the TV from the video it receives. The phone never learns where the things are. The cards look alike to the searcher.

### What it adds to the build

Step 1 (the link test) is unchanged. Step 5 becomes "anchor cards and virtual things": printable cards, the marker reader on the TV page, drawing things in perspective, placing them from the director, and grabbing. Whether the Pi's Chromium can read markers from the video fast enough (aim: ten times a second at 640 × 480) is measured in the link test.

## The live picture

Today the camera picture never leaves the phone (decision 71, [phone app](../phone.md#privacy)). Madscan needs it on the TV, so this changes a rule the user set. The user allowed it on these terms (decision 91):

- **Off until a parent allows it** on the setup page ("Show the phone's camera on the TV"), and on only during a Madscan round, while the searcher's screen is open.
- **Phone to TV, nothing in between.** The picture goes straight from the phone to the TV over the home Wi-Fi (WebRTC). The Pi's server only introduces the two (it passes their connection details over the existing WebSocket) and never receives the picture. Nothing is recorded, stored, logged or sent outside the house. No still is ever kept, not even of a found thing. The gamekeeper and storyteller never see it.
- **Everyone can tell.** The phone shows a red "the TV can see this" dot; the TV shows that it is live.
- **Out of bounds.** The parent names rooms that are out of the game (bathrooms, bedrooms), and the rules on the TV say so. The camera faces away from the searcher, but other people will appear in the picture.
- **The docs change with it:** decision 71's rule, the phone app's privacy section and [privacy and safety](../privacy-safety.md).

### How the picture travels

| Option | How | For | Against |
| --- | --- | --- | --- |
| **A. WebRTC, phone to TV** (recommended) | The phone's camera as a video track; the TV page receives it; the server relays the offer, answer and connection candidates over the WebSocket | Low delay (a few tenths of a second), smooth video, never passes the server, built into every browser (no new dependency) | Needs checking on the Pi: Chromium may hide addresses as `.local` names, which the phone must resolve; the TV page is plain HTTP |
| B. Pictures over the WebSocket | The phone sends small JPEGs (about 8 a second) through the Pi to the TV | Simple, works wherever the phone app works | Pictures pass through the server (in memory only); jerkier; more Wi-Fi load |

The first step would be a small test on the real Pi, kiosk and both phone kinds: open a WebRTC link and measure the delay. Fall back to B only if A fails.

## Devices and fallbacks

| Role | Needs | Best | Fallback |
| --- | --- | --- | --- |
| Searcher | A camera that moves (new capability `roam-camera`), a screen | Phone | A parent's phone. There is no fallback without a phone camera: the game needs one |
| Sitter | Sees the TV; sends directions | Stream Deck, DualSense, Pico panel | Keyboard, or voice alone |
| Confirmer | Says "found it" | Recognition on the phone | Sitter or parent ("Found it" key or button) |

Smallest kit: TV, Pi, one phone, voices.

## Building it, in steps

1. **The link test**: phone to TV video over WebRTC on the Pi, with the delay measured on an iPhone and an Android phone. Recorded in the runbook.
2. **Madscan on the TV, with egg cards**: a new game with the live picture, the list of eggs, the found count and the timer; the searcher's phone screen with the camera view; printable egg cards (printed from the director on the family's printer, decision 85) and the code reader; "Found it" for the parent and sitter.
3. **Directions**: arrows and warmer/colder from the Stream Deck, DualSense, Pico panel and keyboard to the phone, with buzz.
4. **Everyday objects and colours** as targets alongside the eggs, recognised as in decision 71.
5. **Plans and the storyteller**: list length, time, kinds of target; the storyteller may pick targets that fit the story.
6. **Anchor cards and virtual things**, as above.

## To watch for in a play test

Whether the sitter can tell from the picture where the searcher is; whether the searcher hears the sitter, or relies on the buttons; how the delay feels; whether a younger searcher holds the phone steadily enough for recognition; whether the sitter has enough to do while the searcher walks between rooms; whether people walk into the picture who did not want to be on the TV.

## Questions for the user

Answered in decision 91: the live picture (allowed, on the terms above), the transport (WebRTC first), the first targets (egg cards), the searcher's screen (the camera view) and the name (Madscan). Still open:

1. **The code reader**: egg cards read on the phone (a QR reader such as jsQR, MIT), or on the TV from the live picture with the same markers as the anchor cards (such as js-aruco, MIT)? The model recommends the TV: one kind of card and one new dependency for both, and the phone never learns which card is which. It depends on the link test showing the Pi can read markers fast enough. Either is a new dependency, so it needs the user's choice.
2. **Virtual things**: printed anchor cards were chosen ("printed things ftw"). Should virtual things replace real targets, or play alongside them?
