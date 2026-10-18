---
name: local-preview
description: Run Machine Room on this computer so the user (or the agent) can check a change in a browser before it goes to the Pi, including the cockpit flow bench, the TV games, the phone and the director. Use when asked to run it locally, show a change, open the flow bench, or check a page by hand or with headless Chrome.
---

# Local preview

Everything runs from the built `dist`, so build first: `yarn build` (about 5 seconds). A preview serves whatever was built last; rebuild after every change you want to see.

## Two ways to run it

| Want | Run, from the repo root | Notes |
| --- | --- | --- |
| A quick look with nothing kept | `node .agents/skills/local-preview/serve.ts [game]` | In-memory store, getting started already done, starts on `game` (default `cockpit`). Port 8099, or `PORT=…`. No Stream Deck, music keyboard or preflight, so devices on this computer are left alone. Nothing is written to `.local/data` |
| The real local Machine Room | `yarn dev` | Builds, then runs `dist/server/main.js` on port 8080 with `.local/data` (the family's local settings, worlds, plans and activity) and every device it finds |

For the agent: start either with `run_in_background`, then wait for it with `curl` on the page you need (a 200) rather than sleeping. Tell the user the URLs and that it keeps running until they ask to stop it. Stop it with `lsof -ti :8099 | xargs kill` (or `:8080`). If the port is taken, an earlier preview is still running: stop it first, because it serves the old build.

## Where to look

With the quick preview on port 8099:

| Page | URL | Notes |
| --- | --- | --- |
| Cockpit flow bench | http://127.0.0.1:8099/director/flow | The cockpit's world, TV picture and both phone screens on one page, without the Pi or the TV. See below |
| Director | http://127.0.0.1:8099/director/ | The Dev lab page links to the flow bench |
| TV | http://127.0.0.1:8099/tv/ | Leads to the chosen game, such as `/tv/games/cockpit/` |
| Phone | http://127.0.0.1:8099/phone/ | Asks for a seat first; the seat is kept in `localStorage` (`machine-room-seat`). The camera needs HTTPS, so camera screens do not work here; the flow bench pretends them |

A game on the TV waits for Start: press it on the director's Live page (or Enter on the TV page).

## The cockpit flow bench

Decision 100 and the [lab document](../../../docs/proposals/lab.md#game-flow-bench). The way to try a cockpit rule, mission text or phone screen before the TV:

1. Pick a moment (a fault just broken, a fault left open, the last seconds) and press Play (Space).
2. Fix it with the pretend devices; only the device cast for that repair counts, the others show as ignored in the timeline.
3. Scrub back or click a time in the timeline to watch it again; doing anything earlier starts a new branch.
4. Change the kit or the plan to see how the cast, the TV's next step and the phones change.

Keys: Space plays and pauses, full stop steps a tick, arrows fly when the pilot is on keys, 1–4 tighten, Shift+1–4 show a colour, `[` `]` turn the dial, H toots.

## Checking with headless Chrome

For a still TV picture, the cockpit skill's preview (`.local/tmp/cockpit-preview/`) is quicker. For a page that needs the server, script Chrome over the DevTools protocol with `ws` from `node_modules`:

- Start Chrome with `--headless --remote-debugging-port=<port> --user-data-dir=<scratch dir> --window-size=1700,1900`, then poll `http://127.0.0.1:<port>/json` until it answers: Chrome can take several seconds to start, and a fixed wait fails.
- `Page.navigate`, wait about 3 seconds, `Runtime.evaluate` to click buttons or set `localStorage`, `Page.captureScreenshot`. Turn on `Runtime.enable` and collect `Runtime.exceptionThrown` and console errors, and report them.
- Kill Chrome afterwards and kill strays before trusting a result: a Chrome left on the same DevTools port is driven instead, with its old tabs (orientation skill).
- Write the script and screenshots in the scratchpad, not the repo.

## Traps

- Pages may not be framed: the server sends `frame-ancestors 'none'`, except for the flow bench's phone page (`FRAMED` in `app/server/src/server.ts`). A new page that needs framing has to be added there, with a test.
- The flow bench is a page of the director app (`app/pages/director/src/flow/Bench.vue`, routed in `App.vue` under the Dev lab). Its phone frame is a separate page, `flow/phone.html`, listed in `app/pages/director/vite.config.ts`; a new separate page there must be added to that list or it is not built.
- Run the server from the repo root: run from a subfolder, it creates a stray `.local/data` there (orientation skill).
- A live picture (Madscan's, or the cockpit engineer's camera on the TV) does not connect between headless Chromes on one computer, even with Madscan's proven code: the offer, answer and candidates pass, then it stays on "connecting". A page with a fake camera (`--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`) still shows the camera opening and colours being read. Each page needs its own Chrome, since a background tab's animation frames stop and the TV's game with them. Watch the signals with `Network.enable` and `webSocketFrameReceived`.
- Hardware (DualSense, Pico panel, Stream Deck, phone cameras and tilt) is not checked by a local preview. Say so rather than claiming it works.
