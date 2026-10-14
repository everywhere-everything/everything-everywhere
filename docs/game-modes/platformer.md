# Platformer basics checkpoint

Status: **decided for this prototype**, requested by the user on 2026-10-12. The broader physical-first family platform and its architecture remain open.

The user selected a Mario-like platform game to prove Pi TV presentation, USB PS5 controller input and a simple deterministic game loop. Original level geometry and placeholder symbols; no Nintendo assets. The user first requested black and white shapes and symbols, then chose a picture-book ink and watercolour style with the children's drawings and a stylised family photo as background (see decisions 36 and 37).

One fixed room, up to four players (each controller is a player; the keyboard splits into two halves for two players), each with their own child-made character, solid platforms (floating ones sway sideways and carry players standing on them), variable-height jumps, run, optional shared diamonds, forgiving respawns and a finish flag. Everyone currently playing must reach the flag. Pause on lost window focus or controller disconnect; restart restores the level. Keyboard is a development fallback, with controller input kept device-specific in diagnostics.

This isolated TypeScript/Canvas prototype does not select the eventual platform framework. Sound cues (start, jump, fall, diamond, win) play from world changes, using the family's recorded voice takes where present and synthesised tones otherwise; M mutes. No AI, camera, microphone, cloud service, session persistence or arbitrary generated code is involved. A [director](../director.md) page on a laptop picks the game, starts each round and names the players; the TV can also start itself. Drawing/object interpretation and richer parent direction remain future work.

Controls: arrows move, Space jumps, Shift runs. USB DualSense: stick or d-pad moves, ✕ jumps, R2 or □ runs, Options pauses, △ restarts.

Acceptance: a real USB DualSense can move, jump, run, pause and restart on the Pi; disconnect pauses; HDMI presentation starts from the desktop session; play and startup work without internet. Automated physics and synthetic controller tests support this, but do not replace the physical play test. Record the actual results in [the Pi runbook](../pi-setup.md).
