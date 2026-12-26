"""The line of updates: one after another, and a failed one ends it. The apps and their updates are pretend ones."""

import tempfile
import threading
import time
import unittest
from unittest import mock

import helper


class Source:
    kind, updates = "docker", "docker/"

    def __init__(self):
        self.gates, self.began, self.fails = {}, [], set()

    def look(self):
        return [{"source": f"docker/{n}", "kind": "docker", "name": n, "up": True, "state": "on", "ports": []} for n in "abcd"]

    def update(self, name, digest, say):
        self.began.append((name, digest))
        self.gates.setdefault(name, threading.Event()).wait(5)
        if name in self.fails:
            raise helper.DockerError("It did not start")
        return "Updated", {}

    def restart(self, name, say):
        return "Restarted"


class Box:
    def numbers(self):
        return {}

    def heat(self):
        return None, None


class Line(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        names = {"ALLOW": "allow", "HISTORY": "history", "KEPT": "undo", "PASSWORD": "password", "EXTRAS": "extras"}
        for constant, name in names.items():
            change = mock.patch.object(helper, constant, f"{folder.name}/{name}.json")
            change.start()
            self.addCleanup(change.stop)
        helper.write_json(helper.ALLOW, {"update": True, "restart": True})
        self.source = Source()
        self.helper = helper.Helper(self.source, Box())
        self.helper.newer = {n: {"from": "1", "to": "2", "risk": [], "copy": [], "digest": f"new-{n}"} for n in "abcd"}
        self.addCleanup(self.finish)

    def finish(self):
        self.open(*"abcd")
        self.until(lambda: not self.helper.busy.locked())

    def open(self, *names):
        for name in names:
            self.source.gates.setdefault(name, threading.Event()).set()

    def press(self, name, action="update"):
        return self.helper.act(f"docker/{name}", action, "2" if action == "update" else None, None)

    def until(self, check):
        end = time.monotonic() + 5
        while not check():
            self.assertLess(time.monotonic(), end, "it never came to that")
            time.sleep(0.01)

    def places(self):
        return {app: job["place"] for app, job in self.helper.door()["jobs"].items() if job["state"] == "waiting"}

    def state(self, name):
        return self.helper.jobs.get(f"docker/{name}", {}).get("state")

    def test_they_run_in_the_order_of_the_presses(self):
        self.assertEqual(self.press("a")[1]["state"], "running")
        for name in "cb":
            self.assertEqual((self.press(name)[0], self.press(name)[0]), (202, 409), "once in the line is enough")
        self.assertEqual(self.places(), {"docker/c": 1, "docker/b": 2})
        self.assertEqual(self.press("d", "restart")[0], 409, "only updates wait")
        self.assertEqual(self.press("a")[0], 409)
        self.open(*"abc")
        self.until(lambda: self.state("b") == "ok")
        self.assertEqual([n for n, _ in self.source.began], ["a", "c", "b"])
        self.until(lambda: not self.helper.busy.locked())
        self.assertEqual(self.press("d", "restart")[0], 202, "and the buttons are free again")

    def test_a_failed_one_ends_the_line(self):
        self.source.fails.add("b")
        for name in "abcd":
            self.press(name)
        self.open(*"abcd")
        self.until(lambda: self.helper.halt)
        halt = {"app": "docker/b", "text": "It did not start", "left": ["docker/c", "docker/d"]}
        self.assertEqual((self.helper.door()["halt"], self.places()), (halt, {}))
        self.until(lambda: not self.helper.busy.locked())
        self.assertEqual([n for n, _ in self.source.began], ["a", "b"])
        self.assertEqual(self.press("b", "leave")[0], 200)
        self.assertIsNone(self.helper.door()["halt"])

    def test_one_can_be_taken_out(self):
        for name in "abc":
            self.press(name)
        self.assertEqual((self.press("b", "leave")[0], self.press("b", "leave")[0]), (200, 409))
        self.open(*"abc")
        self.until(lambda: self.state("c") == "ok")
        self.assertEqual([n for n, _ in self.source.began], ["a", "c"])

    def test_what_changed_meanwhile_is_left_out(self):
        for name in "abc":
            self.press(name)
        self.helper.newer["b"] |= {"risk": ["It keeps files inside"]}
        self.open(*"abc")
        self.until(lambda: self.state("c") == "ok")
        self.assertEqual(self.helper.jobs["docker/b"]["text"], helper.SKIPPED)
        self.assertEqual([n for n, _ in self.source.began], ["a", "c"])
        self.assertEqual(self.press("b")[0], 202, "it can be asked for again at once")

    def test_the_ready_made_image_gets_its_buttons_from_compose(self):
        with mock.patch("builtins.print") as said:
            helper.allow_from("restart, notes shutdown")
        self.assertEqual([helper.switched_on(w) for w in ("restart", "update", "logs", "notes")], [True, False, False, True])
        self.assertIn("no button called shutdown", said.call_args[0][0])
        helper.allow_from(None)  # everybody else: the file stays as it is
        self.assertTrue(helper.switched_on("restart"))
        helper.allow_from("")
        self.assertFalse(helper.switched_on("restart"))

    def test_switching_updates_off_stops_the_rest(self):
        self.press("a")
        self.press("b")
        helper.write_json(helper.ALLOW, {"update": False})
        self.open(*"ab")
        self.until(lambda: self.state("b") == "failed")
        self.assertEqual([n for n, _ in self.source.began], ["a"])


if __name__ == "__main__":
    unittest.main()
