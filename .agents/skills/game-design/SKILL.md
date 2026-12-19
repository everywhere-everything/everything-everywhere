---
name: game-design
description: How to design, critique and improve Machine Room games (cockpit, Firefly Jar, platformer, new modes) for a family playing in a real room. Use when proposing new mechanics, rebalancing, reacting to a play test, inventing a game mode, or judging whether a change makes play better. Pair with the game's own skill or spec for the code.
---

# Game design for Machine Room

Read [game design](../../../docs/game-design.md) for what makes a game work here, then the mode's spec in `docs/game-modes/`. This skill is how to work with them.

## Who decides

- The user decides rules. Propose, explain the trade-off, and record the answer in the Decisions section of the relevant spec. Larger features go in `docs/proposals/` first.
- Say when an idea is the model's own, list what it resembles, and record it in [credits](../../../docs/credits.md).
- A play-test report from the user outranks theory. Ask what the children did, said and laughed at before changing numbers.
- When a request conflicts with a written principle, say so once, follow the user, and offer to update the principle so the docs agree (as happened with the co-operative rule in [ethics](../../../docs/ethics.md)).

## Working method

1. **Name the experience goal** in one sentence about the room: "the repairer runs to the kitchen for a banana while the pilot shouts directions". If the change does not serve such a moment, question it.
2. **Find the loop**: what the players notice, decide, do, and how the game answers, for each role. Look for a role with nothing to do (the repairer while the engine is fine), a role that can do it alone (the talking breaks), or an answer that comes too late.
3. **Pick the smallest change** that fixes the loop. Prefer a tunable number or a plan parameter over a new system; prefer a new use of an existing device over a new device.
4. **Offer two or three options** with what each does in the room, its cost and its risk, and recommend one. Mark them as proposed until the user picks.
5. **Build it deterministic**: rules in the game's pure `world.ts`, timings as named constants or plan parameters, a replay test per rule. Narration, phones and lights only read the world.
6. **Prepare the play test**: what to watch for (who talks, who waits, where children get stuck, what they laugh at), which numbers might need tuning, and what is not yet checked on real hardware. Leave a note in `docs/handovers/` when it needs the family.
7. **Record** the decision, update the mode's spec, and update credits.

## Critique checklist

Use it on a proposal or a play-test report.

- What does each player do with their body and voice, minute by minute? Is anyone idle for more than about ten seconds?
- Does any player need the other to succeed? Could a child play both roles alone?
- Can a non-reader follow it? Is every state shown in more than one sense?
- What happens on a wrong input? Does it answer, and is the answer kind?
- How does it get harder, and can players see why?
- How long is a round, how fast is a restart, and when do roles swap?
- What can the parent change mid-round,?
- Which devices does it need, what is the fallback for each, and does the smallest kit still play?
- Which device feature only this game uses? Is a device being reduced to generic buttons?
- What does it resemble, and what was taken from it?
- What has not been tried with real hardware or real children?

## Lessons from the user's decisions

The reasons behind them were not always recorded, so ask before generalising.

- After a play test the user removed wrong repairs, made an open fault ever harder to fly, showed the mission on the TV, and let asteroids end a flight. The cost of a fault is time, not blame.
- The user replaced a fixed goal of twelve rings with a timed flight scored by rings, keeping the best score.
- Check an information split on every screen and message, including what is sent to phones.
