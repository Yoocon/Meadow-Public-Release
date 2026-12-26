"""What the history says about things that stop by themselves"""

import unittest

from stops import Stops


class Stopping(unittest.TestCase):
    def setUp(self):
        self.now = 1_800_000_000
        self.stops = Stops(lambda: self.now)

    def look(self, state, minutes=1, **more):
        out = []
        for _ in range(minutes):
            self.now += 60
            out += [(line["ok"], line["text"]) for line in self.stops.look({"docker/a": state}, **more)]
        return out

    def test_stopped_and_back(self):
        self.assertEqual(self.look(True, 5), [])
        self.assertEqual(self.look(False, 10), [(False, "Stopped")], "said once")
        self.assertEqual(self.look(True, 5), [(True, "Back after 10 minutes")])

    def test_a_short_one_leaves_no_line(self):
        self.look(True)
        self.assertEqual(self.look(False) + self.look(True), [])

    def test_a_button_is_no_stop(self):
        self.look(True)
        self.assertEqual(self.look(False, 5, busy={"docker/a"}) + self.look(True), [])

    def test_what_was_off_from_the_start_is_nothing_new(self):
        self.assertEqual(self.look(False, 5) + self.look(True, 2), [])

    def test_turned_off_without_an_error_is_no_stop(self):
        self.look(True)
        self.assertEqual(self.look(None, 5), [])

    def test_one_that_is_gone_is_forgotten(self):
        self.look(True)
        self.look(False, 3)
        self.assertEqual(self.stops.look({}), [])
        self.assertEqual(self.look(True, 3), [])
