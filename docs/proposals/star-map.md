# Star map: a pilot who sees, a navigator who knows the way

Status: **decided in part** (decision 111), not built. Written by the model (Claude) on 2026-10-18 from the user's brief: at the start of the game the printer prints a star map; one player is the pilot, one the navigator; the map decides how the pilot should fly, perhaps by symbols, a range of numbers, or a lookup table ("we're at junction XGXG42: left or right?"). The user then chose a route map and a lookup table, a detour for a wrong gate, an engineer as an optional third player, the navigator facing away, a mode of the cockpit named Star map, and a fresh map only when a mission is finished. The rest is the model's design and not decided; what is still open is at the end.

## Experience goal

The navigator sits on the floor with their back to the TV, the star map on their knees and a pencil in their hand; the pilot shouts "a moon with three dots, and the gates are a triangle and a square!"; the navigator's finger finds it and yells "square, square!" just before the craft reaches the fork.

This turns the cockpit's split round. In the cockpit the pilot knows and the engineer acts; here the pilot sees and acts, the navigator knows. Both have to talk: the pilot describes, the navigator answers.

## Prior art

| Work | What it does | Take | Leave |
| --- | --- | --- | --- |
| Keep Talking and Nobody Explodes | One player sees the problem, the others hold a printed manual | The paper as the only source of the answer | Puzzles, manual text, look |
| Rally co-drivers' pace notes | The co-driver reads the route from notes; the driver only sees the road | A navigator calling the next turn just in time | Notation |
| Orienteering, treasure maps | Find the way by matching marks on paper to the world | A route drawn as landmarks | Nothing to leave; common ground |
| Choose-your-own-adventure books | A choice at each fork leads somewhere else | Forks with a consequence | Text, stories |
| Our cockpit (decisions 75, 102) | Flight, rings, asteroids, faults that cost time | The craft, the flight, the levels, the cost of a mistake being time, engine faults when an engineer plays | |

## The loop

| | Notices | Decides | Does | The game answers |
| --- | --- | --- | --- | --- |
| **Pilot** (at the TV) | The beacon ahead and the signs on the gates | What to describe; when to commit to a gate | Describes the beacon, steers through the gate the navigator names | A chime and "on course" through the right gate; a detour through the wrong one |
| **Navigator** (back to the TV) | The pilot's description | Which sign on the map it is, and which gate it points to | Finds it on paper, ticks it off with the pencil, calls the gate | The pilot's chime or groan, and the narrator |
| **Parent** (director) | Both | When to help | Prints a new map, gives more warning, skips a junction | |

| **Engineer** (optional, at the back) | As in the cockpit | As in the cockpit | Fixes engine faults | As in the cockpit |

With an engineer cast, the flight has engine faults as in the cockpit and the pilot talks to two people; without one it has none.

Could one child play both pilot and navigator? Hardly: the navigator has to find on paper what the pilot describes within a few seconds, and from level 4 search a shuffled table, which nobody can do while steering. The start screen still asks the navigator to turn their chair round (decision 111).

## A mission

