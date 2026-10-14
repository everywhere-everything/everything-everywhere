# First Pi playable: Beacon Rescue

Status: **unapproved alternative, superseded for the first hardware checkpoint**. The user subsequently selected a USB-controller [platformer](../game-modes/platformer.md). The proposal below is retained for future physical-first adventure work; its architecture is not approved.

## What we are proving

A family can play a short physical adventure with the Pi showing its consequences on a TV. Children invent uses for household objects; a parent makes those ideas playable and can move freely between directing and joining in. This first checkpoint tests the local game loop, deterministic rules, parent intervention and Pi presentation. Camera recognition, AI interpretation and advanced controller features require later, separate evidence.

## Three candidates

| Candidate | Family interaction | First technical proof | Tradeoff |
| --- | --- | --- | --- |
| **Beacon Rescue — recommended** | Build a rescue route from paper, cushions and small objects. Parent confirms invented tools and their effects. | Pi TV presentation, deterministic consequences, undo/pause and physical invention. | Manual interpretation; does not prove sensing or AI. Fewest hardware prerequisites. |
| **Draw the World** | Draw bold bridges on paper; an autonomous creature follows the interpreted route. | Fixed-camera geometry extraction and consistent movement, with parent correction. | Strong construction loop, but camera placement, lighting and recognition add setup and failure modes. See [mode spec](../game-modes/draw-the-world.md). |
| **The Lost Signal** | Search the room with a fictional scanner and invent a beacon from found objects. | One device-specific mechanic: DualSense tilt or Stream Deck Mini changing LCD symbols, selected after a capability test. | More direct device proof; depends on actual available hardware and Linux support. Keyboard simulation supports development but does not verify that device. |

## Recommended playable loop

An original little creature is stranded across three locations: a broken crossing, a dark passage and a silent lighthouse. The screen shows its progress; the family constructs the rescue in the room.

1. The creature presents the current problem. No countdown or required reading speed.
2. Children choose, arrange or draw a prop and explain what it does. A spoon might be a bridge; a sock might be a flying rescue balloon.
3. The parent accepts a name and chooses a supported effect: **cross**, **illuminate**, or **signal**. An invented balloon can provide crossing just as a bridge can. Effects are explicit and consistent; unsupported ideas become parent-negotiated interpretations rather than executable new rules.
4. A validated action changes the scene. A short animation shows the consequence, then stops to invite more physical play.
5. Three solved obstacles bring the creature home. The family performs its own final beacon signal.

The parent can pause, undo the last accepted invention, repeat a cue or restart. They can frame challenges as dungeon master, build props as inventor, participate as co-player, or observe while the family chooses. Intervention takes one keypress. Initial public prompts contain no director secrets; a private phone interface is a separate follow-up decision.

## Illustrative 30-minute family session

| Time | Experience | Parent participation |
| --- | --- | --- |
| 0–3 min | Meet the creature and gather ordinary, age-appropriate props. | Set the tone and demonstrate one action. |
| 3–7 min | Discover the broken crossing; suggest several ways across. | Co-player or character performer. |
| 7–15 min | Build and name a tool; see it change the world. | Confirm its effect, then return to building. |
| 15–23 min | Solve darkness and the silent beacon using new inventions. | Observe, offer a clue or undo a mistaken interpretation. |
| 23–28 min | Combine the family’s props into a rescue signal and finish. | Join the finale. |
| 28–30 min | Retell the inventions together. No automatic recording or saving. | Invite reflection. |

The first build targets **10–15 minutes** using the same three obstacles; more building and roleplay can extend it to this 30-minute session. The runtime does not enforce these timings.

## Minimal architecture for review

All choices below are **proposed for this prototype only**, not platform commitments:

- **Presentation:** TypeScript + Vue 3 Composition API, simple HTML/CSS/SVG scenes. No physics or graphics engine needed for this loop. Keep the state in one small module; add Pinia only if a later slice needs it.
- **Rules:** a pure reducer accepts a closed set of commands and returns the next state. Commands include `acceptInvention`, `pause`, `resume`, `undo`, and `restart`; each has validated fields and legal state transitions. Accepting an invention while paused, after completion or for an already solved obstacle is rejected. Undo restores the preceding gameplay state, including the invention list.
- **State and presentation contract:** state contains scene, solved obstacles, accepted inventions and paused/completed status. Rendering reads state; animation completion never determines puzzle success. Keyboard handlers and a simulated-input panel call the same command validator. Untrusted prop names render as text.
- **Runtime:** one local browser session on the Pi, served from a production static build over loopback. No runtime backend, network pairing, accounts or database. Build tooling runs on the development machine using yarn; the Pi receives a reviewed static artifact. A Python standard-library HTTP server is a candidate local server, subject to confirming Python is installed.
- **Parent control:** keyboard shortcuts plus a deliberately opened control panel for effect selection, pause and undo. Closing the panel returns focus to the game. There are no private plot notes in this checkpoint. A phone director view would need a new transport, pairing and permission review.
- **Privacy:** session state lives only in memory. No telemetry, recordings, cloud calls, external fonts/assets or automatic session persistence. Reload starts a new game. No AI provider or model-generated executable code.
- **Device boundaries:** keyboard input and HDMI presentation are the initial real hardware paths. Later adapters must expose device-specific capabilities: DualSense gyro/touchpad/haptics/triggers/light bar; Stream Deck Mini LCD updates/key events; webcam still capture/calibration/interpretation. Mark each capability simulated, untested, tested or unavailable. Do not claim advanced device support from a keyboard test.

