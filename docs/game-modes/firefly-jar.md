# Firefly Jar

Status: **decided for the prototype**. The agent's choice of second game, made to use the DualSense's own features, to get the kids moving and to give the parent a director's role on the Stream Deck.

Inspiration and resemblances are in [credits](../credits.md).

## Play

A night garden on the TV. Each child holds a DualSense like a butterfly net: turning it steers their net, and a flick (or ✕ / R2) swishes it. A swish over a firefly puts it in the shared jar at the bottom of the screen; 20 fireflies fill the jar and light up the garden. Co-operative, no timer, no losing.

When the jar is full, ✕ / Options on a controller (or Enter, or the on-screen button) starts another night after a short pause, so presses made while catching do not skip the win screen.

The director (Stream Deck, or the director page) shapes the night:

| Lever | What happens |
| --- | --- |
| Release fireflies | Six more rise from the bushes |
| Rain | Fireflies slow down, hide low under the leaves and are harder to catch |
| Owl | The owl wakes ("Shh…"): any swing makes it hoot and one firefly slips out of the jar, so everyone freezes until it sleeps |
| Catch only | A colour challenge: other colours giggle and dart away |

## The controller as a net

| DualSense feature | Use |
| --- | --- |
| Gyroscope | Turning the controller steers the net (yaw sideways, pitch up and down) |
| Gyroscope and accelerometer | A sharp flick counts as a swish |
| Touchpad | Drag to steer; click to bring a drifted net back to the middle |
| Left stick | Also steers, for anyone who would rather not wave |
| ✕, R2 | Swish |
| Light bar | The player's colour, flashing the colour of each firefly caught |
| Player lights | The player number, as on a PS5 |
| Rumble | A soft buzz that grows as the net nears a firefly; a thump on a catch; a long rumble when the owl hoots |
| Adaptive triggers | R2 stiffens as the jar fills; L2 patters while it rains |
| Mute button light | Pulses while the owl is awake |
| Battery | Shown in the director dashboard |

The controller speaker and true voice-coil haptics are not used yet: both are USB audio channels rather than HID reports.

## Inputs and fallbacks

DualSense controllers are read over USB through WebHID (`app/devices/controllers/dualsense.ts`, `app/devices/controllers/dualsense-hid.ts`). Bluetooth uses different reports and is not supported. Without a DualSense, the mouse is a net, which is how the game was tried on the Mac. Rules live in `app/games/firefly/tv/src/world.ts`: a pure fixed-tick simulation with a seeded random generator, so replays are exact.

## Not yet checked

The motion directions (`AIM` in `controls.ts`), the trigger effect byte layouts and the rumble feel come from the report layout and community research; they need a controller in hand. See [the runbook](../pi-setup.md) for what has been tested.
