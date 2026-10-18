#!/usr/bin/env python3
"""Explicit, manual LAN deployment of the container image. Builds contain no SSH keys or source sessions."""
import argparse
import os
from datetime import datetime, timezone
from pathlib import Path
import re
import shlex
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def endpoint(user, host):
    if not re.fullmatch(r'[a-z_][a-z0-9_-]*', user):
        raise ValueError('Use a lowercase Linux username, without shell characters.')
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', host):
        raise ValueError('Use a hostname or IPv4 address, without SSH options or shell characters.')
    return f'{user}@{host}'


IMAGE = 'machine-room'
CONTAINER = 'machine-room'


TLS_DIR = '~/machine-room/tls'
TLS_FILES = ['server.key', 'server.crt', 'ca.crt']
# The container's one writable folder: the database (family state and the credentials from the
# director's setup mode) and the voice cache. Deploys never touch what is in it.
DATA_DIR = '~/machine-room/data'
# The family's drawings, photo and voice takes (decision 80): in the data folder, never in the image.
FAMILY_ART_DIR = f'{DATA_DIR}/family-art'
PICTURES = ['background.png', 'player.png', 'player2.png']
TAKE = re.compile(r'sounds/(start|jump|fall|diamond|win)-([1-9]|1[0-9]|20)\.(ogg|wav)')


def family_art_files(folder):
    """The files in a family-art folder that the games use, as paths relative to it (shared/family-art.ts has the same rule)."""
    folder = Path(folder)
    found = [name for name in PICTURES if (folder / name).is_file()]
    found += sorted(f'sounds/{path.name}' for path in (folder / 'sounds').glob('*') if TAKE.fullmatch(f'sounds/{path.name}') and path.is_file())
    return found


def missing_files(local, on_pi):
    """The local family-art files the Pi does not have yet, from its listing (one relative path a line)."""
    present = {line.strip() for line in on_pi.splitlines() if line.strip()}
    return [name for name in local if name not in present]


