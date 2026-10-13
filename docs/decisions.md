# Decisions, assumptions and unresolved questions

## Confirmed from 25-question discovery and follow-up

1. Audience: whole family, mixed ages.
2. Collaboration: dynamically selected shared/asymmetric roles; participants may join, leave and switch.
3. AI creativity: parent-controlled.
4. Parent involvement: active gamekeeper; later clarified as **dungeon master, director, inventor, co-player and observer**, fluidly changing roles.
5. Parent interface details: **not yet specified**, despite parent role clarification.
6. Initial hardware: Pi 5, DualSense, Stream Deck Mini, webcam.
7. Innovation: physical interaction using existing hardware plus creative parental involvement.
8. Creative ownership: shifts by context.
9. Product identity: open creative platform.
10. Extensibility: content, hardware, mechanics, AI behavior and core architecture.
11. Success: magical family experiences.
12. Emotional focus: children's creative empowerment.
13. Unexpected inventions: embrace, make meaningful, maintain consistent rules.
14. AI presence: invisible magic.
15. Physical-first: living room primary, TV supports.
16. Parent purpose: initially 'other'; follow-up clarifies flexible creator/director/co-player participation. Deeper motivation remains open.
17. Continuity: standalone and persistent adventures.
18. Challenge: adapts to players and parent direction.
19. Fictional identity: anthology of distinct worlds.
20. Community: families, makers and AI agents all contribute; human-reviewed PRs.
21. Accessibility: enthusiast-first.
22. Scope: **family adventures only**.
23. Failure response: adapt between immersion, parent control and experimentation.
24. Preparation: instant play, planned experiences and preparation as gameplay.
25. Highest priority: **creative freedom**.
26. Working name chosen by user: **Machine Room**. Name availability not legally cleared.
27. Phone approach discussed: PWA-first, native option later; **recommendation, not explicit user approval**.
28. Current user request (2026-10-12): make a first playable game on a Raspberry Pi to prove the basics. Actual board model and available accessories still need confirmation; a power brick was reported as 5 V / 1 A, with exact model unverified.
29. Hardware follow-up (2026-10-12): user confirms Raspberry Pi 5 with 8 GB RAM and a microSD card attached to the Mac. Requests OS installation, Wi-Fi, TV auto-start and management from this Mac. Account username: `machineroom`. OS write, connectivity and TV startup are not yet verified.
30. User requests a dedicated SSH key stored inside this repository, uncommitted. Created `.local/ssh/machineroom_ed25519` and its public key; the directory is excluded in `.gitignore`. Key pair and local file permissions verified. Authentication on the Pi is not yet tested. Credentials must not be recorded in project documentation.
31. Follow-up: the user selected a Mario-like platformer and USB PS5 controller input as the first hardware checkpoint. Implemented an isolated TypeScript/Canvas prototype with a deterministic fixed-tick world and browser Gamepad adapter; this does not select the full platform architecture. See [platformer spec](game-modes/platformer.md).
32. The user explicitly requested black and white shapes and symbols so children can create the visual style. Decorative art and branding were removed before the TV deployment. Mac browser preview approved before proceeding to the Pi.
33. SSH key authentication is now verified at the observed LAN address `192.168.1.50`. The board reports Pi 5 Model B Rev 1.0, aarch64, Trixie 13.7 desktop, Chromium and labwc. USB enumeration detects Sony DualSense `054c:0ce6`. `throttled=0x0` observed; supply rating and sustained stability remain unresolved.
34. User requested OS/Wi-Fi management, code transfer and TV auto-start, and explicitly authorized showing the reviewed prototype on the TV. Static release uploaded, local server and Chromium kiosk started, labwc auto-start installed. Reboot/offline startup and physical button/rumble acceptance remain unverified. See [Pi runbook](pi-setup.md).
35. Kids reported delayed movement and jumping. The TV was running at 4096×2160 at 30 Hz; it now prefers an advertised 1080p/60 mode at kiosk startup. After deploying, the user reported play no longer feels laggy.
36. The user asked to style the game with the children's drawings, starting with the playable character. Drawings are a family asset kept in ignored `.local/family-art/`, not committed to this open-source repository, and the game falls back to outlines without them.
37. The user replaced the black and white direction (32) with a picture-book ink and watercolour style, from a shared children's book page, and asked for the latest family photo (the games cupboard) as the background. The photo is stylised locally into an ignored file; the book is reference only and is not copied or stored in the build.
38. User requested sound. Short synthesised cues follow world changes; the family then recorded Dutch voice takes (Begint, Springen, Vallen) that replace the tones for start, jump and fall. Recordings are treated like drawings: local and ignored, never committed. The user confirmed the voices on the Mac.
39. User requested floating platforms that move back and forth. Their positions are a pure function of the world tick, keeping replays deterministic; players and diamonds ride them.
40. User requested two players with a second child-made character. Each controller is a player; the keyboard splits into two halves that join on first press. Player 2's painted drawing keeps its own colours; player 1's line drawing gets the green wash.
41. Two DualSense touchpads act as laptop touchpads, and a pinch zoomed the TV. Pinch is disabled in the kiosk and the page. The TV also fell back to 4K30 after an HDMI renegotiation; a kanshi profile now pins 1080p/60 on every reconnect.
42. User approved a polkit rule letting the kiosk account power off and reboot without a password (not overriding inhibitors), so the agent can shut the Pi down on request. The sudo password is still never handled by the agent.
43. Bluetooth controllers were considered and set aside by the user. Since the September 2025 PS5 update a DualSense holds up to four pairings (PS + face button), so Pi use need not unpair the PS5; Pi Bluetooth input, rumble and latency are unverified.

