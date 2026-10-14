import unittest
from setup import certificate_names, covers


class SetupTests(unittest.TestCase):
    def test_the_certificate_holds_the_name_and_the_address_found(self):
        names = certificate_names('machine-room.local', '192.168.0.20')

        self.assertEqual(names, ['machine-room.local', '192.168.0.20'])

    def test_an_address_given_as_the_host_is_named_once(self):
        names = certificate_names('10.0.0.5', '10.0.0.5')

        self.assertEqual(names, ['10.0.0.5'])

    def test_a_certificate_without_the_new_address_is_made_again(self):
        text = 'X509v3 Subject Alternative Name:\n    DNS:localhost, IP Address:127.0.0.1, DNS:machine-room.local, IP Address:192.168.1.50'

        self.assertTrue(covers(text, ['machine-room.local', '192.168.1.50']))
        self.assertFalse(covers(text, ['machine-room.local', '192.168.0.20']))


if __name__ == '__main__':
    unittest.main()
