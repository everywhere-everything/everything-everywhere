import unittest

from panel import COLOURS, OFF, Debouncer, lab_lights, latest_lab, latest_preflight, latest_view, lights_for, preflight_lights, repair_message


def press(debouncer, readings):
    """Feeds (pressed, time) readings and returns the times a press was reported."""
    return [now for pressed, now in readings if debouncer.update(pressed, now)]


class DebouncerTest(unittest.TestCase):
    def test_a_held_button_counts_once(self):
        readings = [(True, t) for t in range(0, 200, 10)]

        presses = press(Debouncer(), readings)

        self.assertEqual(presses, [30])

    def test_contact_bounce_does_not_count(self):
        readings = [(True, 0), (False, 5), (True, 10), (False, 15), (False, 100)]

        presses = press(Debouncer(), readings)

        self.assertEqual(presses, [])

    def test_two_pushes_count_twice(self):
        readings = [(True, 0), (True, 40), (False, 60), (False, 100), (True, 120), (True, 160)]

        presses = press(Debouncer(), readings)

        self.assertEqual(presses, [40, 160])


class LightsTest(unittest.TestCase):
    def test_a_fault_never_shows_which_part_is_broken(self):
        red = {'state': 'flying', 'fault': {'kind': 'loose', 'colour': 'red'}, 'malfunction': 0}
        blue = {'state': 'flying', 'fault': {'kind': 'worn', 'colour': 'blue'}, 'malfunction': 0}

        self.assertEqual(lights_for(red, 12, 1000), lights_for(blue, 12, 1000))

    def test_more_malfunction_lights_more_red(self):
        lit = [sum(1 for c in lights_for({'state': 'flying', 'fault': None, 'malfunction': m}, 12, 0) if c != (0, 0, 0)) for m in (1, 2, 3)]

        self.assertEqual(lit, [4, 8, 12])

    def test_a_crash_blinks_the_whole_strip_red(self):
        crashed = {'state': 'crashed', 'fault': None, 'malfunction': 0}

        on = lights_for(crashed, 12, 0)
        off = lights_for(crashed, 12, 200)

        self.assertTrue(all(c[0] > 100 and c[1] < 30 for c in on))
        self.assertTrue(all(c == (0, 0, 0) for c in off))

    def test_a_press_flashes_its_colour(self):
        colours = lights_for(None, 8, 100, flash=('green', 150))

        self.assertEqual(set(colours), {tuple(int(c * 0.6) for c in COLOURS['green'])})


class MessagesTest(unittest.TestCase):
    def test_a_button_sends_a_tighten_repair(self):
        self.assertEqual(repair_message('yellow'), {'type': 'cockpit-repair', 'action': {'kind': 'tighten', 'colour': 'yellow'}})

    def test_leaving_the_cockpit_forgets_the_view(self):
        view = {'state': 'flying'}

        kept = latest_view([{'type': 'status'}], view)
        forgotten = latest_view([{'type': 'session', 'session': {'game': 'firefly'}}], view)

        self.assertEqual(kept, view)
        self.assertIsNone(forgotten)


def preflight_session(step, phase='preflight', panel=True):
    steps = [{'part': part, 'ms': 1000} for part in ('together', 'finale')]
    parts = ['tv', 'pico-panel'] if panel else ['tv']
    return {'type': 'session', 'session': {
        'phase': phase, 'world': {'palette': {'accent': '#ff8000'}},
        'preflight': {'parts': parts, 'steps': steps, 'step': step, 'results': {}} if phase == 'preflight' else None,
    }}


class PreflightTest(unittest.TestCase):
    def test_the_panel_knows_it_takes_part_when_the_room_wakes(self):
        preflight = latest_preflight([preflight_session(0)], None)

        self.assertEqual(preflight, {'part': 'together', 'reached': True, 'accent': (255, 128, 0)})

    def test_a_preflight_without_the_panel_leaves_it_dark(self):
        preflight = latest_preflight([preflight_session(0, panel=False)], None)

        lights = preflight_lights(preflight, 4, 0)

        self.assertFalse(preflight['reached'])
        self.assertEqual(lights, [OFF] * 4)

    def test_the_finale_lights_everything_in_the_world_colour(self):
        preflight = latest_preflight([preflight_session(1)], None)

        lights = preflight_lights(preflight, 3, 0)

        self.assertEqual(lights, [(204, 102, 0)] * 3)

    def test_play_starting_ends_the_preflight(self):
        preflight = latest_preflight([preflight_session(0), preflight_session(0, phase='playing')], None)

        self.assertIsNone(preflight)


if __name__ == '__main__':
    unittest.main()


def lab_session(pattern='solid', buzz=0, experiment='pico-panel'):
    return {'type': 'session', 'session': {'lab': {'experiment': experiment, 'pico': {'colour': '#ff0000', 'pattern': pattern, 'buzz': buzz}}}}


class LabTest(unittest.TestCase):
    def test_the_lab_sets_the_strip_while_it_tries_the_panel(self):
        lab = latest_lab([lab_session()], None)

        lights = lab_lights(lab, 4, 0)

        self.assertEqual(lights, [(255, 0, 0)] * 4)

    def test_the_panel_leaves_the_lab_when_another_experiment_opens(self):
        lab = latest_lab([lab_session()], None)

        after = latest_lab([lab_session(experiment='controllers')], lab)

        self.assertIsNone(after)

    def test_a_chase_lights_one_pixel_at_a_time(self):
        lab = latest_lab([lab_session(pattern='chase')], None)

        lights = lab_lights(lab, 4, 160)

        self.assertEqual(lights[2], (255, 0, 0))
        self.assertEqual(sum(1 for light in lights if light == (255, 0, 0)), 1)

    def test_a_press_still_flashes_its_colour_in_the_lab(self):
        lab = latest_lab([lab_session(pattern='off')], None)

        lights = lab_lights(lab, 2, 100, flash=('green', 150))

        self.assertEqual(lights, [tuple(int(c * 0.6) for c in COLOURS['green'])] * 2)

    def test_other_messages_keep_the_lab_as_it_was(self):
        lab = latest_lab([lab_session(buzz=2)], None)

        after = latest_lab([{'type': 'cockpit-view', 'view': {}}], lab)

        self.assertEqual(after['buzz'], 2)
