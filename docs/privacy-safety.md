# Family privacy and safety — design baseline

- Parent owns setup, cloud permissions, content controls and data sharing.
- No automatic sharing of child images, audio, names, locations or raw sessions with GitHub or community agents.
- Prefer local interpretation for webcam/sensor data when practical; request explicit informed adult consent for cloud processing, explain provider and retention implications.
- Avoid storing raw audio/video by default; allow clear deletion and session data controls.
- Distinguish private parent director data from player-facing fiction; prevent secret leakage.
- The AI may propose gameplay but must not autonomously operate unsafe hardware, give electrical construction instructions to children without appropriate adult safeguards, or run unreviewed code.
- Ensure parent can pause, override, stop recording and end the experience at any time.
- Provide age-appropriate storytelling controls and content moderation; do not rely on model behavior alone.
- The phone app's camera reads only an average colour, on the phone; frames are never stored or sent (see [phone app](phone.md)). In Madscan, with a parent's permission on the setup page, the searcher's live picture goes from the phone straight to the TV during a round only, never recorded, stored or sent outside the house; the Pi passes on only how the two find each other ([Madscan](game-modes/madscan.md#privacy)). The home certificate authority's private key stays on the parent's Mac.
- Push-to-talk recordings are recognised on the Pi by whisper.cpp in memory; audio and text are never stored, logged or sent (see [voice](voice.md)). Only fixed narrator sentences go to ElevenLabs; a line containing a player's name is spoken by Piper on the Pi instead, and children's words never go. API keys, the Spotify link, player names and settings live in the Pi's SQLite database (`~/machine-room/data/machine-room.db`, set from the director's setup page), never in the repository or image. Setup page has no lock yet: anyone on the home Wi-Fi can replace keys, though never read them.
- Scans from the family's scanner wait in the Pi's memory until a parent keeps or discards them on the setup page; kept scans are family art in the Pi's data folder and are not sent to cloud models.
- Treat camera interpretation as fallible and avoid asserting certainty about a child or object.
- Avoid exposing local web controls to unauthenticated neighbors/guests; implement pairing, session-scoped permissions and CSRF/origin protections.
- No secrets/API keys in repo, logs, TV, or player phone. Use environment variables or protected storage.
- These are design requirements, not a claim of legal compliance; assess applicable privacy laws before public release.

## Decisions

- **Keys and names.** Keys are never sent back to a page, only their last four characters. The activity log holds no keys, names or children's words. Player names stay out of anything sent to a cloud service, and the narrator's fixed sentences carry no names.
- **Live picture** (*user*). A phone's camera picture goes to the TV only in Madscan and for the cockpit's camera jobs, only during a round, only between that phone and the TV over the home network, and is never recorded or stored. Both screens show that it is live. Every other camera reading stays on the phone.
- **Scans and speech.** A scan is kept only when the parent says so, and never sent to the cloud. Speech is recognised in memory on the Pi and never stored or sent.
