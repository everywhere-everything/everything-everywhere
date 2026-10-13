import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('find', Path(__file__).with_name('find.py'))
find = importlib.util.module_from_spec(spec)
spec.loader.exec_module(find)


def item(**fields):
    return {'media_type': 'image', 'title': 'Earthrise', 'description': 'The Earth rising over the lunar horizon.', 'keywords': ['MOON'], **fields}


class ScreenTests(unittest.TestCase):
    def test_a_nasa_photo_of_a_place_is_usable(self):
        verdict, reasons = find.screen(item(center='JSC'))

        self.assertEqual(verdict, 'usable')
        self.assertEqual(reasons, [])

    def test_partner_credits_are_rejected(self):
        verdict, reasons = find.screen(item(secondary_creator='NASA, ESA & Observatoire de Paris'))

        self.assertEqual(verdict, 'no')
        self.assertTrue(any('ESA' in reason for reason in reasons))

    def test_jpl_caltech_alone_is_nasa_and_credited_so(self):
        verdict, _ = find.screen(item(secondary_creator='NASA/JPL-Caltech', center='JPL'))

        self.assertEqual(verdict, 'usable')
        self.assertEqual(find.credit_line({'secondary_creator': 'NASA/JPL-Caltech'}), 'NASA/JPL-Caltech')

    def test_people_in_the_title_or_insignia_are_rejected(self):
        astronaut = find.screen(item(title='Astronaut Aldrin walks on the Moon'))
        patch = find.screen(item(title='Apollo 11 mission patch'))

        self.assertEqual(astronaut[0], 'no')
        self.assertEqual(patch[0], 'no')

    def test_a_crew_named_only_in_the_description_needs_a_look(self):
        verdict, reasons = find.screen(item(title='Earthrise', description='Photographed by the crew of Apollo 8.'))

        self.assertEqual(verdict, 'check')
        self.assertEqual(reasons, ['description mentions people: crew'])

    def test_joint_missions_are_left_out_even_without_a_partner_credit(self):
        verdict, reasons = find.screen(item(title='The Twin Jet Nebula', description='Seen by the Hubble Space Telescope.', center='GSFC'))

        self.assertEqual(verdict, 'no')
        self.assertIn('joint mission with a partner: Hubble', reasons)


if __name__ == '__main__':
    unittest.main()
