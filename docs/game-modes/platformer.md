# Platformer basics checkpoint

Status: **decided for this prototype**, requested by the user on 2026-10-12. The broader physical-first family platform and its architecture remain open.

The user selected a Mario-like platform game to prove Pi TV presentation, USB PS5 controller input and a simple deterministic game loop. Original level geometry and placeholder symbols; no Nintendo assets. The user first requested black and white shapes and symbols, then chose a picture-book ink and watercolour style with the children's drawings and a stylised family photo as background (see decisions 36 and 37).

Four levels, each one fixed room, up to four players (each controller is a player; the keyboard splits into two halves for two players), each with their own child-made character, solid platforms (floating ones sway sideways and carry players standing on them), variable-height jumps, run, optional shared diamonds, forgiving respawns and a finish flag. Everyone currently playing must reach the flag. Pause on lost window focus or controller disconnect; restart restores the level. Keyboard is a development fallback, with controller input kept device-specific in diagnostics.

This isolated TypeScript/Canvas prototype does not select the eventual platform framework. Sound cues (start, jump, fall, diamond, win) play from world changes, using the family's recorded voice takes where present and synthesised tones otherwise; M mutes. No AI, camera, microphone, cloud service, session persistence or arbitrary generated code is involved. A [director](../director.md) page on a laptop picks the game, starts each round and names the players; the TV can also start itself. Drawing/object interpretation and richer parent direction remain future work.

**Level 3** (decision 116, a third drawing): a spiky ball swings low over the ground and sends a player back to the start; a small platform with a star stands out of its reach. **Level 4** (decision 115, a second drawing): little men pace along the ground, two holes, a swinging ball and vacuum cleaners; touching a man, the ball or falling sends a player back.

**Level 2** (decision 114, from a child's drawing): vacuum cleaners sit in the ground and carry whoever stands on them up, and sink back when empty; balls swing from the ceiling like pendulums, and one that touches a player sends them back to the start. **The third level** (decision 116) has a spiky ball swinging low over the ground and a small platform. **The fourth level** (decision 115, a second drawing) adds little men who pace along the ground and must not be touched, and a spiky ball over a long ledge; touching either sends a player back to the start. A new round starts at level 1; finishing a level leads to the next (after the last level, back to level 1) on a new press of ✕ or Options, Enter, or the button.

Controls: arrows move, Space jumps, Shift runs. USB DualSense: stick or d-pad moves, ✕ jumps, R2 or □ runs, Options pauses.

Acceptance: a real USB DualSense can move, jump, run and pause on the Pi; disconnect pauses; HDMI presentation starts from the desktop session; play and startup work without internet. Automated physics and synthetic controller tests support this, but do not replace the physical play test. Record the actual results in [the Pi runbook](../pi-setup.md).
