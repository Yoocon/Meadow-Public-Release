"""The computer to wake and the regular jobs: nothing without the file, nothing odd in it, and the signal itself"""

import socket
import tempfile
import threading
import time
import unittest
from unittest import mock

import extras
import helper
import wake
from docker_source import seconds

MAC = "AA-bb-cc-dd-ee-0f"


class Source:
    kind = "docker"

    def __init__(self):
        self.state, self.began, self.gate = "failed", [], threading.Event()

    def look(self):
        return []

    def job(self, name):
        if name == "gone":
            raise helper.DockerError("There is no such container")
        return {"state": self.state, "at": 1}

    def run_job(self, name):
        self.began.append(name)

    def wake(self, pc):
        self.began.append(pc["mac"])
        self.gate.wait(5)
        return "It is awake"


class Box:
    def numbers(self):
        return {}

    def heat(self):
        return None, None


class Extras(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        for constant in ("ALLOW", "HISTORY", "KEPT", "PASSWORD", "EXTRAS"):
            change = mock.patch.object(helper, constant, f"{folder.name}/{constant}.json")
            change.start()
            self.addCleanup(change.stop)
        self.source = Source()
        self.helper = helper.Helper(self.source, Box())
        self.extras = self.helper.extras

    def until(self, check):
        end = time.monotonic() + 5
        while not check():
            self.assertLess(time.monotonic(), end, "it never came to that")
            time.sleep(0.01)

    def act(self, app, action):
        return self.helper.act(app, action, None, None)[0]

    def test_nothing_shows_before_it_was_set_up(self):
        door = self.helper.door()
        self.assertEqual((door["wake"], door["again"]), (None, {}))
        self.assertNotIn("pc", [t["kind"] for t in self.helper.look()["things"]])
        self.assertEqual((self.act(extras.PC, "wake"), self.act("job/x", "again"), self.source.began), (404, 404, []))

    def test_a_computer_is_woken_once_at_a_time(self):
        self.extras.wake("on", "Gaming PC", MAC, "192.168.1.50:445")
        self.assertEqual(self.helper.door()["wake"], extras.PC)
        self.assertEqual([t["name"] for t in self.helper.look()["things"] if t["kind"] == "pc"], ["Gaming PC"])
        self.assertEqual(
            (self.act(extras.PC, "wake"), self.act(extras.PC, "wake"), self.act("docker/a", "wake")), (202, 409, 404)
        )
        self.assertFalse(self.helper.busy.locked(), "it is in nobody's way")
        self.source.gate.set()
        self.until(lambda: self.helper.jobs[extras.PC]["state"] == "ok")
        self.assertEqual(self.source.began, ["aa:bb:cc:dd:ee:0f"])
        self.assertEqual([e["name"] for e in self.helper.history()], ["Gaming PC"])
        self.extras.wake("off")
        self.assertIsNone(self.helper.door()["wake"])

    def test_a_job_runs_again_only_when_it_is_named_and_does_not_run(self):
        self.extras.again("add", "nightly", "Nightly backup")
        self.extras.again("add", "gone")
        self.assertEqual(self.helper.door()["again"], {"job/nightly": {"title": "Nightly backup", "state": "failed", "at": 1}})
        self.assertEqual((self.act("job/nightly", "again"), self.act("job/other", "again")), (202, 404))
        self.until(lambda: not self.helper.busy.locked())
        self.source.state = "running"
        self.assertEqual(self.act("job/nightly", "again"), 409)
        self.source.state = "ok"
        with self.helper.busy:
            self.assertEqual(self.act("job/nightly", "again"), 409, "not next to an update")
        self.assertEqual(self.source.began, ["nightly"])
        self.extras.again("remove", "nightly")
        self.assertEqual(self.helper.door()["again"], {})

    def test_odd_words_change_nothing(self):
        good = ("on", "PC", MAC, "192.168.1.50:445")
        for at, odd in (
            (2, "aa:bb"),
            (2, f"{MAC};x"),
            (3, "8.8.8.8:445"),
            (3, "192.168.1.50"),
            (3, "192.168.1.50:99999"),
            (3, "127.0.0.1:80"),
        ):
            with self.assertRaises(extras.Mistake):
                self.extras.wake(*good[:at], odd, *good[at + 1 :])
        for words in ((), ("on",), ("add", "../x"), ("add", "-x"), ("add", "a b"), ("add",)):
            with self.assertRaises(extras.Mistake):
                self.extras.again(*words)
        self.assertEqual(self.extras.read(), {"pc": None, "jobs": {}})
        for broken in ("{", '{"pc": {"name": 1}}', "[]", '{"jobs": 3}'):
            with open(self.extras.path, "w") as f:
                f.write(broken)
            self.assertEqual(self.extras.read(), {"pc": None, "jobs": {}}, broken)


class Signal(unittest.TestCase):
    def test_it_is_what_a_network_card_waits_for(self):
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as card:
            card.bind(("127.0.0.1", 0))
            card.settimeout(5)
            wake.signal("aa:bb:cc:dd:ee:0f", "127.0.0.1", card.getsockname()[1])
            self.assertEqual(card.recv(200), b"\xff" * 6 + bytes.fromhex("aabbccddee0f") * 16)

    def test_on_means_that_it_answers_even_with_a_no(self):
        with socket.create_server(("127.0.0.1", 0)) as there:
            port = there.getsockname()[1]
            self.assertTrue(wake.is_on(f"127.0.0.1:{port}"))
        self.assertTrue(wake.is_on(f"127.0.0.1:{port}"))
        with mock.patch.object(wake, "signal") as sent, mock.patch.object(wake, "is_on", return_value=False):
            self.assertFalse(wake.wake("aa:bb:cc:dd:ee:0f", "127.0.0.1", "127.0.0.1:1", long=0.5))
            sent.assert_called_once()

    def test_dockers_time(self):
        self.assertEqual(seconds("1970-01-02T00:00:01.123456789Z".replace("1970", "2026")), 1767312001)
        self.assertIsNone(seconds("0001-01-01T00:00:00Z"))


if __name__ == "__main__":
    unittest.main()
