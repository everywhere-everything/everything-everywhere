import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('helper', Path(__file__).with_name('machine-room-helper.py'))
helper = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helper)


class HelperTests(unittest.TestCase):
    def test_the_touchpads_are_added_to_new_desktop_settings_once(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'labwc/rc.xml'

            first = helper.quiet_touchpads(path)
            again = helper.quiet_touchpads(path)

            self.assertTrue(first)
            self.assertFalse(again)
            self.assertEqual(path.read_text().count('DualSense Wireless Controller Touchpad'), 1)
            self.assertIn('<sendEventsMode>no</sendEventsMode>', path.read_text())

    def test_settings_already_there_are_kept(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'rc.xml'
            path.write_text('<openbox_config>\n  <keyboard><numlock>on</numlock></keyboard>\n</openbox_config>\n')

            helper.quiet_touchpads(path)

            self.assertIn('<numlock>on</numlock>', path.read_text())
            self.assertTrue(path.read_text().rstrip().endswith('</openbox_config>'))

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

    def test_the_wifi_band_is_read_without_the_network_name_or_router_address(self):
        iw = 'Connected to 12:34:56:78:9a:bc (on wlan0)\n\tSSID: Home Network\n\tfreq: 5180.0\n\tsignal: -32 dBm\n'

        reply = helper.handle(json.dumps({'action': 'wifi'}), runner=lambda commands: (True, iw))

        self.assertEqual(reply, {'ok': True, 'output': 'freq: 5180.0'})

    def test_printers_and_scanners_are_listed_without_the_browse_noise(self):
        output = '+;wlan0;IPv4;Laser;_ipp._tcp;local\n=;wlan0;IPv4;Laser;_ipp._tcp;local;laser.local;192.168.1.20;631;"rp=ipp/print"'

        reply = helper.handle('{"action": "paper-devices"}', runner=lambda commands: (True, output))

        self.assertEqual(reply, {'ok': True, 'output': '=;wlan0;IPv4;Laser;_ipp._tcp;local;laser.local;192.168.1.20;631;"rp=ipp/print"'})

    def test_a_reboot_replies_first_and_runs_a_moment_later(self):
        scheduled = []

        reply = helper.handle(json.dumps({'action': 'reboot'}), runner=lambda commands: (True, ''), later=scheduled.append)

        self.assertEqual(reply, {'ok': True, 'output': 'reboot started'})
        self.assertEqual(len(scheduled), 1)


if __name__ == '__main__':
    unittest.main()
