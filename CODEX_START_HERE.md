# Start with Codex

## Setup on your laptop

Unzip this pack, open a terminal in the `machine-room-handover` folder, and initialize Git:

```bash
git init
git add .
git commit -m "Add Machine Room vision and handover pack"
```

Then open this folder in your preferred Codex environment. You can rename the folder to `machine-room` if desired. A GitHub repository can be created later, after reviewing name and license availability.

## Prompt 1 — Recommended first Codex task

> Read `AGENTS.md`, `docs/vision.md`, `docs/principles.md`, `docs/decisions.md`, `docs/experience-blueprint.md`, and `docs/game-modes/draw-the-world.md`. Do not write application code yet. Produce (1) a concise product experience blueprint for a 30-minute family session, (2) three candidate first playable vertical slices, including Draw the World, (3) a recommendation with tradeoffs and measurable success criteria, and (4) at most seven questions that must be answered before implementation. Explicitly preserve the parent as a fluid director/co-player and the platform's hardware-specific creativity. Put your proposal in `docs/proposals/first-slice.md` and stop for review.

## Prompt 2 — After reviewing and approving a slice

> Read `AGENTS.md` and the approved first-slice proposal. Propose a minimal system architecture, module boundaries, message/event contracts, privacy safeguards, development workflow, and Pi 5 feasibility test plan. Mark every technical choice as decided/proposed/unresolved and stop for review. Do not implement until approved.

## Prompt 3 — After architecture approval

> Implement only the approved vertical slice in small stages. First create a working TV demo with deterministic state and simulated inputs, then the parent control loop, then one real hardware integration, then AI-assisted interpretation behind a validated action schema. Include automated tests, mock mode, local run instructions, and a hardware test checklist. Commit in reviewable increments and report limitations.

## Suggested first session with Codex

Ask Codex to explain the product back to you **before** changing anything. Check that it understands the difference between physical-first family play and a conventional video game, and between a creative gamekeeper and an autonomous agent executing code.
