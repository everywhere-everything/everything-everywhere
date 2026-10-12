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

## Proposed, not yet decided

- Vue 3 + PixiJS for TV, Phaser for physics, Rive for character animation.
- Vue 3 + TypeScript + Pinia phone PWA, local WebSocket transport.
- Claude for gamekeeper and ElevenLabs for voice.
- Layered model routing and separate coding agent.
- Draw the World as first vertical slice.
- Runtime language, backend framework, storage, network topology and process boundaries.
- [Beacon Rescue first-Pi proposal](proposals/first-slice.md): parent-confirmed physical inventions, offline deterministic gameplay, and a single-browser TypeScript/Vue prototype with keyboard controls. Recommended for the current basics-first request; neither this slice nor its architecture is approved. Draw the World remains an alternative.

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
