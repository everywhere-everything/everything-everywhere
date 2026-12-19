# A small WebSocket client for MicroPython on the Pico W, also runnable under CPython for tests.
# Text frames only, which is all the Machine Room server speaks; client frames are masked as required.
import binascii
import json
import os
import socket
import struct

OP_TEXT, OP_CLOSE, OP_PING, OP_PONG = 0x1, 0x8, 0x9, 0xA
# No data waiting on a non-blocking socket: EAGAIN on Linux and MicroPython, 35 on macOS.
NO_DATA = (11, 35)


class Closed(Exception):
    pass


def handshake_request(host, port, path, key):
    return ('GET %s HTTP/1.1\r\nHost: %s:%d\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
            'Sec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n' % (path, host, port, key)).encode()


def unmask(payload, mask):
    out = bytearray(len(payload))
    for i in range(len(payload)):
        out[i] = payload[i] ^ mask[i % 4]
    return bytes(out)


def encode_frame(payload, opcode=OP_TEXT, mask=None):
    mask = mask if mask is not None else os.urandom(4)
    length = len(payload)
    if length < 126:
        header = struct.pack('!BB', 0x80 | opcode, 0x80 | length)
    elif length < 65536:
        header = struct.pack('!BBH', 0x80 | opcode, 0x80 | 126, length)
    else:
        header = struct.pack('!BBQ', 0x80 | opcode, 0x80 | 127, length)
    return header + mask + unmask(payload, mask)


def decode_frame(buffer):
    """Returns (opcode, payload, rest), or None when the buffer holds less than a whole frame."""
    if len(buffer) < 2:
        return None
    opcode = buffer[0] & 0x0F
    masked = buffer[1] & 0x80
    length = buffer[1] & 0x7F
    offset = 2
    if length == 126:
        if len(buffer) < 4:
            return None
        length = struct.unpack('!H', buffer[2:4])[0]
        offset = 4
    elif length == 127:
        if len(buffer) < 10:
            return None
        length = struct.unpack('!Q', buffer[2:10])[0]
        offset = 10
    mask = None
    if masked:
        mask = buffer[offset:offset + 4]
        offset += 4
    if len(buffer) < offset + length:
        return None
    payload = buffer[offset:offset + length]
    if mask:
        payload = unmask(payload, mask)
    return opcode, payload, buffer[offset + length:]


class Client:
    def __init__(self, host, port, path='/socket', timeout=5):
        address = socket.getaddrinfo(host, port)[0][-1]
        self.sock = socket.socket()
        self.sock.settimeout(timeout)
        self.sock.connect(address)
        key = binascii.b2a_base64(os.urandom(16)).strip().decode()
        self._write(handshake_request(host, port, path, key))
        response = b''
        while b'\r\n\r\n' not in response:
            chunk = self.sock.recv(256)
            if not chunk:
                raise Closed('closed during handshake')
            response += chunk
        head, self.buffer = response.split(b'\r\n\r\n', 1)
        if b' 101 ' not in head.split(b'\r\n')[0]:
            raise Closed('refused: %s' % head.split(b'\r\n')[0].decode())
        self.sock.setblocking(False)

    def _write(self, data):
        view = memoryview(data)
        while view:
            try:
                sent = self.sock.send(view)
            except OSError as error:
                if error.args and error.args[0] in NO_DATA:
                    continue
                raise
            view = view[sent:]

    def send(self, message):
        self._write(encode_frame(json.dumps(message).encode()))

    def receive(self):
        """Returns the JSON messages that have arrived, without waiting for more."""
        while True:
            try:
                chunk = self.sock.recv(1024)
            except OSError as error:
                if error.args and error.args[0] in NO_DATA:
                    break
                raise
            if not chunk:
                raise Closed('server closed the connection')
            self.buffer += chunk
        messages = []
        while True:
            frame = decode_frame(self.buffer)
            if frame is None:
                return messages
            opcode, payload, self.buffer = frame
            if opcode == OP_TEXT:
                try:
                    messages.append(json.loads(payload.decode()))
                except ValueError:
                    pass
            elif opcode == OP_PING:
                self._write(encode_frame(payload, OP_PONG))
            elif opcode == OP_CLOSE:
                raise Closed('server said goodbye')

    def close(self):
        try:
            self._write(encode_frame(b'', OP_CLOSE))
        except OSError:
            pass
        self.sock.close()
