#!/usr/bin/env python3
"""The Pi helper: a fixed list of administration actions for the Machine Room server and its gamekeeper.

It runs as the desktop user outside the container and listens on a Unix socket that is mounted into the
container. Each connection sends one JSON line, {"action": "<name>"}, and gets one JSON line back. There
are no arguments, so nothing the gamekeeper writes can reach a shell. The server asks the parent before
sending a disruptive action.
"""
import json
import os
import socketserver
import subprocess
import threading
from pathlib import Path

SOCKET = Path(os.environ.get('MACHINE_ROOM_HELPER_SOCKET', str(Path.home() / 'machine-room/helper/helper.sock')))
# The desktop's own settings. The Pi starts labwc with -m, which adds this file to the system's.
LABWC_RC = Path(os.environ.get('MACHINE_ROOM_LABWC_RC', str(Path.home() / '.config/labwc/rc.xml')))
OUTPUT_LIMIT = 4000
TIMEOUT_SECONDS = 30

# Each action is one or more fixed commands. Reading actions only look; the others change something.
ACTIONS = {
    'wifi': [['iw', 'dev', 'wlan0', 'link']],
    # The power chip's current and voltage on each rail, for the power draw on Device status.
    'power': [['vcgencmd', 'pmic_read_adc']],
    'health': [['vcgencmd', 'measure_temp'], ['vcgencmd', 'get_throttled'], ['uptime'], ['df', '-h', '/'], ['free', '-m']],
    'tv-logs': [['journalctl', '--user', '-u', 'machine-room-tv.service', '-n', '40', '--no-pager']],
    'services': [['systemctl', '--user', '--no-pager', 'status', 'machine-room-tv.service'], ['docker', 'ps', '--filter', 'name=machine-room']],
    'restart-tv': [['systemctl', '--user', 'restart', 'machine-room-tv.service']],
    'restart-server': [['docker', 'restart', 'machine-room']],
    'reboot': [['systemctl', 'reboot']],
    'shutdown': [['systemctl', 'poweroff']],
    # Printers and scanners that announce themselves on the home network (Bonjour), for the setup page.
    # The DualSense touchpads would move the desktop's pointer over the TV; the desktop ignores them (see
    # quiet_touchpads). The games read the touchpad over WebHID, which this does not touch.
    'controller-touchpad-off': [['labwc', '--reconfigure']],
    'paper-devices': [
        # --no-db-lookup keeps the service types as they are ("_ipp._tcp"); without it avahi names them ("Internet Printer").
        ['avahi-browse', '--parsable', '--resolve', '--terminate', '--no-db-lookup', '_ipp._tcp'],
        ['avahi-browse', '--parsable', '--resolve', '--terminate', '--no-db-lookup', '_uscan._tcp'],
    ],
}
# Output kept from an action, line by line. iw also names the network and the router's address, which must not
# leave the Pi (the gamekeeper's model sees helper output), so only the frequency goes back.
KEEP = {
    'wifi': lambda line: line.strip().startswith('freq:') or line.startswith('Not connected'),
    # Only resolved devices: their name, address, port and announced details.
    'paper-devices': lambda line: line.startswith('='),
}
# These would cut off the reply, so they start a moment after it is sent.
DELAYED = {'restart-server', 'reboot', 'shutdown'}


TOUCHPADS = ['Sony Interactive Entertainment DualSense Wireless Controller Touchpad', 'Sony Interactive Entertainment DualSense Edge Wireless Controller Touchpad']
MARK = '<!-- Machine Room: the controllers\' touchpads do not move the pointer. -->'
BLOCK = '\n'.join([
    f'  {MARK}', '  <libinput>',
    *[f'    <device category="{name}"><sendEventsMode>no</sendEventsMode></device>' for name in TOUCHPADS],
    '  </libinput>',
])


def quiet_touchpads(path=LABWC_RC):
    """Adds the touchpads to the desktop's settings once, keeping anything else the file holds."""
    text = path.read_text() if path.exists() else '<?xml version="1.0"?>\n<openbox_config xmlns="http://openbox.org/3.4/rc">\n</openbox_config>\n'
    if MARK in text:
        return False
    if '</openbox_config>' not in text:
        raise ValueError(f'{path} is not a labwc settings file')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text.replace('</openbox_config>', f'{BLOCK}\n</openbox_config>', 1))
    return True


def run(commands):
    parts = []
    ok = True
    for command in commands:
        try:
            result = subprocess.run(command, capture_output=True, text=True, timeout=TIMEOUT_SECONDS)
            parts.append((result.stdout + result.stderr).strip())
            ok = ok and result.returncode == 0
        except (OSError, subprocess.TimeoutExpired) as error:
            parts.append(f'{command[0]}: {error}')
            ok = False
    return ok, '\n'.join(part for part in parts if part)


def handle(line, runner=run, later=None):
    """One request line in, one reply out. `runner` and `later` are replaced in tests."""
    try:
        action = json.loads(line).get('action')
    except (ValueError, AttributeError):
        return {'ok': False, 'output': 'Send one JSON line: {"action": "..."}'}
    if action not in ACTIONS:
        return {'ok': False, 'output': f'Unknown action. Known: {", ".join(ACTIONS)}'}
    if action in DELAYED:
        (later or (lambda work: threading.Timer(1.0, work).start()))(lambda: runner(ACTIONS[action]))
        return {'ok': True, 'output': f'{action} started'}
    if action == 'controller-touchpad-off':
        try:
            quiet_touchpads()
        except (OSError, ValueError) as error:
            return {'ok': False, 'output': str(error)}
    ok, output = runner(ACTIONS[action])
    if action in KEEP:
        output = '\n'.join(line.strip() for line in output.split('\n') if KEEP[action](line))
    # Cut after filtering, so a long listing still keeps the lines that matter.
    return {'ok': ok, 'output': output[-OUTPUT_LIMIT:]}


class Handler(socketserver.StreamRequestHandler):
    def handle(self):
        line = self.rfile.readline(4096).decode('utf-8', 'replace')
        self.wfile.write((json.dumps(handle(line)) + '\n').encode())


class Server(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    daemon_threads = True


def main():
    # Settled on every start, so a Pi gets it with the first deployment of this helper.
    try:
        if quiet_touchpads():
            run(ACTIONS['controller-touchpad-off'])
    except (OSError, ValueError) as error:
        print(f'Could not quiet the controller touchpads: {error}')
    SOCKET.parent.mkdir(parents=True, exist_ok=True)
    SOCKET.parent.chmod(0o700)
    if SOCKET.exists():
        SOCKET.unlink()
    with Server(str(SOCKET), Handler) as server:
        # Only this account (and the container, which runs as the same uid) may connect.
        SOCKET.chmod(0o600)
        server.serve_forever()


if __name__ == '__main__':
    main()
