# The cockpit's repair panel: a Pico WH on a battery pack, with coloured buttons and NeoPixels.
# It joins the home Wi-Fi, connects to the Machine Room server and sends a repair for each button press.
import time

import machine
import network

import config
import wifi_secrets
from panel import Debouncer, HELLO, PREFLIGHT_ACK, lab_lights, latest_lab, latest_preflight, latest_view, lights_for, preflight_lights, repair_message
from ws import Client, Closed

led = machine.Pin('LED', machine.Pin.OUT)
buttons = {colour: machine.Pin(pin, machine.Pin.IN, machine.Pin.PULL_UP) for colour, pin in config.BUTTONS.items()}
debouncers = {colour: Debouncer() for colour in buttons}

pixels = None
if config.NEOPIXEL_PIN is not None:
    import neopixel
    pixels = neopixel.NeoPixel(machine.Pin(config.NEOPIXEL_PIN), config.NEOPIXEL_COUNT, bpp=config.NEOPIXEL_BYTES)

motor = machine.Pin(config.VIBRATION_PIN, machine.Pin.OUT) if config.VIBRATION_PIN is not None else None


def show(colours):
    if not pixels:
        return
    for i, colour in enumerate(colours):
        pixels[i] = colour + (0,) if config.NEOPIXEL_BYTES == 4 else colour
    pixels.write()


def join_wifi():
    wlan = network.WLAN(network.STA_IF)
    wlan.active(True)
    # Power saving makes the Pico W slow to answer; the panel runs on a battery pack big enough not to care.
    wlan.config(pm=0xa11140)
    if not wlan.isconnected():
        wlan.connect(wifi_secrets.SSID, wifi_secrets.PASSWORD)
        for _ in range(40):
            if wlan.isconnected():
                break
            led.toggle()
            time.sleep_ms(250)
    if not wlan.isconnected():
        raise OSError('Wi-Fi did not connect')
    print('Wi-Fi:', wlan.ifconfig()[0])


def run():
    host = getattr(wifi_secrets, 'SERVER_HOST', config.SERVER_HOST)
    client = Client(host, config.SERVER_PORT)
    client.send(HELLO)
    print('Connected to', host)
    led.on()
    view = None
    preflight = None
    lab = None
    preflight_since = 0
    flash = None
    buzz_until = 0
    last_ping = time.ticks_ms()
    while True:
        now = time.ticks_ms()
        before = view
        messages = client.receive()
        view = latest_view(messages, view)
        was = preflight['part'] if preflight else None
        preflight = latest_preflight(messages, preflight)
        lab_before = lab
        lab = latest_lab(messages, lab)
        # The lab asks for a buzz by counting up; joining the lab part-way through does not buzz.
        if lab and lab_before and lab['buzz'] > lab_before['buzz']:
            buzz_until = now + 400
        # The room wakes up: a buzz, the lights fill, and the panel tells the server it answered.
        if preflight and preflight['reached'] and preflight['part'] == 'together' and was != 'together':
            preflight_since = now
            buzz_until = now + 300
            client.send(PREFLIGHT_ACK)
        # A rising malfunction means the fault has been left too long: buzz in the repairer's hands.
        if motor and view and before and view.get('malfunction', 0) > before.get('malfunction', 0):
            buzz_until = now + 400
        if motor:
            motor.value(1 if time.ticks_diff(buzz_until, now) > 0 else 0)
        for colour, pin in buttons.items():
            if debouncers[colour].update(pin.value() == 0, now):
                client.send(repair_message(colour))
                flash = (colour, now + 150)
        if preflight:
            show(preflight_lights(preflight, config.NEOPIXEL_COUNT, time.ticks_diff(now, preflight_since)))
        elif lab:
            show(lab_lights(lab, config.NEOPIXEL_COUNT, now, flash))
        else:
            show(lights_for(view, config.NEOPIXEL_COUNT, now, flash))
        # Saying hello again now and then keeps the connection busy, so a dead link is noticed.
        if time.ticks_diff(now, last_ping) > 20000:
            client.send(HELLO)
            last_ping = now
        time.sleep_ms(10)


while True:
    try:
        join_wifi()
        run()
    except (OSError, Closed) as error:
        print('Reconnecting after:', error)
        led.off()
        show([(0, 0, 0)] * config.NEOPIXEL_COUNT)
        if motor:
            motor.value(0)
        time.sleep(2)
