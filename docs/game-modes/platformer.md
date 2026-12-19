# Platformer basics checkpoint

Status: **decided for this prototype**, requested by the user on 2026-10-12. The broader physical-first family platform and its architecture remain open.

The user selected a Mario-like platform game to prove Pi TV presentation, USB PS5 controller input and a simple deterministic game loop. Original level geometry and placeholder symbols; no Nintendo assets. The user first requested black and white shapes and symbols, then chose a picture-book ink and watercolour style with the children's drawings and a stylised family photo as background (see Decisions below).

Five levels (the director's Live panel chooses the one a round starts on), each one fixed room, up to four players (each controller is a player; the keyboard splits into two halves for two players), each with their own child-made character, solid platforms (floating ones sway sideways and carry players standing on them), variable-height jumps, run, optional shared diamonds, forgiving respawns and a finish flag. Everyone currently playing must reach the flag. Pause on lost window focus or controller disconnect; restart restores the level. Keyboard is a development fallback, with controller input kept device-specific in diagnostics.

This isolated TypeScript/Canvas prototype does not select the eventual platform framework. Sound cues (start, jump, fall, diamond, win) play from world changes, using the family's recorded voice takes where present and synthesised tones otherwise; M mutes. No AI, camera, microphone, cloud service, session persistence or arbitrary generated code is involved. A [director](../director.md) page on a laptop picks the game, starts each round and names the players; the TV can also start itself. Drawing/object interpretation and richer parent direction remain future work.

**Level 5** (a boss fight): a boss with a club paces the whole room, raises the club and slams it on the ground; the slam and his body each take a heart from a player (three each, shown top left), a player with none goes back to the start, and landing on his head takes strength off him (shown top right); the level is won when it is gone.

**Level 3** (a third drawing): a spiky ball swings low over the ground and sends a player back to the start, and three little men walk the whole room: landing on one bounces and he leaves the level, touching one from the side sends a player back; a small platform with a star stands out of its reach. **Level 4** (a second drawing): little men pace along the ground, two holes, a swinging ball and vacuum cleaners; touching a man, the ball or falling sends a player back.

**Level 2** (from a child's drawing): vacuum cleaners sit in the ground and carry whoever stands on them up, and sink back when empty; balls swing from the ceiling like pendulums, and one that touches a player sends them back to the start. **The third level** has a spiky ball swinging low over the ground and a small platform. **The fourth level** (a second drawing) adds little men who pace along the ground and must not be touched, and a spiky ball over a long ledge; touching either sends a player back to the start. A new round starts at level 1; finishing a level leads to the next (after the last level, back to level 1) on a new press of ✕ or Options, Enter, or the button.

Controls: arrows move, Space jumps, Shift runs. USB DualSense: stick or d-pad moves, ✕ jumps, R2 or □ runs, Options pauses.

Acceptance: a real USB DualSense can move, jump, run and pause on the Pi; disconnect pauses; HDMI presentation starts from the desktop session; play and startup work without internet. Automated physics and synthetic controller tests support this, but do not replace the physical play test. Record the actual results in [the Pi runbook](../pi-setup.md).

## Decisions

Choices the user made are marked *user*. The rest were the model's and can be revisited.

- **First game** (*user*). A Mario-like platformer with USB PS5 controller input was the first hardware checkpoint. It is an isolated TypeScript and Canvas prototype with a deterministic fixed-tick world, and it does not select the platform's architecture.
- **Look** (*user*). A picture-book ink and watercolour style, from a children's book page used as reference only, with the latest family photo (the games cupboard) stylised locally as the background. The drawings, the photo and the voice takes are family assets kept in the Pi's data folder, never committed. Without them the game falls back to outlines.
- **Sound** (*user*). Short synthesised cues follow world changes. The family's recorded Dutch voice takes (Begint, Springen, Vallen) replace the tones for start, jump and fall.
- **Moving platforms and two players** (*user*). Platform positions are a pure function of the world tick, so replays stay deterministic. Each controller is a player, and the keyboard splits into two halves that join on first press.
- **No restart on △** (*user*). The DualSense's triangle button does nothing in the platformer, because a press while playing restarted the level. Restarting stays on the keyboard's R, the TV's button and the director's Stop and Start.
- **Levels from drawings** (*user*). Children's drawings become levels, listed in `LEVELS` in `src/world.ts`. A new round starts at level 1, and finishing a level leads to the next (the first again after the last) on a new press of ✕ or Options after 1.2 seconds, Enter, or the button. The director has a Level list under Live, saved with the family.
- **Level rules.** A vacuum cleaner carries a player up while someone stands on it. A swinging ball or a little man sends a player back to the start, and they hurt a little less far out than they are drawn. Little men can be jumped on: landing on a head bounces the player, and a stomped man stays away until the round restarts (*user*). Where a drawing's mark was unclear, the model left it out (an arrow, a vertical line, hatched scribbles) and said so.
- **Boss level.** Each player has three hearts and the boss eight strength. He raises his club for a second, slams it for a third of a second with a shockwave 200 pixels to each side, and rests, in a seven-second cycle. Landing on his head takes one strength. The numbers are guesses and the level was checked only with a scripted bot.
- **Not yet checked.** None of the levels has been played by a person, tried with a real DualSense, or deployed to the Pi.
