"""The settings file: the example works as it is and with everything switched on, and every mistake says its line and what to write."""

import json
import re
import unittest
from pathlib import Path

from picks import Refused
from settings_file import Settings, creatures, merged

EXAMPLE = (Path(__file__).resolve().parents[2] / "settings.example.conf").read_text()
THERE = {"docker/jellyfin": True, "docker/my-own-program": None, "docker/nightly-backup": None}


def read(text, kind="docker", there=THERE):
    settings = Settings(text, kind, there)
    commands = settings.commands()
    ranch = json.loads(commands.pop(0)[1]) if commands and commands[0][0] == "map" else None
    return settings.wrong, commands, ranch


class SettingsFile(unittest.TestCase):
    def test_the_example_changes_nothing_that_is_on(self):
        wrong, commands, ranch = read(EXAMPLE)
        self.assertEqual(wrong, [])
        off = [("deny", what) for what in ("restart", "update", "logs", "notes", "errors")]
        self.assertEqual(commands, [("port", "8090"), ("terminal", "off"), ("alerts", "off"), *off])
        self.assertEqual(ranch, {"picks": [], "look": {"building_labels": False}})

    def test_every_line_of_the_example_works_without_its_mark(self):
        everything = re.sub(r"^#(?=[\[\w-]+[^#\n]*( = |\]))", "", EXAMPLE, flags=re.M)
        wrong, commands, ranch = read(everything)
        self.assertEqual(wrong, [])
        self.assertIn(("wake", "on", "Gaming PC", "aa:bb:cc:dd:ee:ff", "192.168.1.50:445"), commands)
        self.assertIn(("again", "add", "nightly-backup", "Nightly backup"), commands)
        self.assertEqual(
            [p["source"] for p in ranch["picks"]],
            ["pc/1", "docker/jellyfin", "node/this", "docker/my-own-program", "web/https://nas.example.com/"],
        )
        self.assertEqual(ranch["look"]["location"], {"latitude": 52.5, "longitude": 13.4})
        rows = merged({}, ranch)["picks"]
        self.assertEqual([r["habitat"] for r in rows], ["workshop", "media", "base", "daily", "daily"])
        self.assertEqual([r["sleeps"] for r in rows], [True, False, False, True, False])
        self.assertEqual([r["id"] for r in rows], ["gaming-pc", "jellyfin", "this-server", "my-own-program", "nas-example-com"])

    def test_mistakes_say_the_line_and_what_to_write(self):
        for text, line, words in [
            ("[buttons]\nrestart = yess", 2, "restart = on or restart = off"),
            ("[buttons]\nrestrat = on", 2, "Did you mean restart?"),
            ("[butons]\nrestart = on", 1, "Did you mean buttons?"),
            ("restart = on", 1, "like [buttons]"),
            ("[buttons]\nrestart on", 2, "name = value"),
            ("[run again]\nnightly-backupp = Nightly backup", 2, "Did you mean nightly-backup?"),
            ("[hub]\nport = 80900", 2, "port = 8090"),
            ("[hub]\nterminal = on", 2, "terminal = anna"),
            ("[hub]\nterminal = root", 2, "never for root"),
            ("[hub]\nport = 8090\n\nport = 8091", 4, "first time in line 2"),
            ("[map]\nlatitude = 52,5\nlongitude = 13.4", 2, "Write a number"),
            ("[map]\nlatitude = 52.5", 2, "together"),
            ("[map]\npictures = 90", 2, "auto, 60 or 30"),
            ("[wake]\nname = PC\ncard = aa:bb:cc", 1, "answers = 192.168.1.50:445"),
            ("[wake]\ncard = aa:bb:cc\nanswers = 192.168.1.50:445", 2, "aa:bb:cc:dd:ee:ff"),
            ("[wake]\ncard = aa:bb:cc:dd:ee:ff\nanswers = 192.168.1.50", 3, "192.168.1.50:445"),
            ("[app jellyfinn]\ncreature = Projelly", 1, "Did you mean jellyfin?"),
            ("[app jellyfin]\nname = Films", 1, "creature = "),
            ("[app jellyfin]\ncreature = Projely", 2, "Did you mean projelly?"),
            ("[app jellyfin]\ncreature = Projelly\nplace = mainstreet", 3, "Did you mean main street?"),
            ("[app jellyfin]\ncreature = Projelly\nlink = films.example.com", 3, "https://"),
            ("[app jellyfin]\ncreature = Projelly\n[app my-own-program]\ncreature = projelly", 4, "in line 2"),
            ("[app jellyfin]\ncreature = Projelly\n[app jellyfin]\ncreature = Narwave", 3, "twice"),
        ]:
            with self.subTest(text):
                wrong = read(text)[0]
                self.assertEqual(len(wrong), 1, wrong)
                self.assertTrue(wrong[0].startswith(f"Line {line}: "), wrong)
                self.assertIn(words, wrong[0])

    def test_proxmox(self):
        there = {"lxc/101": True, "qemu/102": False}
        wrong, commands, ranch = read(
            "[buttons]\nupdate = on\nbackups = local\n[app 101]\ncreature = projelly\n[app 102:sonarr]\ncreature = narwave",
            "proxmox",
            there,
        )
        self.assertEqual((wrong, commands), ([], [("allow", "update", "local")]))
        self.assertEqual([p["source"] for p in ranch["picks"]], ["lxc/101", "qemu/102:sonarr"])
        self.assertIn("only on Docker", read("[buttons]\nlogs = on", "proxmox", there)[0][0])
        self.assertIn("Write [app 101]", read("[app jellyfin]\ncreature = projelly", "proxmox", there)[0][0])

    def test_the_file_goes_on_top_of_what_the_page_has(self):
        now = {
            "picks": [
                {
                    "id": "films",
                    "source": "docker/jellyfin",
                    "creature": "projelly",
                    "name": "Films",
                    "guide": "https://a.example/",
                }
            ],
            "frame_rate": "30",
        }
        ranch = lambda text: read(text)[2]
        after = merged(now, ranch("[app jellyfin]\ncreature = narwave\ndoes = New words"))
        self.assertEqual(after["frame_rate"], "30")
        one = after["picks"][0]
        self.assertEqual(
            (one["id"], one["name"], one["creature"], one["does"], one["guide"]),
            ("films", "Films", "narwave", "New words", "https://a.example/"),
        )
        with self.assertRaisesRegex(Refused, "Projelly looks after Films"):
            merged(now, ranch("[app my-own-program]\ncreature = projelly"))

    def test_on_proxmox_a_number_gets_the_name_of_its_machine(self):
        there, names = {"lxc/101": True, "lxc/102": True}, {"lxc/101": "jellyfin", "lxc/102": "my-notes"}
        settings = Settings("[app 101]\ncreature = projelly\n[app 102]\ncreature = truffind", "proxmox", there, names)
        rows = merged({}, json.loads(settings.commands()[0][1]))["picks"]
        self.assertEqual([(r["id"], r["name"]) for r in rows], [("jellyfin", "Jellyfin"), ("my-notes", "My-notes")])
        self.assertEqual(rows[0]["does"], "Movies and shows")

    def test_it_knows_every_creature_of_the_page(self):
        self.assertEqual(len(creatures()), 44)


if __name__ == "__main__":
    unittest.main()
