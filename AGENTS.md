# Codex instructions — Machine Room

You are collaborating on an **open-source family adventure platform**. The repository begins as a specification pack, not an implementation.

## Non-negotiables

1. **Protect creative freedom**. The system should embrace unexpected ideas and find ways to make them meaningful.
2. Physical-first: the room, people and objects are the playground; TV/phone visuals support them.
3. Parents can seamlessly alternate between director, dungeon master, inventor, co-player and observer.
4. AI is invisible to child players: present characters and worlds, not a general-purpose assistant UI.
5. Keep hardware affordances **device-specific**. DualSense gyro/touchpad/haptics/adaptive triggers/light bar, Stream Deck Mini dynamic LCD keys, and webcam object/drawing interpretation must remain describable to AI. Never reduce all devices to a six-button generic abstraction.
6. Make gameplay deterministic where possible. AI proposes fiction, interpretation and plans; validated runtime actions change world state. Do not execute model-generated code during live play.
7. No child images, voices, identities or private family sessions are uploaded, logged, committed or shared by default. Obtain clear adult consent for optional sharing; use mock data in tests.
8. No automatic merge/deployment of AI-authored changes. Workshop agents can draft PRs; humans review.
9. Preserve the narrow product purpose: family adventures, not a universal experience engine.
10. Distinguish **decided**, **proposed**, and **unresolved** items. Ask before locking major architecture choices.

## Collaboration style

- Read `docs/vision.md`, `docs/decisions.md`, `docs/principles.md` and the relevant mode spec before editing.
- Begin with a short plan and the files you expect to touch.
- Prefer small, independently testable changes and explicit acceptance criteria.
- Record major choices in `docs/decisions.md` (or add an ADR).
- When code is introduced, add tests and a reproducible local setup. Report commands run and results accurately.
- Never claim hardware compatibility, platform/browser permissions, model prices or third-party APIs are verified without testing or current documentation.
- Prioritize an end-to-end, offline-safe vertical slice before adding multiple agents or elaborate graphics.
- Prefer TypeScript, Vue 3 Composition API, Pinia, and yarn where appropriate; these are user preferences, **not** irrevocable architectural commitments. Ruby/Rails is a possible backend choice, not decided.
- Ask the user before choosing a programming language, runtime, framework, library, transport or deployment method; offer options rather than picking a default and proceeding. Record the answer in `docs/decisions.md`.
- Only the Raspberry Pi and the TV are required hardware (decision 55). Treat every other device and service as optional: the director page hides what is absent or unconfigured, configuration lives on the setup page, and games must still be playable without it.
- Follow [docs/ethics.md](docs/ethics.md): make original work, never copy or trace other people's art, sounds or code. Record in [docs/credits.md](docs/credits.md), as you go, every new asset and how it was made, every new dependency and its licence, and every design that draws on an existing work (what was taken and what was left out). Say when an idea came from the model rather than a named source.
- Keep everything learned in this repository (skills under `.agents/skills/`, `docs/`, this file), never in an agent's home-directory memory such as `~/.claude` or `~/.codex`. Temporary files go in ignored `.local/tmp/`.

## Initial task

Follow `CODEX_START_HERE.md`. Do **not** scaffold the full application until the user approves the first vertical slice and architecture decisions.
