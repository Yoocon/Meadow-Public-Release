"""What the page and the phones get, with a pretend helper"""

import tempfile
import unittest
from unittest import mock

import hub

LOGIN = {"token": "token", "key": "key"}
PICKS = [("docker/films", "projelly"), ("docker/db", "padillo"), ("heat", "thermoose"), ("lxc/101", "cameraleon")]


def thing(source, up=True, **more):
    kind = source.partition("/")[0]
    return {
        "source": source,
        "kind": kind,
        "name": source.partition("/")[2] or "Temperature",
        "up": up,
        "state": "on" if up else "off",
        "ports": [],
        "image": "x",
        **more,
    }


class Hub(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.things = {
            t["source"]: t
            for t in (thing("docker/films"), thing("docker/db"), thing("heat", heat=50.0), thing("lxc/101", number=101))
        }
        self.busy, self.problem, self.good, self.failed = [], "", ["pass"], {}
        patch = mock.patch.object(hub, "ask", self.ask)
        patch.start()
        self.addCleanup(patch.stop)
        self.hub = hub.Hub(f"{folder.name}/settings.json")
        for source, creature in PICKS:
            self.hub.picks.pick({"source": source, "creature": creature}, list(self.view().lines.values()))

    def ask(self, verb, token=None, key=None, passes=()):
        good = [p for p in passes if p in self.good]
        if verb == "watch" and not good:
            return 401, {}
        return 200, {
            "things": list(self.things.values()),
            "problem": self.problem,
            "passes": good,
            "busy": self.busy,
            "failed": self.failed,
        }

    def view(self):
        self.hub.seen = None
        return self.hub.view(LOGIN)

    def test_a_number_that_nobody_measured_is_left_out(self):
        self.things["docker/films"] |= {"cpu": 0.5, "mem": None, "disk": float("nan")}
        self.assertEqual(self.hub.report(self.view())["films"], {"up": True, "cpu": 0.5, "place": "films"})

    def test_a_failed_job_is_told_by_name_and_one_that_is_down_only_once(self):
        self.failed = {"backup/1a": {"name": "Backup", "at": 5}, "docker/films": {"name": "films", "at": 5}}
        self.things["docker/films"] |= {"up": False}
        seen = self.hub.trouble(["pass"])[1]["seen"]
        self.assertEqual(seen["job/backup/1a"], {"name": "Backup ended with an error", "app": None})
        self.assertEqual({k for k in seen if "films" in k}, {"down/films"})
        self.assertEqual(self.hub.trouble([])[1], {})

    def test_gone_only_when_the_server_could_look_everywhere(self):
        del self.things["docker/films"]
        self.assertEqual(self.hub.report(self.view())["films"], {"up": None, "gone": True})
        self.problem = "Docker does not answer."
        self.assertEqual(self.hub.report(self.view())["films"], {"up": None})

    def test_what_the_phones_hear_of(self):
        self.assertEqual(self.hub.trouble(["pass"]), (["pass"], {"seen": {}, "blind": set(), "own": set(), "errors": None}))
        self.things["docker/films"]["up"] = False
        self.things["docker/db"] |= {"up": True, "disk": 0.95}
        self.things["heat"]["heat"] = 99.0
        self.busy = ["docker/films"]
        good, said = self.hub.trouble(["pass", "over"])
        self.assertEqual((good, said["own"]), (["pass"], {"films"}))
        self.assertEqual(
            {k: v["name"] for k, v in said["seen"].items()},
            {
                "down/films": "films",
                "full/db/disk": "The disk of db is almost full",
                "heat/temperature": "The server is dangerously hot",
            },
        )

    def test_nobody_is_told_when_every_login_has_ended(self):
        self.good = []
        self.assertEqual(self.hub.trouble(["pass"]), ([], {}))

    def test_a_name_may_be_the_same_as_a_source(self):
        self.hub.picks.pick({"source": "heat", "creature": "thermoose", "name": "heat"}, list(self.view().lines.values()))
        self.assertEqual(self.hub.picks.read()["picks"][2]["name"], "heat")
        self.assertEqual(self.hub.picks.problem, "")

    def test_no_answer_is_not_good_news(self):
        self.things["docker/films"]["up"] = None
        self.assertIn("down/films", self.hub.trouble(["pass"])[1]["blind"])

    def test_the_settings_say_where_a_button_goes(self):
        apps = {a["id"]: a for a in self.hub.settings(LOGIN, "home", None)["apps"]}
        self.assertEqual([apps[i].get("action") for i in ("films", "temperature", "101")], ["docker/films", None, "lxc/101"])
        self.assertEqual((apps["101"]["machine"], apps["films"]["machine"]), ({"kind": "lxc", "number": 101}, {"kind": "docker"}))
        self.assertEqual(apps["temperature"]["heat_limits"], hub.HEAT)
