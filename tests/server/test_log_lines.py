"""Secrets stay out of the log lines"""

import time
import unittest

import log_lines


class Secrets(unittest.TestCase):
    def test_a_very_long_line_does_not_hold_everything_up(self):
        start = time.monotonic()
        self.assertEqual(
            log_lines.pick("x" * 50000 + " password=hunter2\nfine"), {"trouble": False, "lines": ["[long line]", "fine"]}
        )
        log_lines.pick("\n".join(["x" * log_lines.TOO_LONG] * 20))
        self.assertLess(time.monotonic() - start, 5)

    def test_nothing_secret_stays(self):
        secrets = [
            "hunter2",
            "Zx9kQ2mP7vL4",
            "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl",
            "tskey-auth-k123456CNTRL-abcdefgh",
            "me@home.example",
            "192.168.1.20",
            "4f1c9a7be02d4c55aa10",
            "ghp_abcdefghijklmnop1234",
            "QWxhZGRpbjpvcGVuIHNlc2FtZQ==",
        ]
        lines = [
            "login failed, password: hunter2",
            'config {"db_password":"hunter2","port":1}',
            "wrong passphrase hunter2 for vault",
            "GET /api?apikey=Zx9kQ2mP7vL4&x=1 500",
            "X-Api-Key: Zx9kQ2mP7vL4",
            "api_key = Zx9kQ2mP7vL4",
            "Authorization: Bearer Zx9kQ2mP7vL4",
            "using bearer Zx9kQ2mP7vL4 now",
            "postgres://admin:hunter2@db/x failed",
            "cannot reach https://anna:hunter2secret@nas.example.com/ now",
            "https://site.example/cb?code=Zx9kQ2mP7vL4",
            "token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl expired",
            "key tskey-auth-k123456CNTRL-abcdefgh rejected",
            "mail to me@home.example bounced",
            "peer 192.168.1.20 refused",
            "session 4f1c9a7be02d4c55aa10 not found",
            "cloning with ghp_abcdefghijklmnop1234",
            "Cookie: sid=Zx9kQ2mP7vL4; a=b",
            "Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ==",
            "\x1b[31mERROR\x1b[0m secret hunter2",
            "--password hunter2",
            "token=Zx9kQ2mP7vL4",
            "ENCRYPTION_KEY=Zx9kQ2mP7vL4",
            "accessToken: 'Zx9kQ2mP7vL4'",
        ]
        shown = "\n".join(log_lines.pick("\n".join(part))["lines"].__str__() for part in (lines[:12], lines[12:]))
        for secret in secrets:
            self.assertNotIn(secret, shown)
        self.assertNotIn("\x1b", shown)

    def test_spoken_secrets_and_long_addresses(self):
        for line in (
            "token is abc123",
            "the api key was abcdefgh",
            "password abc",
            "key 9f8e7d6c rejected",
            "peer fd7a:115c:a1e0::4b01:2c3d%eth0 left",
            "peer 2001:db8:0:0:1:0:0:1 left",
            "from fe80::1",
            "card aa:bb:cc:dd:ee:ff joined",
        ):
            self.assertNotRegex(log_lines.clean(line), "abc123|abcdefgh|abc$|9f8e|fd7a|4b01|db8|fe80|aa:bb", line)

    def test_ordinary_lines_stay_readable(self):
        for line in (
            "Started std::thread at 01:02:03",
            "key not found in the cache",
            "token expired",
            "[Error] Unable to open database file /config/sonarr.db",
            "2026-12-24 01:02:03 WARN connection to jellyfin refused",
            "HTTP 500 for /api/v3/series in 1203 ms",
        ):
            self.assertEqual(log_lines.clean(line), line)

    def test_long_lines_are_cut_after_cleaning(self):
        line = log_lines.clean("x " * 100 + "password=" + "a1" * 200)
        self.assertLessEqual(len(line), log_lines.LONGEST + 1)
        self.assertNotIn("a1a1", line)