def activate_program(release=None, tls_dir=TLS_DIR, data_dir=DATA_DIR):
    """Python run on the Pi: point the `current` tag at a release (or back at `previous`) and restart the container."""
    if release is not None and not re.fullmatch(r'[0-9TZ-]+', release):
        raise ValueError('Invalid release ID.')
    # Port 8080 on the host network, so laptops on the home Wi-Fi reach the director.
    # Docker restarts the container after reboots and crashes; names live in its memory only.
    return f'''
import grp
import os
import subprocess
image, container, release, tls_dir = {IMAGE!r}, {CONTAINER!r}, {release!r}, os.path.expanduser({tls_dir!r})
data_dir = os.path.expanduser({data_dir!r})
def device_access():
    # USB devices appear under /dev with numbers given on plug-in, so the container sees the host's /dev but may only
    # open some kinds, by major number. The Stream Deck is a hidraw device, and udev gives plugdev access to Elgato's
    # alone; a music keyboard is reached through the ALSA sequencer (/dev/snd/seq), which the audio group may open.
    rules, groups = [], []
    for kind, group in (('hidraw', 'plugdev'), ('alsa', 'audio')):
        try:
            majors = [line.split()[0] for line in open('/proc/devices') if line.split()[1:] == [kind]]
            gid = grp.getgrnam(group).gr_gid
        except (OSError, KeyError):
            continue
        if majors:
            rules += [f'--device-cgroup-rule=c {{major}}:* rw' for major in majors]
            groups += ['--group-add', str(gid)]
    return ['--volume', '/dev:/dev', '--volume', '/run/udev:/run/udev:ro', *groups, *rules] if rules else []
def tls_access():
    # The phones' HTTPS port (8443) needs the certificate from deployment/tls/make-certs.sh, read-only.
    if not os.path.isfile(os.path.join(tls_dir, 'server.key')):
        return []
    return ['--volume', f'{{tls_dir}}:/tls:ro', '--env', 'TLS_DIR=/tls', '--env', 'HTTPS_PORT=8443']
def data_access():
    # Piper and whisper write short-lived files to /tmp, which is memory only; /data survives updates.
    os.makedirs(data_dir, mode=0o700, exist_ok=True)
    return ['--tmpfs', '/tmp:size=64m', '--volume', f'{{data_dir}}:/data', '--env', 'DATA_DIR=/data']
def helper_access():
    # The Pi helper's socket folder, when the helper is installed (by --setup).
    folder = os.path.join(os.path.dirname(data_dir), 'helper')
    return ['--volume', f'{{folder}}:/helper', '--env', 'HELPER_SOCKET=/helper/helper.sock'] if os.path.isdir(folder) else []
def docker(*args, check=True):
    return subprocess.run(['docker', *args], check=check, capture_output=True, text=True)
def image_id(tag):
    result = docker('image', 'inspect', '--format', '{{{{.Id}}}}', f'{{image}}:{{tag}}', check=False)
    return result.stdout.strip() if result.returncode == 0 else None
current, previous = image_id('current'), image_id('previous')
target = image_id(release) if release else previous
if not target:
    raise SystemExit('No loaded release to activate.' if release else 'No previous release to roll back to.')
if current and current != target:
    docker('tag', current, f'{{image}}:previous')
docker('tag', target, f'{{image}}:current')
if release:
    docker('rmi', f'{{image}}:{{release}}')
docker('rm', '--force', container, check=False)
docker('run', '--detach', '--name', container, '--restart', 'unless-stopped', '--network', 'host',
       '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--log-driver', 'none',
       '--env', 'PORT=8080', *device_access(), *tls_access(), *data_access(), *helper_access(), f'{{image}}:current')
docker('image', 'prune', '--force')
print('Active image:', target[:19])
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

    def remote_ok(command):
        return subprocess.run(['ssh', *options, target, command]).returncode == 0

    if args.check:
        remote("hostname; tr -d '\\000' </proc/device-tree/model; printf '\\n'; uname -m; cat /etc/os-release")
        return
    # Read-only identity check happens before any remote mutation.
    remote('python3 -c ' + shlex.quote("from pathlib import Path; assert Path('/proc/device-tree/model').read_bytes().startswith(b'Raspberry Pi 5'), 'Expected a Raspberry Pi 5'"))
    if args.setup and not args.rollback:
        for filename in ['install-kiosk.sh', 'display.py', 'machine-room-helper.py']:
            subprocess.run(['scp', *options, str(ROOT / 'app/host' / filename), f'{target}:machine-room/{filename}'], check=True)
        remote('bash machine-room/install-kiosk.sh', interactive=True)
    remote('command -v docker >/dev/null && docker info >/dev/null 2>&1 || { echo "Docker is not usable on the Pi; run this deploy once with --setup." >&2; exit 1; }')
    if args.rollback:
        remote('python3 -c ' + shlex.quote(activate_program()))
    else:
        subprocess.run(['yarn', '-s', 'build'], cwd=ROOT, check=True)
        release = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + str(os.getpid())
        tag = f'{IMAGE}:{release}'
        # .dockerignore limits the context to dist/ and the lockfile; the image stays on this Mac and the Pi.
        subprocess.run(['docker', 'build', '--platform', 'linux/arm64', '--file', str(ROOT / 'app/docker/Dockerfile'), '--tag', tag, '--build-arg', f'RELEASE={release}', str(ROOT)], check=True)
        save = subprocess.Popen(['docker', 'save', tag], stdout=subprocess.PIPE)
        subprocess.run(['ssh', *options, target, 'gzip -dc | docker load'], stdin=subprocess.Popen(['gzip', '-1'], stdin=save.stdout, stdout=subprocess.PIPE).stdout, check=True)
        if save.wait() != 0:
            raise subprocess.CalledProcessError(save.returncode, 'docker save')
        subprocess.run(['docker', 'rmi', tag], check=True, capture_output=True)
        # The phones' certificate, when one has been made. The CA's private key never leaves the Mac.
        tls = ROOT / '.local/tls'
        if all((tls / name).is_file() for name in TLS_FILES):
            remote(f'mkdir -p -m 700 {TLS_DIR}')
            subprocess.run(['scp', *options, *[str(tls / name) for name in TLS_FILES], f'{target}:{TLS_DIR}/'], check=True)
            remote(f'chmod 600 {TLS_DIR}/server.key')
        remote('python3 -c ' + shlex.quote(activate_program(release)))
        # The Pi helper goes with every deployment and restarts, as it settles the desktop when it starts
        # (the controllers' touchpads). Only once the kiosk installer has set its service up.
        if remote_ok('systemctl --user cat machine-room-helper.service >/dev/null 2>&1'):
            subprocess.run(['scp', *options, str(ROOT / 'app/host/machine-room-helper.py'), f'{target}:machine-room/machine-room-helper.py'], check=True)
            remote('systemctl --user restart machine-room-helper.service')
        art = ROOT / '.local/family-art'
        # Only files the Pi does not have yet: what the setup page uploaded or removed there is left alone.
        listing = subprocess.run(['ssh', *options, target, f'test -d {FAMILY_ART_DIR} && cd {FAMILY_ART_DIR} && find . -type f | sed "s|^./||" || true'], check=True, capture_output=True, text=True).stdout
        names = missing_files(family_art_files(art), listing)
        if not names and family_art_files(art):
            print('Family art: the Pi has every file already.')
        if names:
            pack = subprocess.Popen(['tar', '--no-xattrs', '-C', str(art), '-cf', '-', *names], stdout=subprocess.PIPE, env={**os.environ, 'COPYFILE_DISABLE': '1'})
            subprocess.run(['ssh', *options, target, f'mkdir -p -m 700 {FAMILY_ART_DIR} && tar --warning=no-unknown-keyword --skip-old-files -C {FAMILY_ART_DIR} -xf -'], stdin=pack.stdout, check=True)
            if pack.wait() != 0:
                raise subprocess.CalledProcessError(pack.returncode, 'tar')
            print(f'Family art: sent {len(names)} files the Pi did not have yet.')
    if not args.rollback:
        # The helper changes with the server (new read-only actions), so it is updated on every deploy; restarting
        # it changes nothing on the Pi. It is only installed as a service by --setup.
        subprocess.run(['scp', *options, str(ROOT / 'app/host/machine-room-helper.py'), f'{target}:machine-room/machine-room-helper.py'], check=True)
        remote('systemctl --user try-restart machine-room-helper.service')
    remote('if systemctl --user is-active --quiet machine-room-tv.service; then systemctl --user restart machine-room-tv.service; fi')
    if args.setup:
        print('Kiosk installed. Reboot the Pi when ready; no reboot was performed automatically.')
    print('Deployment complete. The Pi serves the games and the director on port 8080 of the home network, and the phones on HTTPS port 8443 when a certificate was made; no cloud hosting is involved.')


if __name__ == '__main__':
    try:
        main()
    except subprocess.CalledProcessError as error:
        print(f'Command failed (exit {error.returncode}); setup or deployment did not finish. An uploaded build may already be active.', file=sys.stderr)
        sys.exit(error.returncode or 1)
