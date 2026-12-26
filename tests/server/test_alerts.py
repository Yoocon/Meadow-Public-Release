"""When an alert goes out, and how it is sealed"""

import tempfile
import types
import unittest

import phone_alerts
import web_push


class Watching(unittest.TestCase):
    """When an alert goes out, by a clock that the test turns."""

    def setUp(self):
        self.now = 1_800_000_000
        self.folder = tempfile.TemporaryDirectory()
        self.path = f"{self.folder.name}/told.json"
        self.watch = phone_alerts.Watch(self.path, lambda: self.now)
        self.now += 3600

    def tearDown(self):
        self.folder.cleanup()

    def go(self, minutes, *down, **more):
        """Everybody in `down` is down for so long. Gives the titles and texts that went out."""
        said = []
        seen = {k if "/" in k else f"down/{k}": {"name": k.split("/")[-1].title(), "app": None if "/" in k else k} for k in down}
        for _ in range(round(minutes * 3)):
            self.now += 20
            said += [(m["title"], m["body"], m["app"]) for m in self.watch.look(seen, **more)]
        return said

    def test_once_when_it_breaks_and_once_when_it_works_again(self):
        self.assertEqual(self.go(2.5, "sonarr"), [], "a short one")
        self.assertEqual(self.go(10), [])
        self.assertEqual(
            self.go(600, "sonarr"),
            [("Sonarr doesn't answer", "For 3 minutes now. Tap to look at it.", "sonarr")],
            "ten hours, one alert",
        )
        self.assertEqual(self.go(1), [])
        self.assertEqual(self.go(5, "sonarr"), [], "back again right away is still the same problem")
        [(title, body, app)] = self.go(60)
        self.assertEqual((title, app), ("Sonarr works again", "sonarr"))
        self.assertRegex(body, r"^It was down for \d+ hours\.$")

    def test_several_come_as_one(self):
        self.go(1, "a")
        said = self.go(5, "a", "b", "c", "d", "e", "f")
        self.assertEqual(said, [("6 apps don't answer", "A, B, C and 3 more.", None)])
        self.assertEqual(self.go(5), [("6 apps work again", "A, B, C and 3 more.", None)])
        said = self.go(5, "a", "b", "full/a disk is full")
        self.assertEqual(said, [("3 problems on your server", "A and B don't answer. A Disk Is Full.", None)])

    def test_work_from_the_hub_is_quiet(self):
        self.assertEqual(self.go(20, "sonarr", own={"sonarr"}), [])
        self.assertEqual(self.go(2, "sonarr"), [])
        self.assertEqual(len(self.go(5, "sonarr")), 1, "still down long after it")

    def test_no_data_is_not_good_news(self):
        self.assertEqual(len(self.go(5, "sonarr")), 1)
        self.assertEqual(self.go(60, blind={"down/sonarr"}), [])
        self.assertEqual(len(self.go(5)), 1)

    def test_a_restart_of_the_hub_tells_nothing_twice(self):
        self.assertEqual(len(self.go(5, "sonarr")), 1)
        self.watch = phone_alerts.Watch(self.path, lambda: self.now)
        self.assertEqual(self.go(20, "sonarr"), [])
        self.assertEqual(len(self.go(5)), 1)
        self.watch = phone_alerts.Watch(self.path, lambda: self.now)
        self.assertEqual(self.go(4.5, "radarr"), [], "the whole server may be starting")
        self.assertEqual(len(self.go(8, "radarr")), 1)

    def test_one_that_keeps_breaking_does_not_ring_all_night(self):
        said = []
        for _ in range(24):  # eight hours: ten minutes down, ten minutes up
            said += self.go(10, "sonarr") + self.go(10)
        self.assertLessEqual(len(said), 4, said)

    def test_something_else_than_an_app(self):
        self.assertEqual(
            self.go(4, "full/The disk of Photos is almost full"),
            [("The Disk Of Photos Is Almost Full", "Tap to open the hub.", None)],
        )
        self.assertEqual(self.go(2), [])
        self.assertEqual(self.go(2), [("Good again", "This is over: The Disk Of Photos Is Almost Full.", None)])

    def test_what_could_not_be_sent_is_tried_again(self):
        phones = phone_alerts.Phones(self.folder.name)
        phones.phones = [{"endpoint": "x", "p256dh": "", "auth": "", "pass": ""}]
        tries = []
        answers = iter(["later", "later", "sent"])
        phones.sender = types.SimpleNamespace(send=lambda phone, message, topic: tries.append(message["title"]) or next(answers))
        phones.tell({"title": "one", "tag": "t"})
        for _ in range(4):
            phones.try_again()
        self.assertEqual(tries, ["one"] * 3)


class Sealing(unittest.TestCase):
    def test_the_example_of_the_standard(self):
        """RFC 8291, section 5."""
        from cryptography.hazmat.primitives.asymmetric import ec

        once = ec.derive_private_key(
            int.from_bytes(web_push.unb64("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"), "big"), ec.SECP256R1()
        )
        sealed = web_push.seal(
            b"When I grow up, I want to be a watermelon",
            "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
            "BTBZMqHH6r4Tts7J_aSIgg",
            once,
            web_push.unb64("DGv6ra1nlYgDCS1FRnbzlw"),
        )
        self.assertEqual(
            web_push.b64(sealed),
            "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_"
            "yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
        )

    def test_only_the_makers_push_services(self):
        for good in (
            "https://web.push.apple.com/Q",
            "https://fcm.googleapis.com/fcm/send/x",
            "https://updates.push.services.mozilla.com/wpush/v2/x",
            "https://wns2-x.notify.windows.com/w/?token=x",
        ):
            self.assertTrue(web_push.allowed(good), good)
        for bad in (
            "http://web.push.apple.com/Q",
            "https://push.apple.com.evil.example/",
            "https://evilpush.apple.com.example/",
            "https://a:b@web.push.apple.com/",
            "https://web.push.apple.com:8443/",
            "https://192.168.1.10/",
            "file:///etc/passwd",
            "",
            "https://[/",
        ):
            self.assertFalse(web_push.allowed(bad), bad)
