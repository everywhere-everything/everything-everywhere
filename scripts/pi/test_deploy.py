from contextlib import contextmanager
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from deploy import activate_program, endpoint


class DeploymentTests(unittest.TestCase):
    def test_rejects_shell_and_option_injection(self):
        for user, host in [('machineroom', '-oProxyCommand=bad'), ('root;bad', 'pi.local'), ('machineroom', 'pi.local;bad')]:
            with self.assertRaises(ValueError):
                endpoint(user, host)
        with self.assertRaises(ValueError):
            activate_program('../../etc')
        self.assertEqual(endpoint('machineroom', '192.168.1.100'), 'machineroom@192.168.1.100')

    def test_activation_points_current_at_the_release_and_keeps_the_previous(self):
        with tempfile.TemporaryDirectory() as data, fake_docker({'machine-room:20261012T120000Z-1': 'sha256:new', 'machine-room:current': 'sha256:old'}) as state:
            exec(activate_program('20261012T120000Z-1', data_dir=data), {})

            result = state()

        self.assertEqual(result['tags'], {'machine-room:current': 'sha256:new', 'machine-room:previous': 'sha256:old'})
        self.assertTrue(result['run'].endswith('machine-room:current'))
        self.assertIn('--network host', result['run'])

    def test_the_phone_certificate_is_mounted_only_when_it_exists(self):
        with tempfile.TemporaryDirectory() as tls, tempfile.TemporaryDirectory() as data, fake_docker({'machine-room:current': 'sha256:a', 'machine-room:previous': 'sha256:b'}) as state:
            exec(activate_program(tls_dir=tls, data_dir=data), {})
            without = state()['run']
            Path(tls, 'server.key').write_text('key')
            exec(activate_program(tls_dir=tls, data_dir=data), {})
            with_key = state()['run']

        self.assertNotIn('TLS_DIR', without)
        self.assertIn(f'--volume {tls}:/tls:ro', with_key)
        self.assertIn('--env TLS_DIR=/tls', with_key)

    def test_the_data_folder_is_writable_and_voice_secrets_are_passed_only_when_present(self):
        with tempfile.TemporaryDirectory() as folder, fake_docker({'machine-room:current': 'sha256:a', 'machine-room:previous': 'sha256:b'}) as state:
            data, env = Path(folder, 'data'), Path(folder, 'voice.env')
            exec(activate_program(data_dir=str(data), voice_env=str(env)), {})
            without = state()['run']
            env.write_text('ELEVENLABS_API_KEY=x')
            exec(activate_program(data_dir=str(data), voice_env=str(env)), {})
            with_env = state()['run']

        self.assertIn(f'--volume {data}:/data', without)
        self.assertIn('--tmpfs /tmp:size=64m', without)
        self.assertNotIn('--env-file', without)
        self.assertIn(f'--env-file {env}', with_env)

    def test_rollback_swaps_current_and_previous(self):
        with tempfile.TemporaryDirectory() as data, fake_docker({'machine-room:current': 'sha256:new', 'machine-room:previous': 'sha256:old'}) as state:
            exec(activate_program(data_dir=data), {})

            tags = state()['tags']

        self.assertEqual(tags, {'machine-room:current': 'sha256:old', 'machine-room:previous': 'sha256:new'})

    def test_missing_release_changes_nothing(self):
        with fake_docker({'machine-room:current': 'sha256:working'}) as state:
            with self.assertRaises(SystemExit):
                exec(activate_program('20261012T120001Z-1'), {})

            tags = state()['tags']

        self.assertEqual(tags, {'machine-room:current': 'sha256:working'})


FAKE_DOCKER = r'''#!/usr/bin/env python3
import json, sys
from pathlib import Path
path = Path(__file__).with_name('state.json')
state = json.loads(path.read_text())
tags, args = state['tags'], sys.argv[1:]
def resolve(ref):
    return ref if ref.startswith('sha256:') else tags.get(ref)
if args[:2] == ['image', 'inspect']:
    found = resolve(args[-1])
    if not found:
        sys.exit(1)
    print(found)
elif args[0] == 'tag':
    tags[args[2]] = resolve(args[1])
elif args[0] == 'rmi':
    tags.pop(args[1])
elif args[0] == 'run':
    state['run'] = ' '.join(args)
path.write_text(json.dumps(state))
'''


@contextmanager
def fake_docker(tags):
    """A stand-in `docker` on PATH that only tracks image tags and the last `docker run`."""
    with tempfile.TemporaryDirectory() as directory:
        folder = Path(directory)
        (folder / 'state.json').write_text(json.dumps({'tags': tags}))
        (folder / 'docker').write_text(FAKE_DOCKER)
        (folder / 'docker').chmod(0o755)
        state = lambda: json.loads((folder / 'state.json').read_text())
        with patch.dict(os.environ, {'PATH': f'{folder}{os.pathsep}{os.environ["PATH"]}'}):
            yield state


if __name__ == '__main__':
    unittest.main()
