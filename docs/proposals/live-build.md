# Live build

Status: **decided** as the basis (decision 112), which changed two non-negotiables in [AGENTS.md](../../AGENTS.md) (numbers 6 and 8). The steps below are built in order; the unresolved questions stay open.

## What it is for

A parent talks to a coding agent (Claude Code or Codex) and the game on the TV, phone and director changes while they watch, without a rebuild or a restart. Building a game, playing it and directing it become one activity: the parent plays a round, says "the fuse is too short and the rings should drift", and the next round already has it. The reference is Bret Victor's *Inventing on Principle*: a creator sees the effect of a change at once, and can scrub back through time to see how the same moment would have gone with the new rule.

The coding agent becomes the main way to build and configure Machine Room. The director's pages stay for steering a round and for setup.

## Why it fits this code

- Each game's rules are a pure, fixed-tick simulation with a seeded random generator (`world.ts`). The same inputs give the same flight.
- The flow bench (decision 100) already records every input in a take and replays it to any moment.

Together these give the Victor effect directly: after an agent edits `world.ts`, the bench replays the same take from the start with the new rules, and the scrubber shows where the flight now differs. No other part of the system needs to understand the change.

## Proposed rules

Two modes, never both at once:

- **Play** (the default, and the only mode while children play): the Pi runs a build that a parent approved. No model-written code runs that a parent hasn't approved. This keeps the intent of rule 6, and changes its wording from "no model-written code runs during live play" to "no code runs in a round that a parent hasn't approved".
- **Build**: started by a parent from the director, shown on the TV with a clear "Building" marker, and ended by a parent. The agent's edits reload live in the open pages. Build mode never starts by itself, and a game round started from the TV stops it.

Rule 8 changes from "no automatic merge or deployment of AI-authored changes" to "the agent may reload its own edits in Build mode on the laptop; a change reaches the Pi, and any other family's copy, only as a commit a human approved". The agent still never merges or deploys on its own.

Privacy is unchanged. The agent works on the code and on pretend data. It doesn't read the family store, art or voices (all outside the repository), and children's names never go into an agent's context.

## Where each part runs

```mermaid
flowchart LR
  A[Coding agent on the laptop] -- edits files --> R[Working tree]
  R -- hot reload --> L[Laptop pages: TV, phone, director, flow bench]
  R -- parent approves a commit --> P[Pi: Play mode build]
  L -. later, Build mode on the Pi .-> P
```

1. **On the laptop first.** One development server serves the TV games, phone, director and flow bench with hot module replacement (HMR: the browser swaps changed modules in place and keeps its state). The game worlds are reloaded and the take is replayed. This needs no Pi and no change to what runs there.
2. **On the Pi later.** Sending a changed game bundle to a running Pi in Build mode, with the last approved build kept for rollback. Unresolved, and the riskiest part (see below).

## Steps, in order

1. A development server with HMR for the TV games, phone and director, in one command, and a test that an edit to a game's `world.ts` reloads it. **Built** as `yarn dev:live` (`tools/live/`): an edit sends a full reload message (checked on the cockpit's `world.ts`). Swapping modules in place comes with step 2. The platformer is built by type stripping, so it is not live yet.
2. In the flow bench, replay the take on every reload and mark where the new flight differs from the previous one. The cockpit has a bench; the other games need one first. **Built for the cockpit**: the bench keeps its take, the moments it had reached and the scrubber's place in the tab, and when the code changes it plays the same take again and says where the new flight first differs (checked in headless Chrome by changing the rings' speed: the first ring arrived at 1.1 s instead of 3.0 s, and putting the speed back reported the reverse). The comparison covers the rules in the code; the plan parameters on the bench belong to the take, so a changed default does not show until the take is started again.
3. Make feel numbers that are currently constants in `world.ts` easy for an agent to change and see (the lab proposal already notes this).
4. A skill for the agent: how to run the live loop, what it may edit, the checks to run before proposing a commit.
5. Build mode on the real Pi, if steps 1 to 4 prove worthwhile.
6. Update AGENTS.md rules 6 and 8, the architecture page and `docs/decisions.md` once the user approves.

## Unresolved

- **Build mode on the Pi.** The Pi serves a built image (`dist/`). Live editing there means either running Vite's development server on the Pi, which adds a second code path to keep working, or pushing rebuilt bundles over SSH. Not measured on the Pi.
- **Rollback.** A bad edit mid-session must not leave the TV blank. The last approved build needs to be one action away, and the director must keep working while a game is broken.
- **Who steers.** The agent in a terminal on the laptop, or a chat inside the director. A chat in the director is closer to "the interface is the agent", but is a second agent surface to build and secure.
- **Children watching.** Whether children see the building (the TV showing the agent's changes) or only its effect. Rule 4 (invisible AI) suggests the effect only, with the parent doing the asking.
- **Guardrails for edits.** Type checks and the existing tests before a reload counts, and a list of files the agent may not touch in Build mode (protocol, preflight and anything that handles devices' safety limits such as DualSense rumble).
- **Other families.** A contributor's live-built game reaching other families should go through a normal pull request and review, as rule 8 intends.
