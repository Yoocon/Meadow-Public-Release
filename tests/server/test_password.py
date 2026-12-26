"""The password, the logins and what a watch pass can do, by a clock that the test turns"""

import tempfile
import unittest

import password

FIRST, SECOND = "correct horse 1", "battery staple 2"


class Logins(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path, self.now = f"{folder.name}/password.json", 1_800_000_000
        password.save(self.path, FIRST)
        self.logins, self.keys = self.fresh(), {}

    def fresh(self):
        return password.Logins(self.path, lambda: self.now)

    def login(self, word=FIRST):
        status, answer = self.logins.login(word, "home")
        self.assertEqual(status, 200, answer)
        self.keys[answer["token"]] = answer["key"]
        return answer["token"]

    def opens(self, token):
        return self.logins.knows(token, self.keys.get(token, "x"))

    def test_a_login_lasts_until_it_is_ended(self):
        token = self.login()
        self.now += 170 * password.DAY
        self.assertTrue(self.opens(token))
        self.now += 170 * password.DAY
        self.logins = self.fresh()
        self.assertTrue(self.opens(token), "each visit counts, also over a restart")
        self.now += 181 * password.DAY
        self.assertFalse(self.opens(token))
        for odd in ("", None, "x", token + "x"):
            self.assertFalse(self.opens(odd))

    def test_no_file_has_a_token_or_the_password(self):
        token = self.login()
        for path in (self.path, self.logins.list):
            with open(path) as f:
                text = f.read()
            self.assertNotIn(token, text)
            self.assertNotIn(self.keys[token], text)
            self.assertNotIn(FIRST, text)

    def test_signing_out_here_and_everywhere(self):
        one, two, three = self.login(), self.login(), self.login()
        self.logins.logout(one)
        self.assertEqual([self.opens(t) for t in (one, two, three)], [False, True, True])
        self.logins.logout(two, everywhere=True)
        self.assertEqual([self.opens(t) for t in (two, three)], [False, False])

    def test_a_new_password_keeps_only_this_login(self):
        mine, other = self.login(), self.login()
        self.assertEqual(self.logins.change(mine, "wrong wrong", SECOND, "home")[0], 403)
        self.assertEqual(self.logins.change(mine, FIRST, "short", "home")[0], 400)
        self.assertTrue(self.opens(other), "nothing changed so far")
        self.assertEqual(self.logins.change(mine, FIRST, SECOND, "home"), (200, {}))
        self.assertEqual([self.opens(t) for t in (mine, other)], [True, False])
        self.assertEqual(self.logins.login(FIRST, "home")[0], 401)
        self.login(SECOND)

    def test_wrong_ones_lock_the_change_like_the_login(self):
        token = self.login()
        for _ in range(password.EACH):
            self.assertEqual(self.logins.change(token, "wrong wrong", SECOND, "home")[0], 403)
        self.assertEqual(self.logins.change(token, FIRST, SECOND, "home")[0], 429)
        self.assertEqual(self.logins.login(FIRST, "home")[0], 429)
        self.assertEqual(self.logins.login(FIRST, "elsewhere")[0], 200, "another address is not locked")
        self.now += password.LOCK + 1
        self.assertEqual(self.logins.change(token, FIRST, SECOND, "home")[0], 200)

    def test_a_watch_pass_only_watches_and_ends_with_its_login(self):
        token = self.login()
        key = self.logins.watch_pass(token)
        self.assertTrue(self.logins.may_watch(key))
        self.assertFalse(self.opens(key))
        self.assertFalse(self.logins.may_watch(token))
        self.assertFalse(self.logins.may_watch(""))
        newer = self.logins.watch_pass(token)
        self.assertEqual([self.logins.may_watch(k) for k in (key, newer)], [False, True])
        self.logins.logout(token)
        self.assertFalse(self.logins.may_watch(newer))

    def test_a_new_password_ends_the_watch_of_the_others(self):
        mine, other = self.login(), self.login()
        keys = [self.logins.watch_pass(t) for t in (mine, other)]
        self.logins.change(mine, FIRST, SECOND, "home")
        self.assertEqual([self.logins.may_watch(k) for k in keys], [True, False])

    def test_broken_files_open_nothing(self):
        token = self.login()
        with open(self.path, "w") as f:
            f.write("{")
        self.assertFalse(self.opens(token))
        self.assertEqual(self.logins.login(FIRST, "home")[0], 503)
        with open(self.logins.list, "w") as f:
            f.write('{"x": 5}')
        self.assertEqual(self.fresh().sessions, {})

    def test_half_a_login_opens_nothing(self):
        mine, other = self.login(), self.login()
        self.assertTrue(self.logins.has(mine), "the files of the page")
        for key in ("", None, mine, self.keys[other], password.terminal_pass(self.keys[mine])):
            self.assertFalse(self.logins.knows(mine, key))
        opener = password.terminal_pass(self.keys[mine])
        self.assertTrue(self.logins.knows(mine, opener, "terminal"))
        self.assertFalse(self.logins.knows(mine, self.keys[mine], "terminal"))
        self.assertFalse(self.logins.knows(other, opener, "terminal"))

    def test_the_old_password_ends_also_for_who_is_just_coming_in(self):
        check = password.scramble

        def slow(word, salt):
            found = check(word, salt)
            if word == FIRST:
                password.scramble = check
                password.save(self.path, SECOND)  # somebody sets a new one right now
            return found

        password.scramble = slow
        self.addCleanup(setattr, password, "scramble", check)
        self.assertFalse(self.opens(self.login()))

    def test_a_full_disk_is_told_when_signing_out(self):
        token = self.login()
        keep = password.write_json
        self.addCleanup(setattr, password, "write_json", keep)

        def full(*_):
            raise OSError("no space")

        password.write_json = full
        self.assertFalse(self.logins.logout(token, everywhere=True))
