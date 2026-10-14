---
name: game-design
description: How to design, critique and improve Machine Room games (cockpit, Firefly Jar, platformer, new modes) for a family playing in a real room. Use when proposing new mechanics, rebalancing, reacting to a play test, inventing a game mode, or judging whether a change makes play better. Pair with the game's own skill or spec for the code.
---

# Game design for Machine Room

The audience is a family in their living room: children of mixed ages, a parent who directs and plays, a TV, and whatever devices are around. The games exist to make shared memories ([vision](../../../docs/vision.md), [principles](../../../docs/principles.md)). Good design here is judged by what happens in the room, not on the screen.

## Who decides

- The user decides rules. An agent proposes, explains the trade-off, and records the answer in `docs/decisions.md`. Larger features go in `docs/proposals/` first.
- Say when an idea is the model's own, and list what it resembles (Keep Talking and Nobody Explodes, Spaceteam, a playground game). Record it in [credits](../../../docs/credits.md). Mechanics and genres are common ground; names, levels, art and text of other games are not ([ethics](../../../docs/ethics.md)).
- A play-test report from the user outranks theory. Ask what the children did, said and laughed at before changing numbers.
- When a request conflicts with a written principle, say so once and follow the user. Example: [ethics](../../../docs/ethics.md) says "no losing, no timers that punish", while the cockpit now has a two-minute flight and asteroid crashes because the user chose them after a play test (decisions 70 and 75). Keep consequences mild and quick to recover from (a crash keeps the rings, a new flight is one press away) rather than reverting the user's choice.

## What makes a Machine Room game work

1. **The room is the board.** Movement, objects, seats and the space between people matter more than the screen. Ask: what do bodies do? Who walks, points, fetches, shouts?
2. **Talking is the mechanic.** Split information so players need each other: one sees, the other acts (the pilot reads the mission, the repairer cannot see which part). Never leak the secret to the side that should be told. Give the talker a vocabulary ("more, less, stop", colours, objects children know).
3. **Co-operative first.** Everyone wins or loses together; the opponent is the situation (a broken engine, an owl, rain), not another child.
4. **Readable at a glance, from a sofa.** Big shapes, colours with names, one clear state at a time (one fault at a time). A five-year-old who cannot read should still know what is happening: colour, icon, sound, narration and rumble say the same thing.
5. **Every action answers.** A press, a shown object or a turned dial always gets a response, including "that did nothing" (decision 75). Silence feels broken.
6. **Pressure from time, not punishment.** Problems get worse while ignored and calm the moment they are fixed. Escalation should be visible and felt (shaking, lights, rumble), so players know why things went wrong.
7. **Short rounds, instant restart.** Minutes, not tens of minutes. Swapping roles between rounds keeps it fair across ages.
8. **Mixed ages.** The same round should hold a toddler and an older child: give roles of different difficulty, accept generous input (dead zones, tolerances, "on trust" fallbacks), and let the parent stand in for any missing skill or device.
9. **The parent is a lever, not a referee.** Give the director a few dramatic controls (break something now, fix everything, release fireflies, wake the owl) and let the storyteller use the same levers. A lever is a plan-allowed move, never code.
10. **Any kit can play.** Design roles as needs (`shared/binding.ts`, `shared/capabilities.ts`), offer a fallback for every device, and keep the smallest kit (TV, Pi, keyboard, parent) playable. But use each device for what only it can do: DualSense gyro, triggers, light bar and rumble; Stream Deck pictures; phone camera and tilt; the Pico panel's buttons and lights.
11. **Funny failure.** A crash, a sneeze of sparks, a horn: failure should make children laugh and try again, not feel judged. No scores against each other, no streaks, nothing that nags.
12. **Safe in a room.** Remind players to hold controllers firmly in motion games, keep clear of the TV, avoid rapid full-screen flashing. No child names, images or voices leave the house.

## Working method

1. **Name the experience goal** in one sentence about the room: "the repairer runs to the kitchen for a banana while the pilot shouts directions". If the change does not serve such a moment, question it.
2. **Find the loop**: what the players notice, decide, do, and how the game answers. Write it down for each role. Look for a role with nothing to do (the repairer while the engine is fine), a role that can do it alone (the talking breaks), or an answer that comes too late.
3. **Pick the smallest change** that fixes the loop. Prefer a tunable number or a plan parameter over a new system; prefer a new use of an existing device over a new device.
4. **Offer two or three options** with what each does in the room, its cost and its risk, and recommend one. Mark them as proposed until the user picks.
5. **Build it deterministic**: rules in the game's pure `world.ts`, timings as named constants or plan parameters, a replay test per rule. Narration, phones and lights only read the world.
6. **Prepare the play test**: what to watch for (who talks, who waits, where children get stuck, what they laugh at), which numbers might need tuning, and what is not yet checked on real hardware. Leave a note in `docs/handovers/` when it needs the family.
7. **Record** the decision, update the mode's spec in `docs/game-modes/`, and update credits.

## Critique checklist

Use it on a proposal or a play-test report.

- What does each player do with their body and voice, minute by minute? Is anyone idle for more than about ten seconds?
- Does any player need the other to succeed? Could a child play both roles alone?
- Can a non-reader follow it? Is every state shown in more than one sense?
- What happens on a wrong input? Does it answer, and is the answer kind?
- How does it get harder, and can players see why?
- How long is a round, how fast is a restart, and when do roles swap?
- What can the parent change mid-round, and what can the storyteller change?
- Which devices does it need, what is the fallback for each, and does the smallest kit still play?
- Which device feature only this game uses? Is a device being reduced to generic buttons?
- What does it resemble, and what was taken from it?
- What has not been tried with real hardware or real children?

## Pitfalls seen so far

From the user's decisions; the reasons behind them were not always recorded, so ask before generalising.

- After a play test the user removed wrong repairs (a wrong attempt now does nothing and the phone says so), made an open fault ever harder to fly, showed the mission on the TV in words with the part's colour, and let asteroids end a flight (decision 75). The cost of a fault is time, not blame.
- The user replaced a fixed goal of twelve rings with a timed flight scored by rings, keeping the best score (decision 70).
- The repairer's phone shows only the kind of job, so the pilot still has to say which part or object (decision 75). Check that split on every screen and message, including the view sent to phones.
