import importlib.util
import json
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('helper', Path(__file__).with_name('machine-room-helper.py'))
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)


class HelperTests(unittest.TestCase):
    def test_a_reading_action_runs_its_fixed_commands(self):
        ran = []

        reply = helper.handle(json.dumps({'action': 'tv-logs'}), runner=lambda commands: (ran.extend(commands), (True, 'log lines'))[1])

        self.assertEqual(reply, {'ok': True, 'output': 'log lines'})
        self.assertEqual(ran, [['journalctl', '--user', '-u', 'machine-room-tv.service', '-n', '40', '--no-pager']])

    def test_unknown_actions_and_extra_fields_cannot_run_anything(self):
        ran = []
        runner = lambda commands: (ran.append(commands), (True, ''))[1]

        unknown = helper.handle(json.dumps({'action': 'rm -rf /'}), runner=runner)
        broken = helper.handle('not json', runner=runner)
        extra = helper.handle(json.dumps({'action': 'health', 'args': ['; reboot']}), runner=runner)

        self.assertFalse(unknown['ok'])
        self.assertFalse(broken['ok'])
        self.assertTrue(extra['ok'])
        self.assertEqual(ran, [helper.ACTIONS['health']])

    def test_a_reboot_replies_first_and_runs_a_moment_later(self):
        scheduled = []

        reply = helper.handle(json.dumps({'action': 'reboot'}), runner=lambda commands: (True, ''), later=scheduled.append)

        self.assertEqual(reply, {'ok': True, 'output': 'reboot started'})
        self.assertEqual(len(scheduled), 1)


if __name__ == '__main__':
    unittest.main()
