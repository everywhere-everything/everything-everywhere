# The panel's logic, kept free of hardware so it can be tested on a computer.


class Debouncer:
    """Turns a noisy button into one press per push: it must read pressed for `settle_ms` in a row."""

    def __init__(self, settle_ms=30):
        self.settle_ms = settle_ms
        self.stable = False
        self.reading = False
        self.since = 0

    def update(self, pressed, now_ms):
        if pressed != self.reading:
            self.reading = pressed
            self.since = now_ms
            return False
        if pressed != self.stable and now_ms - self.since >= self.settle_ms:
            self.stable = pressed
            return pressed
        return False


COLOURS = {
    'red': (255, 30, 20), 'yellow': (255, 170, 0), 'green': (30, 200, 50), 'blue': (30, 80, 255),
}
OFF = (0, 0, 0)


def scale(colour, brightness):
    return tuple(int(c * brightness) for c in colour)


def lights_for(view, count, now_ms, flash=None):
    """The LED colours for the engine's state. The panel never says which part is broken: that is
    what the pilot is for. `flash` is (colour name, until_ms) after a button press, as a little thank-you."""
    if flash and now_ms < flash[1]:
        return [scale(COLOURS[flash[0]], 0.6)] * count
    if not view or view.get('state') == 'waiting':
        # A slow blue breath while waiting for take-off.
        level = 0.05 + 0.05 * (1 + ((now_ms // 40) % 50 - 25) ** 2 / 625.0)
        return [scale((60, 90, 255), level)] * count
    if view.get('state') == 'landed':
        wheel = [COLOURS['red'], COLOURS['yellow'], COLOURS['green'], COLOURS['blue']]
        return [scale(wheel[(i + now_ms // 150) % 4], 0.4) for i in range(count)]
    if view.get('state') == 'crashed':
        # An asteroid ended the flight: the whole strip blinks red.
        on = (now_ms // 200) % 2 == 0
        return [scale(COLOURS['red'], 0.6) if on else OFF] * count
    malfunction = view.get('malfunction', 0)
    if malfunction:
        # Red fills more of the strip the longer a fault is left open, and blinks.
        lit = max(1, count * malfunction // 3)
        on = (now_ms // 200) % 2 == 0
        return [scale(COLOURS['red'], 0.5) if i < lit and on else OFF for i in range(count)]
    if view.get('fault'):
        # Something is broken: an amber light runs round, but which part is the pilot's to say.
        head = (now_ms // 80) % count
        return [scale(COLOURS['yellow'], 0.5) if i == head else scale(COLOURS['yellow'], 0.05) for i in range(count)]
    return [scale(COLOURS['green'], 0.15)] * count


def repair_message(colour):
    return {'type': 'cockpit-repair', 'action': {'kind': 'tighten', 'colour': colour}}


HELLO = {'type': 'hello', 'device': 'panel'}


def latest_view(messages, view):
    """The engine view from a batch of server messages, or the previous one when none arrived."""
    for message in messages:
        if message.get('type') == 'cockpit-view':
            view = message.get('view')
        elif message.get('type') == 'session' and message.get('session', {}).get('game') != 'cockpit':
            view = None
    return view


def latest_preflight(messages, preflight):
    """The preflight as the panel needs it, from a batch of server messages: the part showing now, whether the
    panel takes part, and the world's accent colour. None when no preflight is running."""
    for message in messages:
        if message.get('type') != 'session':
            continue
        session = message.get('session', {})
        running = session.get('preflight')
        if session.get('phase') != 'preflight' or not running:
            preflight = None
            continue
        steps = [step.get('part') for step in running.get('steps', [])]
        index = running.get('step', 0)
        accent = session.get('world', {}).get('palette', {}).get('accent', '#ffffff')
        preflight = {
            'part': steps[index] if 0 <= index < len(steps) else None,
            'reached': 'pico-panel' in running.get('parts', []),
            'accent': hex_colour(accent),
        }
    return preflight


def hex_colour(value):
    try:
        return tuple(int(value[i:i + 2], 16) for i in (1, 3, 5))
    except (ValueError, TypeError):
        return (255, 255, 255)


PREFLIGHT_ACK = {'type': 'preflight-ack', 'part': 'pico-panel'}


def preflight_lights(preflight, count, elapsed_ms):
    """The strip fills with the world's colour while the room wakes up, then the finale lights it all."""
    accent = preflight['accent']
    if preflight['part'] == 'finale':
        return [scale(accent, 0.8)] * count
    if preflight['part'] == 'together' and preflight['reached']:
        filled = min(count, elapsed_ms // 90)
        head = (elapsed_ms // 60) % count
        return [scale(accent, 0.7) if i < filled or i == head else scale(accent, 0.05) for i in range(count)]
    if preflight['reached']:
        return [scale(accent, 0.1)] * count
    return [OFF] * count


def latest_lab(messages, lab):
    """The lab's settings for the panel, from a batch of server messages: the strip's colour and pattern and how many
    buzzes were asked for. None when the lab is not trying the panel."""
    for message in messages:
        if message.get('type') != 'session':
            continue
        running = message.get('session', {}).get('lab')
        if not running or running.get('experiment') != 'pico-panel':
            lab = None
            continue
        pico = running.get('pico', {})
        lab = {'colour': hex_colour(pico.get('colour')), 'pattern': pico.get('pattern', 'off'), 'buzz': pico.get('buzz', 0)}
    return lab


def lab_lights(lab, count, now_ms, flash=None):
    """The strip as the lab sets it. A press still flashes its colour, so the panel shows it was heard."""
    if flash and now_ms < flash[1]:
        return [scale(COLOURS[flash[0]], 0.6)] * count
    colour = lab['colour']
    pattern = lab['pattern']
    if pattern == 'solid':
        return [colour] * count
    if pattern == 'blink':
        return [colour if (now_ms // 300) % 2 == 0 else OFF] * count
    if pattern == 'chase':
        head = (now_ms // 80) % count
        return [colour if i == head else scale(colour, 0.05) for i in range(count)]
    return [OFF] * count
