import json
import os
import subprocess
import time
import unittest
from pathlib import Path

from ws import Client, OP_PING, OP_TEXT, decode_frame, encode_frame, handshake_request

ROOT = Path(__file__).resolve().parent.parent


def server_frame(payload, opcode=OP_TEXT):
    """An unmasked frame, as a server sends."""
    length = len(payload)
    header = bytes([0x80 | opcode, length]) if length < 126 else bytes([0x80 | opcode, 126, length >> 8, length & 0xFF])
    return header + payload


class FrameTest(unittest.TestCase):
    def test_a_masked_client_frame_decodes_back_to_its_payload(self):
        payload = json.dumps({'type': 'hello', 'device': 'panel'}).encode()

        frame = encode_frame(payload, mask=b'\x01\x02\x03\x04')
        opcode, decoded, rest = decode_frame(frame)

        self.assertEqual(frame[1] & 0x80, 0x80)
        self.assertEqual((opcode, decoded, rest), (OP_TEXT, payload, b''))

    def test_long_server_frames_use_the_extended_length(self):
        payload = b'x' * 300

        opcode, decoded, rest = decode_frame(server_frame(payload) + b'next')

        self.assertEqual((opcode, len(decoded), rest), (OP_TEXT, 300, b'next'))

    def test_a_partial_frame_waits_for_more(self):
        frame = server_frame(b'{"type":"session"}')

        result = decode_frame(frame[:-3])

        self.assertIsNone(result)

    def test_the_handshake_names_host_port_and_key(self):
        request = handshake_request('192.168.1.50', 8080, '/socket', 'abc=')

        self.assertTrue(request.startswith(b'GET /socket HTTP/1.1\r\nHost: 192.168.1.50:8080\r\n'))
        self.assertIn(b'Sec-WebSocket-Key: abc=\r\n', request)
        self.assertTrue(request.endswith(b'\r\n\r\n'))
        self.assertNotIn(b'Origin', request)

    def test_ping_frames_are_recognised(self):
        opcode, payload, _ = decode_frame(server_frame(b'hi', OP_PING))

        self.assertEqual((opcode, payload), (OP_PING, b'hi'))


@unittest.skipUnless((ROOT / 'dist/server/main.js').exists(), 'run yarn build first')
class ServerTest(unittest.TestCase):
    """The panel's client against the real server, run under CPython."""

    def start_server(self):
        env = {**os.environ, 'PORT': '0', 'HOST': '127.0.0.1', 'STREAM_DECK': 'off', 'DIST': str(ROOT / 'dist')}
        server = subprocess.Popen(['node', str(ROOT / 'dist/server/main.js')], stdout=subprocess.PIPE, text=True, env=env)
        self.addCleanup(server.wait)
        self.addCleanup(server.terminate)
        line = server.stdout.readline()
        return int(line.split('port ')[1].split()[0].rstrip('.'))

    def receive_until(self, client, wanted):
        deadline = time.time() + 3
        while time.time() < deadline:
            for message in client.receive():
                if wanted(message):
                    return message
            time.sleep(0.02)
        self.fail('no matching message')

    def test_a_panel_press_reaches_the_tv(self):
        port = self.start_server()
        tv = Client('127.0.0.1', port)
        panel = Client('127.0.0.1', port)
        self.addCleanup(tv.close)
        self.addCleanup(panel.close)

        tv.send({'type': 'select-game', 'game': 'cockpit'})
        self.receive_until(panel, lambda m: m.get('type') == 'session' and m['session']['game'] == 'cockpit')
        panel.send({'type': 'hello', 'device': 'panel'})
        panel.send({'type': 'cockpit-repair', 'action': {'kind': 'tighten', 'colour': 'green'}})
        message = self.receive_until(tv, lambda m: m.get('type') == 'cockpit-input')

        self.assertEqual(message['input'], {'kind': 'repair', 'action': {'kind': 'tighten', 'colour': 'green'}})


if __name__ == '__main__':
    unittest.main()
