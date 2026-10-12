# Candidate architecture (PROPOSED, not approved)

## Shape

```text
TV experience (Vue 3 + PixiJS; Phaser for select physics games)
             ↕ local event protocol
World runtime / deterministic rules / persistence — Raspberry Pi 5
             ↕                     ↕
Hardware adapters             Parent + player phone PWA
(DualSense, Stream Deck,       (QR join, private views,
 webcam, future devices)       camera/sensors as available)
             ↕                     ↕
AI orchestration (task routing, narrative gamekeeper, perception)
             ↕
Optional Workshop contributor agent → human-reviewed GitHub PR
```

This is a conceptual layout, not a commitment to processes or programming languages. Raspberry Pi feasibility, GPU acceleration, controller APIs, Stream Deck permissions and browser sensor constraints require testing.

## Suggested boundaries

- **World state:** authoritative, deterministic events, rules, scene transitions, player roles and permissions.
- **Gamekeeper:** proposes plot beats, interprets player inventions and suggests actions; cannot bypass validation.
- **Hardware adapters:** report capabilities and observations with confidence, availability and calibration. Preserve exact device semantics.
- **Presentation:** TV storybook scenes, dynamic mission displays, optional physics minigames and audio.
- **Director interface:** private parent intervention, approval, improvisation, AI creativity slider and role switch.
- **Phone companion:** PWA first; native bridge later if motion/background/Bluetooth limitations justify it.
- **Workshop:** separate budget, permissions and lifecycle from live family sessions.

## AI cost/latency layers

- L0: local deterministic world simulation, no model call.
- L1: local perception, simple parsing, caching and device processing where feasible.
- L2: fast inexpensive model for short interpretation and dialogue tasks.
- L3: main gamekeeper for scene management and narrative adaptation.
- L4: specialist creative reasoning for unusual inventions, complex planning or asset generation.
- L5: offline/asynchronous coding/contribution agent, never in live game loop.

Model providers and actual routing policy are undecided. Claude and ElevenLabs are **candidate** services discussed, not required dependencies. Plan budgets, timeouts, fallback behavior, local caching and parent visibility into cloud use.

## Safety-critical technical patterns

- Structured, schema-validated AI proposals → authorized commands → deterministic state changes.
- No arbitrary model-authored executable code in active sessions.
- Explicit player vs director permission boundaries and secret-information visibility.
- Consent-gated capture, retention and sharing of images/audio; minimize collection.
- Offline/AI-outage degradation and manual parent overrides.
- Hardware sandboxing and capability checks before AI suggests an action.

## Graphics candidates

Vue 3 UI; PixiJS for animated 2D storybook scenes; Phaser for specific physics experiences; Rive for character animation; asynchronously generated assets if permitted and suitable. No framework is yet selected as mandatory.
