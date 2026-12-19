---
name: platformer
description: Change, test and preview the platformer, and add or replace the family's drawings, background photo and voice takes it uses. Use for platformer rules, characters, art, sound or player joining.
---

# Platformer

Rules and controls are in [the platformer spec](../../../docs/game-modes/platformer.md); the look and the family art are in the spec's Decisions section. Load `game-design` too when the change alters how the game plays.

## Code

- `app/games/platformer/tv/src/`: `world.ts` (pure fixed tick), `render.ts`, `sound.ts`, `input.ts`, `main.ts`; tests in `app/games/platformer/tests/*.test.mjs`; the director panel in `app/games/platformer/director/`, the level list the server and director use in `app/games/platformer/levels.ts`.
- Built by type stripping, not Vite: `app/games/platformer/tv/build.mjs` copies every `app/shared/*.ts` beside the game and rewrites their imports (`../../../app/shared/protocol.ts` becomes `protocol.js`). Shared file names must not clash with the game's own, and it does not typecheck. It copies only `app/shared/`, and rewrites only `#shared/` and `./` imports: the game cannot import `#games/…`, and a shared file the platformer loads may import from a game folder only with `import type`, which stripping removes. `app/shared/plans.ts` imports the cockpit's roles as a value, so the platformer must not load it. Node's type stripping rejects TypeScript parameter properties (`constructor(readonly x)`).
- Floating platforms sway via `platformsAt(tick)` and diamonds ride them via `starsAt(tick)`, pure functions of the tick. Use these, not `PLATFORMS`/`STARS`, wherever positions matter. Swaying platforms are cached as sprites; only the ground is in the static scenery.
- Player ids start with the player number (`1:pad0`, `2:arrows`) because the world sorts ids to assign slots. Controllers take the first slots; each keyboard half joins as the next player on first press, so one person alone is player 1. Every active player must reach the flag, so an accidental join needs a reload.
- Levels: `LEVELS` in `src/world.ts` holds each level's platforms, diamonds, sways, vacuum cleaners (`lifts`, which rise while someone stands on them) and swinging `balls`; `World.level` and `World.lifts` carry the state, and `platformsAt`, `starsAt` and `ballsAt` take the level. A new level is a new entry in `LEVELS`, a check that scripted input can win it (see the level 2 test), and the picture comes from `render.ts` with no change. A finished level moves on with `nextLevel` after a new ✕ or Options press (`crossPressed`, `pausePressed`), because no controller button restarts a round.
- Session `round` grows on every start; the TV restarts the level when it sees a new round, and asks to start only once per waiting screen because held buttons repeat every frame.
- Sound: `cues(before, after)` derives jump, diamond, rescue and win from one tick's change; `SoundBoard` synthesises tones, or plays a random family take for the cue (never the same twice in a row). `start` fires on the first tick and after every restart; `fall` fires when feet drop 20 px below the ground, and the respawn is silent.

## Look

Picture-book ink and watercolour: loose dark ink lines with deterministic wobble (`noise()`, so nothing shimmers), translucent washes offset from the line, warm paper `#f7f2e7`, brick red with white polka dots, ochre, wood, URW Gothic (installed on the Pi; no web fonts). Static scenery is painted once offscreen. The children's book page behind the style is a reference only: never store it, copy its characters or trace it.

## The family's art and voices

Never commit drawings, photos or voices. On the Pi they live in the data folder (`~/machine-room/data/family-art/`): the setup page's Family art and voices panel uploads them (pictures become PNG, drawings get their white paper made transparent by `cutOutPaper`, recordings become mono WAV), and `yarn deploy` sends what `.local/family-art/` holds that the Pi lacks. The server serves them at `/family-art/` and lists takes at `/family-art/sounds.json`; allowed names are in `app/shared/family-art.ts`. `yarn dev` reads `.local/family-art/` directly. The build and image hold none. The game falls back to outlines, paper and tones when a file is missing. `.local/` is not backed up: the iCloud originals plus the scripts below rebuild it.

- **Getting photos**: the parent saves them to a shared folder on the Mac (HEIC). Convert with `sips -s format jpeg`, then `magick -auto-orient`, or coordinates refer to the sideways image.
- **Characters**: `CHARACTERS` in `render.ts` maps player slots to drawings (`player.png`, `player2.png`) with the body's position as fractions of the image (so the hitbox fits the body, not protruding details), the way the child drew it facing, and a finish: `green-wash` for line drawings (painted at runtime by `paint()`: `source-in` once for the silhouette, then `source-atop` per blotch), `as-painted` for painted ones. A slot without its own file borrows the first character. Update the fractions when art is replaced and check a screenshot. Keep the child's lines and shapes; do not restyle.
- **Cut-outs**: `tools/art/cutout-polygon.sh` with a hand-traced outline (player 2 was traced over a labelled grid, `.local/family-art/sources/player2-outline.txt`, because colour masks could not separate yellow paint from yellow card).
- **Background**: `tools/art/stylise-background.sh <photo> [crop-top-fraction]` (16:9 crop, kuwahara wash, light ink edges; this ImageMagick lacks HEIC, so convert with sips first). Pick the crop so a real shelf or floor sits at the ground line (y 620 of 720).
- **Voice takes**: `tools/art/split-sounds.py <recording> <jump|fall|start>` splits a phone recording into takes (silence at -35 dB, clicks quieter than -15 dB peak dropped, normalised to -3 dB, Opus `.ogg` in `.local/family-art/sounds/`); the server lists them in `/family-art/sounds.json`.
- **Where the current files came from**: in the ignored `.family` file.

## Preview and test

- `yarn test` from the repo root. A stale `dist` silently shows the old renderer, so build first.
- Still preview: copy `dist/platformer` to `.local/tmp/preview-dist`, add a `preview.html` that calls `render()` with a hand-built world, and screenshot with headless Chrome.
- Live: `yarn dev`, open `http://127.0.0.1:8080/tv/`. Chrome on the Mac blocks sound until a click; press R after clicking to hear the start cue. Headless `--dump-dom` cannot verify playback.
