# Pico repair panel

MicroPython for a Raspberry Pi Pico WH on a USB battery pack: coloured push buttons for the [cockpit](../../docs/game-modes/cockpit.md)'s engine parts, NeoPixels for the engine's state and, optionally, a vibration motor. It joins the home Wi-Fi and talks to the Machine Room server over a WebSocket.

## Wiring

All pins are set in `config.py`; GP numbers, not physical pin numbers.

| Part | Connect | Default pin |
| --- | --- | --- |
| Red, yellow, green, blue buttons | One leg to the GP pin, the other to GND. Internal pull-ups, no resistors | GP16, GP17, GP18, GP19 |
| NeoPixel ring (12) or stick (8, RGBW: set `NEOPIXEL_BYTES = 4`) | DIN to the GP pin, 5V to VBUS, GND to GND | GP0 |
| Grove vibration motor (optional) | SIG to the GP pin, VCC to 3V3, GND to GND | none (`VIBRATION_PIN = None`) |

Keep the NeoPixels at the brightness in `panel.py` (at most about half): a full-white ring draws more current than a small battery pack likes. Some battery packs switch off when the current is low; if the panel goes dark after a while, try another pack.

## Installing

1. Hold BOOTSEL while plugging the Pico WH into the Mac. Copy the MicroPython firmware for the **Pico W** (`RPI_PICO_W-*.uf2` from micropython.org) onto the `RPI-RP2` drive.
2. Copy `app/devices/pico-panel/firmware/wifi_secrets.example.py` to `app/devices/pico-panel/firmware/wifi_secrets.py` and fill in the home Wi-Fi. It is ignored by git.
3. The panel looks for the Pi as `machine-room.local`. Whether MicroPython finds `.local` names has not been tried; if the panel does not connect, add `SERVER_HOST = '<the Pi's address>'` to `wifi_secrets.py` (the director's Phones panel shows the address).
4. Copy the files onto the Pico, for example with `mpremote` (`pip install mpremote`):

   ```sh
   cd app/devices/pico-panel/firmware
   mpremote cp main.py ws.py panel.py config.py wifi_secrets.py :
   mpremote reset
   ```

   Thonny works too. The test files (`test_*.py`) stay on the computer.
5. The Pico's own LED blinks while joining Wi-Fi and stays on once connected. The director's dashboard shows "Pico panel: connected". `mpremote repl` shows its messages.

## What it does

Each button press sends `{"type": "cockpit-repair", "action": {"kind": "tighten", "colour": ...}}` and flashes the lights in that colour. The lights show the engine but never which part is broken: blue breathing while waiting, soft green while running, an amber light running round while something is broken, more red for each level of malfunction, and a rainbow when landed. After a lost connection it rejoins every two seconds.

During the [preflight](../../docs/proposals/system-check.md) the panel buzzes once as the room wakes up, the strip fills with the world's accent colour and it sends `{"type": "preflight-ack", "part": "pico-panel"}`. The finale lights it fully. Copy the new `panel.py` and `main.py` onto the Pico to get this.

## Tests

`yarn test:pico` runs `test_ws.py` and `test_panel.py` under CPython: the WebSocket framing, debouncing, lights, and the client against the real server (after `yarn build`). The MicroPython-specific parts (`machine`, `network`, `neopixel`) are only in `main.py` and have not been run on a Pico yet.
