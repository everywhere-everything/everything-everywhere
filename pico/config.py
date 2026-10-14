# Where the Pi is and how the panel is wired. Change these to match the box you build.

# The Pi's name or address. A home's own address belongs in wifi_secrets.py as SERVER_HOST, which wins over this.
SERVER_HOST = 'machine-room.local'
SERVER_PORT = 8080

# One push button per engine part: GPIO pin -> button -> GND. The Pico's internal pull-ups are used,
# so no resistors are needed. Pin numbers are GP numbers, not physical pin numbers.
BUTTONS = {
    'red': 16,
    'yellow': 17,
    'green': 18,
    'blue': 19,
}

# NeoPixels (the 12-LED ring or the 8-LED stick): data in on this pin, power from VBUS (5 V) and GND.
# Set NEOPIXEL_PIN to None when none is attached.
NEOPIXEL_PIN = 0
NEOPIXEL_COUNT = 12
# The RGBW stick takes four bytes per LED; the ring and the WS2812B LEDs take three.
NEOPIXEL_BYTES = 3

# The Grove vibration motor buzzes each time the malfunction gets worse. Set to None when none is attached.
VIBRATION_PIN = None
