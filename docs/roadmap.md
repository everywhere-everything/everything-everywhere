# Roadmap — proposed sequence

Status on 2026-10-14, for each phase below:

- **A, experience specification:** done in a different order than planned. The [first-slice proposal](proposals/first-slice.md) was written; the user chose a platformer as the first checkpoint instead (decision 31).
- **B, feasibility spikes:** partly done; measured results are in [the runbook](pi-setup.md). Phones, the Pico panel, the camera and DualSense details still need real-hardware checks.
- **C, first playable slice:** three games play on the Pi with a director, deterministic rules, simulated and real inputs, and the parent standing in for missing devices.
- **D, richer gamekeeper:** a prototype is built: layered models, a daily cost cap, a storyteller, a game designer, a world builder and an art director ([gamekeeper](gamekeeper.md)).
- **E, open platform and Workshop:** started: MIT licence (decision 81) and the [onboarding proposal](proposals/onboarding.md) (decision 80).


## Phase A — Experience specification (next)

- Write three detailed candidate family sessions and evaluate against principles.
- Define parent mode-switching and private/public information boundaries.
- Select one thin vertical slice and measurable acceptance criteria.
- **Exit:** user approves experience blueprint and first slice.

## Phase B — Feasibility spikes

- Test Pi 5 rendering/audio and target browser runtime.
- Test exact DualSense capabilities available on Linux.
- Test Stream Deck Mini LCD updates/key events.
- Test webcam calibration, object/line detection and latency.
- Optionally test PWA pairing and sensor permission behavior.
- **Exit:** capability matrix records tested, unavailable and fallback behaviors.

## Phase C — First playable vertical slice

- Local deterministic world state and TV feedback.
- Simulated hardware inputs for development without Pi.
- Parent override/approval loop.
- One real hardware integration and one physical-to-digital interaction.
- Optional bounded AI interpretation behind schema validation.
- **Exit:** a family can complete a short experience; parent can recover from recognition failures.

## Phase D — Richer gamekeeper

- Multi-player roles, private clues, adaptable challenges and continuity.
- AI routing, cost limits, timeouts, fallback modes.
- Storybook visual/audio polish and parent-controlled creativity.

## Phase E — Open platform and Workshop

- Hardware connector SDK, mode packaging, examples and tests.
- Explicit opt-in idea capture, privacy review and human-reviewed contributor PR workflow.
- Open-source release checklist, licensing and docs.

## Avoid premature scope

Do not implement every device, a general plugin marketplace, autonomous self-editing code, persistent multiworld canon, or cloud orchestration before the first playable family experience.
