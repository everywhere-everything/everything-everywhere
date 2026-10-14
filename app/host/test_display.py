import unittest
from display import updates


def mode(width, height, refresh, current=False):
    return dict(width=width, height=height, refresh=refresh, current=current)


class DisplayTests(unittest.TestCase):
    def test_changes_slow_4k_to_advertised_1080p60(self):
        output = dict(name='HDMI-A-1', enabled=True, modes=[mode(4096, 2160, 30, True), mode(1920, 1080, 60)])
        self.assertEqual(updates([output]), [('HDMI-A-1', '1920x1080@60Hz')])

    def test_preserves_fast_1080p_and_unavailable_modes(self):
        for modes in [[mode(1920, 1080, 120, True)], [mode(1280, 720, 60, True)], []]:
            self.assertEqual(updates([dict(name='HDMI-A-1', enabled=True, modes=modes)]), [])

    def test_does_not_touch_disabled_or_non_hdmi_displays(self):
        for name, enabled in [('HDMI-A-2', False), ('eDP-1', True)]:
            self.assertEqual(updates([dict(name=name, enabled=enabled, modes=[mode(1920, 1080, 60)])]), [])
