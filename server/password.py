"""The one password, and who is signed in. Only the helper uses this. The file holds a scrypt hash, never the password."""

import hashlib
import hmac
import os
import secrets
import threading
import time

from files import read_json, write_json

SHORTEST, LONGEST = 10, 200
UNUSED = 180 * 86400  # a login lasts until somebody signs out, or this long without a visit
DAY = 86400
LOCK, EACH, ALL = 900, 5, 60  # seconds a lock lasts, wrong tries of one address, and of everyone together
MOST_SESSIONS = 50


def scramble(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=1 << 15, r=8, p=1, maxmem=1 << 26).hex()


def save(path, password):
    """Keeps it, and gives back its hash."""
    if len(password) < SHORTEST:
        raise ValueError(f"The password needs at least {SHORTEST} characters.")
    if len(password) > LONGEST:
        raise ValueError("The password is too long.")
    salt = secrets.token_bytes(16)
    found = scramble(password, salt)
    write_json(path, {"salt": salt.hex(), "hash": found})
    return found


def make_up():
    """Four groups of five letters and digits, without the ones that look alike. About 98 bits."""
    letters = "abcdefghjkmnpqrstuvwxyz23456789"
    return "-".join("".join(secrets.choice(letters) for _ in range(5)) for _ in range(4))


def ensure(path):
    """At the first start without a password: make one up and give it back, to be said once."""
    if os.path.exists(path):
        return None
    password = make_up()
    save(path, password)
    return password


def digest(token):
    return hashlib.sha256(str(token).encode()).hexdigest()


def terminal_pass(key):
    """What opens the terminal page, made from the key of a login. It stands in an address, where the key itself must not be."""
    return hashlib.sha256(f"terminal {key}".encode()).hexdigest()


class Logins:
    """A login has two halves. The token is in a cookie, and a browser sends that to every program on the same server,
    whatever its port. The key is kept by the page itself, which other ports can't read. Only both together count."""

    def __init__(self, path, clock=time.time):
        self.path, self.clock, self.list = path, clock, f"{os.path.dirname(path)}/logins.json"
        self.lock, self.checking = threading.Lock(), threading.Lock()
        self.wrong = []  # (time, address)
        # Digest of a token: {"at": last visit, "of": hash of its password, and digests of its "key", "terminal" and "watch" pass}
        self.sessions = self.load()

    def load(self):
        """The logins from before a restart. The file has no token and no key in it, only their digests."""
        try:
            return {
                str(k): {"at": float(v["at"]), **{part: str(v[part]) for part in ("of", "key", "terminal", "watch")}}
                for k, v in read_json(self.list, {}).items()
            }
        except (OSError, ValueError, TypeError, AttributeError, KeyError):
            return {}

    def keep(self):
        """Whether the list could be saved."""
        try:
            write_json(self.list, self.sessions)
            return True
        except OSError as e:
            print(f"the logins could not be saved: {e}", flush=True)
            return False

    def stored(self):
        try:
            found = read_json(self.path, {})
            return found if {"salt", "hash"} <= found.keys() else None
        except (OSError, ValueError, AttributeError):
            return None

    # ── The password ─────────────────────────────────────────────────────────
    def locked(self, address):
        """Seconds until this address may try again, 0 when it may now."""
        now = self.clock()
        self.wrong = [(at, who) for at, who in self.wrong if now - at < LOCK]
        own = [at for at, who in self.wrong if who == address]
        if len(own) >= EACH:
            return int(LOCK - (now - own[-EACH])) + 1
        if len(self.wrong) >= ALL:
            return int(LOCK - (now - self.wrong[-ALL][0])) + 1
        return 0

    def compare(self, password, address):
        """(what to answer when this is not the password, or None; the hash it was held against).
        The try counts before the slow check, so many at once don't get more tries."""
        with self.lock:
            wait = self.locked(address)
            if wait:
                return (429, {"error": f"Too many wrong passwords. Try again in {max(1, round(wait / 60))} minutes."}), None
            entry = (self.clock(), address)
            self.wrong.append(entry)
        with self.checking:  # one at a time: each check takes memory and time on purpose
            stored = self.stored()
            if not stored:
                return (503, {"error": "No password is set yet. Run: meadow password"}), None
            right = len(password) <= LONGEST and hmac.compare_digest(
                scramble(password, bytes.fromhex(stored["salt"])), stored["hash"]
            )
        if not right:
            return (401, {"error": "Wrong password"}), None
        with self.lock:
            self.wrong = [w for w in self.wrong if w is not entry and w[1] != address]
        return None, stored["hash"]

    def login(self, password, address):
        """(status, answer). The answer has the token and the key, which are not kept here."""
        no, of = self.compare(password, address)
        if no:
            return no
        token, key, now = secrets.token_urlsafe(32), secrets.token_urlsafe(32), self.clock()
        with self.lock:
            self.sessions = {k: v for k, v in self.sessions.items() if now - v["at"] < UNUSED and v["of"] == of}
            while len(self.sessions) >= MOST_SESSIONS:
                del self.sessions[min(self.sessions, key=lambda k: self.sessions[k]["at"])]
            self.sessions[digest(token)] = {
                "at": now,
                "of": of,
                "key": digest(key),
                "terminal": digest(terminal_pass(key)),
                "watch": "",
            }
            self.keep()
        return 200, {"token": token, "key": key}

    def change(self, token, now, new, address):
        """(status, answer). A new password ends every other login."""
        no, _ = self.compare(now, address)
        if no:
            return (403, no[1]) if no[0] == 401 else no  # 401 would say that the login has ended
        try:
            of = save(self.path, new)
        except ValueError as e:
            return 400, {"error": str(e)}
        except OSError:
            return 500, {"error": "The new password could not be saved. Is the disk full?"}
        with self.lock:
            mine = self.sessions.get(digest(token))
            self.sessions = {digest(token): {**mine, "of": of}} if mine else {}
            self.keep()
        return 200, {}

    # ── Who is signed in ─────────────────────────────────────────────────────
    def lives(self, visit):
        stored = self.stored()
        return (
            bool(visit and stored) and self.clock() - visit["at"] <= UNUSED and hmac.compare_digest(stored["hash"], visit["of"])
        )

    def knows(self, token, other, half="key"):
        """Do these two halves belong to one login? The other half is its key, or its pass for the "terminal"."""
        with self.lock:
            visit = self.sessions.get(digest(token)) if token else None
            if not self.lives(visit) or not hmac.compare_digest(visit[half], digest(other)):
                return False
            if self.clock() - visit["at"] > DAY:
                visit["at"] = self.clock()
                self.keep()
            return True

    def has(self, token):
        """Is there such a login? With only the cookie, that is good for the files of the page and nothing else."""
        with self.lock:
            return bool(token) and self.lives(self.sessions.get(digest(token)))

    def logout(self, token, everywhere=False):
        """Whether it will still count after a restart."""
        with self.lock:
            if everywhere:
                self.sessions = {}
            else:
                self.sessions.pop(digest(token), None)
            return self.keep()

    def watch_pass(self, token):
        """A second key of this login, that can only look. The web part keeps it to look by itself, for the alerts on that phone."""
        key = secrets.token_urlsafe(32)
        with self.lock:
            self.sessions[digest(token)]["watch"] = digest(key)
            self.keep()
        return key

    def may_watch(self, key):
        """It ends with its login. Looking is not a visit, so it does not make that login last longer."""
        with self.lock:
            return bool(key) and any(self.lives(v) for v in self.sessions.values() if v["watch"] == digest(key))