1. **The map prints.** On the start screen a Stream Deck key, the director or the TV's start asks for a map. The TV draws it from the mission's seed and posts it to `/paper/print`; the start screen shows the printer's state ("printing", "out of paper"). The navigator fetches it. A printer in another room is a run, which is part of the game. The flight starts when the navigator says ready (start, as now).
2. **The map belongs to the mission, not the flight** (decision 111). A crash, a blown engine or running out of fuel flies the same route again with the same sheet; only a finished mission (docking) prints another, so tries cost no paper. The director's "New map" prints one by hand, for a lost or torn sheet.
3. **Flying.** The craft flies a corridor as now, with rings for score between junctions. Every 10 to 15 seconds a **junction**: a beacon with a sign appears far ahead (six seconds' warning at first), then the corridor splits into two or three gates, each marked with a shape. The pilot steers through one.
4. **The right gate**: a chime, "on course", and the navigator ticks the junction off.
5. **The wrong gate** (decision 111): no blame, it costs time. The craft drifts through a short detour (a dust cloud, about eight seconds, the narrator saying "wrong way, turning back") and comes back to the same junction to try again. Every gate answers.
6. **Docking.** After the last junction the dock appears. The clock is fuel: dock before it runs out. The score is the fuel left and the rings; the best is kept, like the cockpit's.

## What the map looks like

The family's printer prints in grey only (decision 89), so nothing on the map may depend on colour: shapes, counts and fills.

- **Signs** are a picture plus a count: a moon, a star, a ringed planet, a comet, a rocket, a sun, each with one, two or three dots. That is 18 signs a non-reader can tell apart and describe ("the comet with two dots"). Older navigators can have **codes** instead (`XG42`): letters and numbers to read out, as in the user's brief.
- **Gates** are marked with shapes (triangle, square, circle), not left and right, because children mix up left and right and the navigator would have to imagine the pilot's view. The pilot finds the shape.
- The same drawing code paints a sign on the TV and on paper, so they always match.

The user chose the route and the lookup table (decision 111): the route for the first levels, the table from level 4. Number bands stay an idea for later.

| Layout | On paper | What the navigator does | Fits |
| --- | --- | --- | --- |
| **Route** (recommended first) | The junctions drawn as a chain of stars from the start to the dock, each sign with an arrow to its gate's shape | Keeps their place with a finger or pencil and calls the next one | Young navigators; losing your place is the funny failure |
| **Lookup table** | The signs in a shuffled list, each with its gate: "at the comet with two dots, take the square" | Searches the list for what the pilot describes | Older navigators; with codes it is the user's "junction XGXG42" |
| **Number bands** | Per stretch of the route, a range: "after the third junction, keep the speed between 4 and 7" | Asks the pilot for the number on the dashboard and says "faster, slower, hold" | A later layer on top of either, closer to the cockpit's pressure dial |

Decoys make later maps harder: signs on the map that never appear, or two signs that differ only by a dot.

## Levels (a sketch)

The numbers are the model's guess, to be tuned in play.

| Level | New |
| --- | --- |
| 1 | Route, two gates, five junctions, six seconds' warning |
| 2 | Three gates |
| 3 | Look-alike signs (the dots matter) |
| 4 | Lookup table instead of the route |
| 5 | Asteroids between junctions |
| 6 | Less warning, more junctions |

Codes in place of pictures would be a plan parameter for older navigators rather than a level, so a younger child can still play level 6 with pictures.

## Any kit can play

- **No printer, or it is out of paper**: the navigator's phone shows the map (tap to tick a junction), or the director's laptop does. The TV never shows it.
- **The pilot** steers with what the cockpit already casts (DualSense, gamepad, tilted phone, arrows).
- **The navigator needs no device at all**: paper, a pencil and a voice.
- The smallest kit: TV, Pi, keyboard and a parent reading the map off the director.

## The information split

The route lives in the world (`world.ts`, from the seed) and on paper. The TV shows the beacon's sign and the gates' shapes, never which gate is right; the pilot's phone shows nothing of the route; the narrator never names the gate. The navigator's phone shows the map only when it is the fallback for paper. As in the cockpit, every screen and message must be checked for a leak, including `CockpitView`.

## Building it, if chosen

- A pure route module (signs, junctions, gates, decoys from a seed and level), used by the world and by the page drawer, with a test that the printed route and the flown route agree.
- The world gains junctions, gates and detours; engine faults run only when the binding casts an engineer. `COCKPIT_ROLES` gains a navigator role, which needs no device (paper), with the navigator's phone or the director as the fallback map.
- The page is drawn in the TV's browser like the lab's printed layouts and sent through the existing printer path. This changes decision 85's "no round wastes paper" only in that a map prints when asked, never in the preflight.
- Signs and gates drawn in the 2D view first; the 3D spike on this branch would show gates in depth better, but the mode does not wait for it.

## Decided (decision 111)

1. Layouts: the route first, the lookup table in later levels.
2. A wrong gate is a detour back to the same junction.
3. An engineer may join as a third player; engine faults run only then.
4. The navigator is asked to face away from the TV, though finding what the pilot describes is what keeps it fair.
5. A mode of the cockpit, sharing its craft, levels and start screen, named Star map (Sterrenkaart).
6. A fresh map only for each finished (docked) mission; tries reuse the sheet.

## Still open

- Whether codes (`XG42`) are a plan parameter for older navigators, as proposed, and what letters they use.
- The level ladder's numbers: junctions, warning, detour length, fuel.
- Number bands as a later layer.
- How the ladder of Star map levels sits beside the cockpit's own six on the start screen and the director.
