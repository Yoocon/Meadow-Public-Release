"""The daily look for new errors: it learns first, tells only what is new, and hides what is secret"""

import tempfile
import unittest

from phone_alerts import Watch
from sweep import DAY, FORGET, Sweep


class Daily(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path, self.now = f"{folder.name}/errors.json", 1_000_000
        self.sweep = Sweep(self.path, lambda: self.now)

    def day(self, *lines, sure=False):
        self.now += DAY
        self.sweep.look(lambda since: [("docker/films", "films", "\n".join(lines), sure)])
        news = self.sweep.news()
        return news and [line for app in news["apps"] for line in app["lines"]]

    def test_only_what_was_not_there_before(self):
        old = "2026-12-26 10:00:01 ERROR job 4711 failed after 30 s"
        self.assertIsNone(self.day(old))  # the first day it learns
        self.assertIsNone(self.day("2027-01-03 09:12:44 ERROR job 9 failed after 2 s"))
        self.assertEqual(self.day(old, "ERROR the disk is gone", "INFO 0 errors", "all is well"), ["ERROR the disk is gone"])
        self.assertIsNone(self.day("ERROR the disk is gone"))
        self.now += FORGET
        self.assertEqual(self.day("ERROR the disk is gone"), ["ERROR the disk is gone"])

    def test_once_a_day(self):
        self.assertTrue(self.sweep.due())
        self.day("x")
        self.assertFalse(self.sweep.due())
        self.now += DAY
        self.assertTrue(self.sweep.due())

    def test_secrets_are_neither_shown_nor_kept(self):
        self.day("x")
        shown = self.day("ERROR login failed for postgres://me:hunter2@db/x", "ERROR token=abcdef123456 refused")
        with open(self.path) as file:
            kept = file.read()
        for text in (str(shown), kept):
            self.assertNotIn("hunter2", text)
            self.assertNotIn("abcdef123456", text)

    def test_a_long_list_is_cut(self):
        self.day("x")
        self.day(*(f"ERROR {word} is broken" for word in ("one", "two", "three", "four", "five")))
        app = self.sweep.news()["apps"][0]
        self.assertEqual((len(app["lines"]), app["more"]), (3, 2))

    def test_the_phone_hears_of_it_once(self):
        watch = Watch(f"{self.path}.told", lambda: self.now)
        errors = {"at": 5, "apps": [{"name": "films"}, {"name": "photos"}]}
        message = watch.look({}, errors=errors)
        self.assertEqual([m["body"] for m in message], ["films and photos. Tap to read them, under Updates."])
        self.assertEqual(watch.look({}, errors=errors), [])
        self.assertEqual(Watch(f"{self.path}.told", lambda: self.now).look({}, errors=errors), [])
        self.assertEqual(watch.look({}, errors=None), [])
