# Draw the World — candidate first demonstrator

**Status:** concept; not yet approved as first implementation.

## Core loop

A character moves autonomously according to predetermined rules. Children draw terrain on paper or arrange household objects (cutlery, cups, LEGO, etc.) under a camera. The arrangement becomes geometry and/or fictional objects in a playable level. The TV shows the character traversing the world. Players physically alter the environment to overcome obstacles; the gamekeeper helps interpret novel inventions and rules.

## Key distinction

The character's movement is **not primarily joystick-driven**. The children influence the world by constructing or drawing it. The runtime executes consistent physics/rules, while AI can assign fictional meaning to new shapes or objects.

## Example

A spoon becomes a bridge, a cup becomes a portal, a drawn spiral becomes a wind tunnel. The camera sees physical placement; geometry detection estimates boundaries; the gamekeeper suggests semantics; parent can approve/override; deterministic simulation moves the character.

## Implementation concept

1. Calibrate overhead webcam and play area.
2. Capture still frame on explicit command; avoid persistent cloud video.
3. Local computer vision estimates lines, edges, obstacles and changed regions.
4. Interpret ambiguous semantics with model assistance **only if enabled**, with confidence and parent confirmation.
5. Convert approved interpretations into validated world objects and rules.
6. Run deterministic simulation and render responsive 2D feedback on TV.
7. Provide graceful manual annotation if vision fails.

## Thin vertical slice proposal

Start with a fixed camera and **one** type of input (bold marker lines on paper OR 2–3 distinct physical objects), a single autonomous character, a few known physics objects and a parent approval/override screen. Add semantic invention and mixed-object recognition only after geometry works reliably.

## Acceptance questions

- Can a child change the level physically and see a consistent effect within a few seconds?
- Can the parent correct an incorrect interpretation in one action?
- Can a surprising invention be given a new rule without destabilizing the simulation?
- Does the game feel like creative construction rather than a conventional video game?
