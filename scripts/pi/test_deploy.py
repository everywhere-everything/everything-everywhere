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

    def test_activation_and_rollback_preserve_complete_builds(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(Path, 'home', return_value=Path(directory)):
            base = Path(directory) / 'machine-room'
            for release in ['20261012T120000Z-1', '20261012T120001Z-1']:
                target = base / 'releases' / release
                target.mkdir(parents=True)
                (target / 'index.html').write_text(release)
                exec(activate_program(release), {})
            self.assertEqual((base / 'current/index.html').read_text(), '20261012T120001Z-1')
            exec(activate_program(), {})
            self.assertEqual((base / 'current/index.html').read_text(), '20261012T120000Z-1')

    def test_incomplete_release_does_not_replace_current(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(Path, 'home', return_value=Path(directory)):
            base = Path(directory) / 'machine-room'
            target = base / 'releases/20261012T120000Z-1'
            target.mkdir(parents=True)
            (target / 'index.html').write_text('working')
            exec(activate_program('20261012T120000Z-1'), {})
            with self.assertRaises(SystemExit):
                exec(activate_program('20261012T120001Z-1'), {})
            self.assertEqual((base / 'current/index.html').read_text(), 'working')

    def test_rollback_rejects_release_outside_managed_directory(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(Path, 'home', return_value=Path(directory)):
            base = Path(directory) / 'machine-room'
            base.mkdir()
            (base / 'previous').symlink_to('../elsewhere')
            with self.assertRaises(SystemExit):
                exec(activate_program(), {})
            self.assertFalse((base / 'current').exists())


if __name__ == '__main__':
    unittest.main()