## Power and setup gate

The pack names Pi 5, but the user’s actual board model is **unresolved**. The reported supply is 5 V / 1 A (5 W); exact model and connector are unknown.

If the board is Pi 5, that supply is insufficient for the documented requirements. Raspberry Pi documents a good-quality USB-C 5 V / 3 A supply to boot, with USB peripherals limited to 600 mA; a supported 5 V / 5 A USB-PD supply increases that limit to 1.6 A. The official 27 W supply provides 5.1 V / 5 A. Use a suitable supply before assessing game or peripheral stability; do not override power limits to compensate for an undersized adapter. A charger’s total wattage alone does not establish its supported 5 V current.

Sources checked 2026-10-12: [Raspberry Pi hardware and power documentation](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html#power-supply), [Pi 5 USB power limits](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html#maximum-power-output), [official 27 W supply specifications](https://www.raspberrypi.com/products/27w-power-supply/). These document requirements; this project has not tested a board or supply.

Before installation, confirm model, suitable power, OS/storage, HDMI cable/display and keyboard. OS version, browser version, audio availability and cooling remain unverified. Installation instructions must match that actual setup. No remote access or deployment is authorized merely by writing this proposal.

## Implementation stages after approval

1. Build the deterministic three-scene game with simulated commands and automated rule tests on the development machine.
2. Add the parent control loop and keyboard path; verify pause, undo, focus and complete recovery without restarting.
3. Document a reproducible build and manual Pi launch; review the artifact before copying it. Test the real Pi, display and keyboard with internet disconnected.
4. Choose one advanced device for the next checkpoint only after testing its exact capabilities. AI-assisted interpretation remains optional follow-up work behind the same validated commands.

Expected implementation files: one isolated prototype directory containing the Vue app, rule module, synthetic-data tests and package/build configuration; a Pi setup guide; and a hardware results checklist. Exact paths can be set at implementation approval. No full application scaffold is needed.

## Acceptance criteria

- From the documented setup, an adult can start a new game and finish all three obstacles with the internet disconnected. Assets make no external requests.
- Run the Pi game for 30 minutes, completing at least two sessions. Record board/OS/browser, display resolution, supply and observed power/temperature warnings. Pass only with no crash, unexplained reset or undervoltage warning during the run; do not generalize this to untested devices.
- Twenty parent actions each produce visible feedback within 250 ms on the tested Pi/display. Report the measurement method and observed results rather than claiming a target was achieved.
- Replaying identical accepted commands yields identical state. Meaningful tests cover invalid commands, duplicate acceptance, pause/resume, undo at scene boundaries, completed-game behavior and restart.
- A parent pauses in one action, corrects an effect with undo and reacceptance, and returns to co-play without resetting the session.
- During a family trial, players create at least three physical inventions, including one unexpected use accepted through a supported effect. The adult estimates at least half the session is spent handling props, moving or talking together away from the TV. Evaluation is manual and unrecorded by default.
- Reload clears session data. The experience uses no camera or microphone and makes no cloud calls. Only synthetic names/props appear in committed tests.

## Questions before implementation

1. Which Pi model, OS/storage, display, keyboard and optional devices are actually ready, and what is the power supply’s exact output label?
2. Approve Beacon Rescue as the first checkpoint, or select Draw the World / The Lost Signal?
3. Approve the single-browser, local-only TypeScript/Vue architecture and keyboard parent controls for this checkpoint, or is a private phone interface essential immediately?
4. What player age range and story language should the initial prompts target? If unspecified, propose gentle, adult-read-aloud English prompts without age-based difficulty assumptions.

Review required by [AGENTS.md](../../AGENTS.md) and the original start prompts (removed on 2026-10-14). This document bundles a concrete architecture proposal with the slice to make review easier; neither is decided by its inclusion here.