44. User requested a parental director app served from the Pi, used from a laptop at first, to start the game and name the players. The user chose the stack: a Node.js/TypeScript server, WebSocket via `ws`, a Vue 3 + Vite director app, a Docker container running the latest Node (`node:26.11.1-trixie-slim`) from Debian's `docker.io`, the image built on the Mac and shipped over SSH, and no pairing: anyone on the home Wi-Fi may direct. Names stay in server memory and are never logged. The TV waits for the director but can start the round itself with ✕ or Options, so a missing laptop never blocks play. See [director](director.md).
45. Agents ask the user before choosing languages, runtimes, frameworks or deployment methods, and keep what they learn in this repository rather than in their own home-directory memory.

46. User asked for the director dashboard to show Pi health and state: temperature, power flags, load, memory, disk, Wi-Fi, uptime and release from the Pi; game state, controllers, frame rate, screen and sound reported by the TV.
47. User asked to use all DualSense features and the Stream Deck, and for a second game of the agent's choosing. The user chose: WebHID in the TV's Chromium for the DualSense (raw USB reports, pre-approved by Chromium policy, udev access on the Pi), the Stream Deck Mini on the Pi driven by the server with `@elgato-stream-deck/node` (native `node-hid`, USB passthrough into the container), and the game **Firefly Jar**: kids sweep their controllers like nets to catch fireflies, while the parent directs from the Stream Deck. A DualSense and the Stream Deck can be plugged into the Mac for development. The new game is built with Vite, already used for the director (an agent choice the user can revisit).
48. User asked for an ethics doc and a credits doc, to make sure nothing copies original artwork or rips off existing work, and for inspiration and choices to be documented as work happens. See [ethics](ethics.md) and [credits](credits.md). Choosing a licence for the repository remains open.
49. User asked for a mobile web app for the kids as another input (the camera especially) and a Pico WH panel with buttons on a battery pack. The user chose: MicroPython on the Pico; the Pico talks to the existing Node server over a WebSocket on the home Wi-Fi; the phone app gets HTTPS for the camera from a home certificate authority installed once on each phone; the phone app is Vue 3 + Vite like the director. Agent choices the user can revisit: the certificate is made with `openssl` (`scripts/tls/make-certs.sh`) and limited by name constraints, the Pi serves HTTPS on port 8443 next to HTTP on 8080, the camera only reads an average colour on the phone, and phones and the panel announce themselves with `hello` so the director can list them. See [phone app](phone.md) and [`pico/`](../pico/README.md).
50. User asked for a cockpit game: phones on the sides, the Stream Deck in the middle, one pilot (swapped on the Stream Deck), one repairer in the back; wrong repairs make the craft malfunction and move uncontrollably; the pilot gives feedback on the repairs. The user then set it in space, in a spacecraft. The rules (three fault kinds, rings to fly through, malfunction levels, the pressure dial with hot/cold feedback) are the agent's design. See [cockpit](game-modes/cockpit.md).
51. User asked for a QR code in the director to open the phone app and chose `qrcode-generator` (MIT, no dependencies, bundled into the director). The panel also offers a QR code for the home certificate.
52. User asked for voice, both local and ElevenLabs, with speech recognition, possibly through the controllers. The user chose: Dutch; Piper for local speech (voice `nl_NL-alex-medium`, CC0, picked by the agent); whisper.cpp on the Pi for recognition, through the DualSense microphones with push-to-talk on the mute button; Piper and whisper.cpp inside the existing container. The first version is a TV narrator only. Only the game's fixed sentences may go to ElevenLabs (made once and cached on the Pi); anything with a name is spoken by Piper. Recognised speech is shown to the director and on the TV as a check, and does nothing else yet. Children's audio is processed in memory on the Pi and never stored or sent.
53. User asked for music over Spotify Connect on the WiiM Pro and chose the Spotify Web API, controlled from a director panel and with a playlist per game that starts with the round. The Spotify login runs once on the Mac (`scripts/spotify/login.mjs`, PKCE with a loopback redirect, as Spotify requires); deploy copies the token to the Pi's data folder. Spotify requires the developer app's owner to have Premium (February 2026).
54. User asked to configure Spotify and ElevenLabs from the director, in a switchable setup mode (then, at the user's request, a separate page inside the same single-page app, `/director/setup`), with credentials and any family or game state kept in a local SQLite database. The user chose better-sqlite3 (13.0.3, MIT, prebuilt for linux-arm64 in the npm package) and no lock on the setup page for now: anyone on the home Wi-Fi can open it. The database is `machine-room.db` in the Pi's data folder. It holds the ElevenLabs key and voice, the Spotify link, the per-game playlists, and the family's session (game, player names, voice and music settings), which replaces decision 44's "names in memory only". Keys are never sent back to a page, only their last four characters. The Spotify login now starts from the director and returns to the Pi's HTTPS port, replacing the Mac login script and the `.local/voice.env` file.
55. User set a product rule: the Machine Room requires only the Pi and the TV. Every other device or service (controllers, Stream Deck, phones, Pico panel, ElevenLabs, Spotify, the WiiM) is optional, and an instance without it is complete. The director page shows only what is connected or configured; everything that needs configuring is on the setup page. The Pi keeps an activity log in its SQLite database (latest 2,000 entries; no keys, names or children's words), shown live on the setup page.
56. User asked for the AI gamekeeper: configured on the setup page by signing in to a Claude or OpenAI account, with usage and cost surfaced, layered for efficiency, a chat panel on the director, and permission to administer the Pi. Anthropic does not allow third-party apps to sign in with a Claude subscription (consumer terms since February 2026), so Claude uses an API key; ChatGPT uses OpenAI's "Sign in with ChatGPT" for open-source, locally run apps (usage counts against the ChatGPT plan; the login returns to `127.0.0.1`, so the parent pastes the final address into the setup page). The user chose: both providers; the official SDKs (`@anthropic-ai/sdk` 0.129.0, `openai` 7.25.0, bundled into the server); Pi administration only through an allowlisted helper written in Python, outside the container, reached over a Unix socket, with disruptive actions confirmed by the parent in the chat; and a daily spending cap of €2 by default. Agent choices the user can revisit: layer 0 answers plain commands without a model, layer 1 is Claude Haiku 5.5 (or the ChatGPT plan's model) with game tools and an `escalate` tool, layer 2 is Claude Opus 5.5 with every tool; prompts and tools are cached; tools report players by number, not name; every call is recorded with its tokens and cost in SQLite.
57. The user then chose API keys for both providers, replacing Sign in with ChatGPT: OpenAI is reached through the Responses API with a key (`store: false`), layer 1 GPT-6 Luna ($0.10 / $0.50 per million tokens) and layer 2 GPT-6.1 Sol ($2 / $10), alongside Claude Haiku 5.5 and Opus 5.5. The parent picks which is asked first; the other answers when the first is missing or failing; the daily cap covers both.
58. User asked for a very clever gamekeeper or dungeon master that runs the game, beyond control through the chat. The user chose: a storyteller who runs one campaign across all the games (chapters, a story so far kept between sessions); its own lines spoken by ElevenLabs too (this widens decision 52: generated lines may go to ElevenLabs, but never a line containing a player's name, which Piper speaks instead); it runs on its own while the parent steers with short notes, pauses or stops it; and it sees only game events (no names, audio, camera or children's words). Agent choices the user can revisit: the main model writes chapters as JSON (game, title, goal, teaser, opening, finale, planned beats, updated summary); the fast model makes a move at most every 25 seconds after events or 50 seconds when quiet, choosing a line and at most one of the game's own levers; the default character is "Kapitein Kompas" for ages 4 to 9; it is told to invent original characters and never use existing stories.
59. User asked for an art director responsible for the visuals and music, directed by the gamekeeper. The user chose: look settings only, drawn over each game's own picture-book scene (time of day, weather, light, a chapter title card), with no generated images, so the children's drawings and style stay; music only from the family's own Spotify playlists; and the fast model (Haiku 5.5 or GPT-6 Luna), one small JSON answer per brief. The storyteller writes an art brief with each chapter; the parent can also ask for a look in the gamekeeper chat (an `art` tool), and reset it from the director. Firefly Jar's look never adds drizzle, because rain there is a game lever.

## Proposed, not yet decided

- Vue 3 + PixiJS for TV, Phaser for physics, Rive for character animation.
- Vue 3 + TypeScript + Pinia phone PWA, local WebSocket transport.
- Claude for gamekeeper and ElevenLabs for voice.
- Layered model routing and separate coding agent.
- Draw the World as first vertical slice.
- Runtime language, backend framework, storage, network topology and process boundaries.
- [Beacon Rescue proposal](proposals/first-slice.md): retained as an unapproved physical-adventure concept. The user selected the platformer above for the first hardware checkpoint. Draw the World remains a future candidate.

## Open decisions for next phase

1. What should the parent's private controls feel like during live play (voice, phone, Stream Deck, discreet cues, or combinations)?
2. What deeper emotional role should parent participation fulfill?
3. Which first 15–30-minute experience best proves creative freedom and physical-first play?
4. What minimum AI/cloud functionality is acceptable, and what must work offline?
5. What data retention and cloud processing consent model is appropriate for families?
6. Which hardware capabilities are actually available under Linux/Pi 5?
7. How to handle local HTTPS, phone camera/motion permissions and pairing?
8. Which open-source license and contribution policy?
9. Trademark, game-title and domain clearance for Machine Room.
10. AI usage budgets and model provider selection.
