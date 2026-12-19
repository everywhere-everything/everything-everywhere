# Codex instructions — Machine Room

You are collaborating on an **open-source family adventure platform**. The repository holds the product docs and a working prototype: three TV games, a director, a phone app and a Raspberry Pi deployment.

## Non-negotiables

1. **Protect creative freedom**. The system should embrace unexpected ideas and find ways to make them meaningful.
2. Physical-first: the room, people and objects are the playground; TV/phone visuals support them.
3. Parents can seamlessly alternate between director, dungeon master, inventor, co-player and observer.
4. AI is invisible to child players: present characters and worlds, not a general-purpose assistant UI.
5. Keep hardware affordances **device-specific**. DualSense gyro/touchpad/haptics/adaptive triggers/light bar, Stream Deck Mini dynamic LCD keys, and webcam object/drawing interpretation must remain describable to AI. Never reduce all devices to a six-button generic abstraction.
6. Make gameplay deterministic where possible. AI proposes fiction, interpretation and plans; validated runtime actions change world state. No code runs in a round that a parent has not approved: model-written code reaches the Pi only as a commit a human approved ([live build](docs/proposals/live-build.md)).
7. No child images, voices, identities or private family sessions are uploaded, logged, committed or shared by default. Obtain clear adult consent for optional sharing; use mock data in tests.
8. No automatic merge or deployment of AI-authored changes. In Build mode (started by a parent, never while children play) an agent may reload its own edits in the open pages on the laptop; its changes reach the Pi or another family only as a commit or pull request a human reviewed.
9. Preserve the narrow product purpose: family adventures, not a universal experience engine.
10. Distinguish **decided**, **proposed**, and **unresolved** items. Ask before locking major architecture choices.

## Collaboration style

- Read `docs/vision.md`, `docs/principles.md`, `docs/architecture.md` and the relevant mode spec before editing. Each spec ends with a Decisions section: what was chosen, by whom and why.
- Begin with a short plan and the files you expect to touch.
- Prefer small, independently testable changes and explicit acceptance criteria.
- Do not add `Co-Authored-By` lines for Claude, Codex or any other agent to commit messages or pull requests.
- Record major choices in the Decisions section of the spec for the thing they govern, or in `docs/architecture.md` when they cover the whole project. Say whether the user chose it or the model did.
- When code is introduced, add tests and a reproducible local setup. Report commands run and results accurately.
- Never claim hardware compatibility, platform/browser permissions, model prices or third-party APIs are verified without testing or current documentation.
- Prioritize an end-to-end, offline-safe vertical slice before adding multiple agents or elaborate graphics.
- The stack chosen so far (TypeScript, Node, Vue 3, Vite, yarn, Docker on the Pi) is recorded in [architecture](docs/architecture.md#decisions); the user's preferences are not irrevocable commitments.
- Ask the user before choosing a programming language, runtime, framework, library, transport or deployment method; offer options rather than picking a default and proceeding. Record the answer in the Decisions section of `docs/architecture.md`.
- Only the Raspberry Pi and the TV are required hardware ([architecture](docs/architecture.md#decisions)). Treat every other device and service as optional: the director page hides what is absent or unconfigured, configuration lives on the setup page, and games must still be playable without it.
- Every device is part of the lab ([lab](docs/proposals/lab.md)): a device kind is not finished until the Dev lab page has an experiment that shows what it reports and drives what it can do. List it in `LAB_DEVICES` in `app/shared/lab.ts`.
- Follow [docs/ethics.md](docs/ethics.md): make original work, never copy or trace other people's art, sounds or code. Record in [docs/credits.md](docs/credits.md), as you go, every new asset and how it was made, every new dependency and its licence, and every design that draws on an existing work (what was taken and what was left out). Say when an idea came from the model rather than a named source.
- Keep everything learned in this repository, never in an agent's home-directory memory such as `~/.claude` or `~/.codex`. What the user decides, and what the product is, goes in `docs/`. Where code lives and how to work on it (commands, recipes, traps) goes in skills under `.agents/skills/`, which link to the docs rather than copy them. Temporary files go in ignored `.local/tmp/`.

## Where to start

Read the `machine-room-orientation` skill (`.agents/skills/machine-room-orientation/SKILL.md`): the map of the code, how to build, test, preview and deploy, the user's standing rules and the traps found so far. It lists the other skills and the docs for each area.
