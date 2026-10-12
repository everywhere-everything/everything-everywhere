#!/usr/bin/env python3
"""Explicit, manual LAN deployment. Builds contain no SSH keys or source sessions."""
import argparse
from datetime import datetime, timezone
from pathlib import Path
import re
import shlex
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]


def endpoint(user, host):
    if not re.fullmatch(r'[a-z_][a-z0-9_-]*', user):
        raise ValueError('Use a lowercase Linux username, without shell characters.')
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', host):
        raise ValueError('Use a hostname or IPv4 address, without SSH options or shell characters.')
    return f'{user}@{host}'


def activate_program(release=None):
    if release is not None and not re.fullmatch(r'[0-9TZ-]+', release):
        raise ValueError('Invalid release ID.')
    # Both switches use os.replace so requests see the old or new complete build.
    return f'''
from pathlib import Path
import os
base = Path.home() / 'machine-room'
current = base / 'current'
previous = base / 'previous'
release = {release!r}
if current.exists() and not current.is_symlink():
    raise SystemExit('Refusing to replace a current directory; expected a managed symlink.')
old = os.readlink(current) if current.is_symlink() else None
target = 'releases/' + release if release else (os.readlink(previous) if previous.is_symlink() else None)
if not target or not target.startswith('releases/'):
    raise SystemExit('No valid release available to activate.')
resolved = (base / target).resolve()
if resolved.parent != (base / 'releases').resolve() or not (resolved / 'index.html').is_file():
    raise SystemExit('Release is incomplete or outside the releases directory.')
if old:
    if not old.startswith('releases/') or (base / old).resolve().parent != (base / 'releases').resolve():
        raise SystemExit('Current release is outside the managed releases directory.')
    temp = base / '.previous-next'
    temp.unlink(missing_ok=True)
    temp.symlink_to(old)
    os.replace(temp, previous)
temp = base / '.current-next'
temp.unlink(missing_ok=True)
temp.symlink_to(target)
os.replace(temp, current)
print('Active build:', target)
'''


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', default='machine-room.local', help='Pi hostname or IPv4 address')
    parser.add_argument('--user', default='machineroom')
    parser.add_argument('--identity', type=Path, default=ROOT / '.local/ssh/machineroom_ed25519')
    action = parser.add_mutually_exclusive_group()
    action.add_argument('--check', action='store_true', help='Check SSH and Pi identity without deployment')
    action.add_argument('--rollback', action='store_true', help='Switch back to the preceding deployed build')
    parser.add_argument('--setup', action='store_true', help='After deployment, run the reviewed kiosk installer over interactive SSH')
    args = parser.parse_args()
    try:
        target = endpoint(args.user, args.host)
    except ValueError as error:
        parser.error(str(error))
    identity = args.identity.expanduser().resolve()
    if not identity.is_file():
        parser.error(f'SSH private key not found: {identity}')
    if args.setup and (args.check or args.rollback):
        parser.error('--setup requires a normal deployment.')
    known_hosts = ROOT / '.local/ssh/known_hosts'
    known_hosts.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    options = ['-i', str(identity), '-o', 'IdentitiesOnly=yes', '-o', f'UserKnownHostsFile={known_hosts}', '-o', 'ConnectTimeout=8']

    def remote(command, interactive=False):
        subprocess.run(['ssh', *options, *(['-t'] if interactive else []), target, command], check=True)

    if args.check:
        remote("hostname; tr -d '\\000' </proc/device-tree/model; printf '\\n'; uname -m; cat /etc/os-release")
        return
    # Read-only identity check happens before any remote mutation.
    remote('python3 -c ' + shlex.quote("from pathlib import Path; assert Path('/proc/device-tree/model').read_bytes().startswith(b'Raspberry Pi 5'), 'Expected a Raspberry Pi 5'"))
    if args.rollback:
        remote('python3 -c ' + shlex.quote(activate_program()))
    else:
        subprocess.run(['node', 'scripts/build-platformer.mjs'], cwd=ROOT, check=True)
        release = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + str(__import__('os').getpid())
        remote('mkdir -p machine-room/releases')
        subprocess.run(['scp', *options, '-r', str(ROOT / 'dist/platformer'), f'{target}:machine-room/releases/{release}'], check=True)
        remote('python3 -c ' + shlex.quote(activate_program(release)))
        if args.setup:
            for filename in ['install-kiosk.sh', 'display.py']:
                subprocess.run(['scp', *options, str(ROOT / 'scripts/pi' / filename), f'{target}:machine-room/{filename}'], check=True)
            remote('bash machine-room/install-kiosk.sh', interactive=True)
            print('Kiosk installed. Reboot the Pi when ready; no reboot was performed automatically.')
    if not args.setup:
        remote('if systemctl --user is-active --quiet machine-room-tv.service; then systemctl --user restart machine-room-tv.service; fi')
    print('Deployment complete. The Pi serves this build on loopback; no cloud hosting is involved.')


if __name__ == '__main__':
    try:
        main()
    except subprocess.CalledProcessError as error:
        print(f'Command failed (exit {error.returncode}); setup or deployment did not finish. An uploaded build may already be active.', file=sys.stderr)
        sys.exit(error.returncode or 1)
