#!/usr/bin/env python3
"""First set-up of a new Machine Room from this computer: the SSH key, the home certificate, then the Pi itself.

Run in a Terminal window: the Pi asks for its account password once (to accept the key) and for sudo during set-up.
Safe to run again; it makes only what is missing.
"""
import argparse
import socket
import subprocess
import sys
from pathlib import Path

from deploy import ROOT, endpoint

KEY = ROOT / '.local/ssh/machineroom_ed25519'
KNOWN_HOSTS = ROOT / '.local/ssh/known_hosts'
CERT = ROOT / '.local/tls/server.crt'


def certificate_names(host, address):
    """The names the Pi's certificate must hold: the name it was given and, when found, its address."""
    return [host] + ([address] if address and address != host else [])


def covers(certificate_text, names):
    """Whether `openssl x509 -text` output lists every name, as DNS or IP."""
    return all(f'DNS:{name}' in certificate_text or f'IP Address:{name}' in certificate_text for name in names)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--host', default='machine-room.local', help='The hostname given in Raspberry Pi Imager, plus .local, or its address')
    parser.add_argument('--user', default='machineroom', help='The account made in Raspberry Pi Imager')
    args = parser.parse_args()
    try:
        target = endpoint(args.user, args.host)
    except ValueError as error:
        parser.error(str(error))
    if not sys.stdin.isatty():
        parser.error('Run this in a Terminal window: the Pi asks for passwords.')

    KEY.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    if not KEY.is_file():
        print('Making an SSH key for this Machine Room in .local/ssh/ (never committed).')
        subprocess.run(['ssh-keygen', '-q', '-t', 'ed25519', '-N', '', '-C', 'machine-room', '-f', str(KEY)], check=True)
    ssh = ['ssh', '-i', str(KEY), '-o', 'IdentitiesOnly=yes', '-o', f'UserKnownHostsFile={KNOWN_HOSTS}', '-o', 'ConnectTimeout=8']
    if subprocess.run([*ssh, '-o', 'BatchMode=yes', target, 'true'], capture_output=True).returncode != 0:
        print(f'Adding the key to {target}. Check the fingerprint if asked, then type the Pi account\'s password.')
        subprocess.run(['ssh-copy-id', '-i', f'{KEY}.pub', '-o', f'UserKnownHostsFile={KNOWN_HOSTS}', target], check=True)

    try:
        address = socket.gethostbyname(args.host)
    except OSError:
        address = None
    names = certificate_names(args.host, address)
    current = subprocess.run(['openssl', 'x509', '-noout', '-text', '-in', str(CERT)], capture_output=True, text=True).stdout if CERT.is_file() else ''
    if not covers(current, names):
        print(f'Making the phones\' certificate for {", ".join(names)}.')
        subprocess.run([str(ROOT / 'deployment/tls/make-certs.sh'), *names], check=True)

    subprocess.run([sys.executable, str(ROOT / 'deployment/deploy.py'), '--host', args.host, '--user', args.user, '--setup'], check=True)
    print(f'\nDone. Reboot the Pi when ready; the TV then shows a QR code for the setup page, or open http://{args.host}:8080/director/setup')
    if address and address != args.host:
        print(f'The Pi is at {address} now. If the Pico panel cannot find {args.host}, put SERVER_HOST = \'{address}\' in pico/wifi_secrets.py.')


if __name__ == '__main__':
    try:
        main()
    except subprocess.CalledProcessError as error:
        print(f'Command failed (exit {error.returncode}); set-up did not finish. Run yarn setup again once fixed.', file=sys.stderr)
        sys.exit(error.returncode or 1)
