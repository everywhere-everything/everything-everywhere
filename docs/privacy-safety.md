# Family privacy and safety — design baseline

- Parent owns setup, cloud permissions, content controls and data sharing.
- No automatic sharing of child images, audio, names, locations or raw sessions with GitHub or community agents.
- Prefer local interpretation for webcam/sensor data when practical; request explicit informed adult consent for cloud processing, explain provider and retention implications.
- Avoid storing raw audio/video by default; allow clear deletion and session data controls.
- Distinguish private parent director data from player-facing fiction; prevent secret leakage.
- The AI may propose gameplay but must not autonomously operate unsafe hardware, give electrical construction instructions to children without appropriate adult safeguards, or run unreviewed code.
- Ensure parent can pause, override, stop recording and end the experience at any time.
- Provide age-appropriate storytelling controls and content moderation; do not rely on model behavior alone.
- The phone app's camera reads only an average colour, on the phone; frames are never stored or sent (see [phone app](phone.md)). In Madscan (decisions 91 and 96), with a parent's permission on the setup page, the searcher's live picture goes from the phone straight to the TV during a round only, never recorded, stored or sent outside the house; the Pi passes on only how the two find each other ([Madscan](game-modes/madscan.md#privacy)). The home certificate authority's private key stays on the parent's Mac.
- Push-to-talk recordings are recognised on the Pi by whisper.cpp in memory; audio and text are never stored, logged or sent (see [voice](voice.md)). Only fixed narrator sentences and the storyteller's own lines go to ElevenLabs; a line containing a player's name is spoken by Piper on the Pi instead, and children's words never go. API keys, the Spotify link, player names and settings live in the Pi's SQLite database (`~/machine-room/data/machine-room.db`, set from the director's setup page), never in the repository or image. Setup page has no lock yet (decision 54): anyone on the home Wi-Fi can replace keys, though never read them.
- The gamekeeper sends the parent's chat to the chosen AI provider (Claude or OpenAI, by API key; OpenAI with `store: false`). Its tools report players by number, never by name, and it never receives children's speech, drawings or photos. Pi administration goes through a fixed, argument-free helper, and anything disruptive needs the parent's yes in the chat ([gamekeeper](gamekeeper.md)).
- Scans from the family's scanner wait in the Pi's memory until a parent keeps or discards them on the setup page; kept scans are family art in the Pi's data folder and are not sent to cloud models (decision 85).
- Treat camera interpretation as fallible and avoid asserting certainty about a child or object.
- Avoid exposing local web controls to unauthenticated neighbors/guests; implement pairing, session-scoped permissions and CSRF/origin protections.
- No secrets/API keys in repo, logs, TV, or player phone. Use environment variables or protected storage.
- These are design requirements, not a claim of legal compliance; assess applicable privacy laws before public release.
