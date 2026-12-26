"""Alerts on the phone: when something is really wrong, and once more when it is good again.

It looks at what the page shows anyway. One problem is told once, and several at once come as one message. Not told: what
is over within three minutes, and an app that somebody restarted or updated from the hub.

Kept in the hub's own folder: push-key.pem, phones.json (who wants alerts) and told.json (what was told).
"""

import hashlib
import json
import os
import threading
import time

import web_push
from files import read_json, write_json
from stops import lasted

EVERY = 20  # seconds between two looks
WAIT, TOGETHER = 180, 60  # how long it has to last, and how long for something that joins the message of another
FIXED, SHAKY = 180, 1800  # how long it has to be good again, and for one that broke twice in six hours
START = 300  # after its own start the hub waits, as the whole server may be starting
AGAIN = 6 * 3600
KEEP_TRYING = 3600
MOST = 10


def load(path, empty):
    try:
        found = read_json(path, empty)
        return found if type(found) is type(empty) else empty
    except (OSError, ValueError):
        return empty


def listed(names):
    names = list(names)
    if len(names) > 4:
        names = [*names[:3], f"{len(names) - 3} more"]
    return names[0] if len(names) == 1 else f"{', '.join(names[:-1])} and {names[-1]}"


def words(items, now, fixed=False):
    """One message for all of them: {"title", "body", "app", "tag"}. A tap opens the card of `app`, or the list of everyone."""
    names = [i["name"] for i in items if i["key"].startswith("down/")]
    others = [i["name"] for i in items if not i["key"].startswith("down/")]
    one, first = len(items) == 1, items[0]
    down = (
        ""
        if not names
        else f"{listed(names)} {'works' if len(names) == 1 else 'work'} again"
        if fixed
        else f"{listed(names)} {'does' if len(names) == 1 else 'do'}n't answer"
    )
    if one and names:
        title, body = (
            down,
            f"It was down for {lasted(first['gone'] - first['since'])}."
            if fixed
            else f"For {lasted(now - first['since'])} now. Tap to look at it.",
        )
    elif one:
        title, body = ("Good again", f"This is over: {others[0]}.") if fixed else (others[0], "Tap to open the hub.")
    elif not others:
        title, body = f"{len(names)} apps work again" if fixed else f"{len(names)} apps don't answer", f"{listed(names)}."
    else:
        lines = [*filter(None, [down]), *others]
        more = [f"And {len(lines) - 3} more"] if len(lines) > 3 else []
        title, body = (
            f"{len(items)} problems are over" if fixed else f"{len(items)} problems on your server",
            ". ".join([*lines[:3], *more]) + ".",
        )
    tag = hashlib.sha256("|".join(sorted(i["key"] for i in items)).encode()).hexdigest()[:20]
    return {"title": title, "body": body, "app": first["app"] if one else None, "tag": tag}


class Watch:
    """What to tell, and when. It does not ask the server or the phones for anything itself."""

    def __init__(self, path, clock=time.time):
        self.path, self.clock, self.started = path, clock, clock()
        kept = load(path, {})
        self.open = {
            k: v for k, v in kept.get("open", {}).items() if isinstance(v, dict) and {"name", "since", "told"} <= v.keys()
        }
        self.day = kept.get("day")  # of the last message about new errors
        self.before = kept.get("before", {})  # when a problem was told the last time

    def look(self, seen, blind=(), own=(), errors=None):
        """The messages that are due now.

        seen   {key: {"name", "app"}}: everything that is wrong at this moment. An app that is down has the key down/<app>
        blind  keys that nobody can judge right now: they stay as they were
        own    apps that a button works on, or just did
        errors the daily look for new errors, see sweep.py"""
        now = self.clock()
        was = json.dumps([self.open, self.before, self.day], sort_keys=True)
        for key, what in seen.items():
            item = self.open.setdefault(key, {"since": now, "told": None})
            item.update(key=key, name=what["name"], app=what["app"], gone=None)
            if item["told"] is None and (what["app"] in own or now - self.started < START):
                item["since"] = now  # it only starts to count after that
        for key, item in list(self.open.items()):
            if key in seen or key in blind:
                continue
            if item["told"] is None:
                del self.open[key]  # a short one: nobody hears of it
            else:
                item["gone"] = item.get("gone") or now
        age = lambda i: now - i["since"]
        fresh = [i for i in self.open.values() if i["told"] is None and i["key"] in seen]
        due = [i for i in fresh if age(i) >= WAIT]
        if due:
            due += [i for i in fresh if i not in due and age(i) >= TOGETHER]
        over = [i for i in self.open.values() if i["told"] and i.get("gone") and now - i["gone"] >= self.patience(i)]
        out = [words(due, now)] if due else []
        for item in due:
            item["told"] = now
            item["shaky"] = now - self.before.get(item["key"], 0) < AGAIN
            self.before[item["key"]] = now
        if over:
            out.append(words(over, now, fixed=True))
            for item in over:
                del self.open[item["key"]]
        if errors and errors["at"] != self.day:
            self.day = errors["at"]
            names = [a["name"] for a in errors["apps"]]
            body = f"{listed(names)}. Tap to read them, under Updates." if names else ""
            out.append({"title": "New errors in the logs", "body": body, "app": None, "tag": "errors"})
        self.before = {k: at for k, at in self.before.items() if now - at < AGAIN or k in self.open}
        if json.dumps([self.open, self.before, self.day], sort_keys=True) != was:
            write_json(
                self.path, {"open": self.open, "before": self.before, "day": self.day}
            )  # before anything is sent: a restart must not tell it twice
        return out

    @staticmethod
    def patience(item):
        return SHAKY if item.get("shaky") else FIXED


class Phones:
    """The phones and computers that want alerts."""

    def __init__(self, folder):
        self.sender = web_push.Sender(os.path.join(folder, "push-key.pem"))
        self.path = os.path.join(folder, "phones.json")
        self.lock = threading.Lock()
        self.phones = [
            p for p in load(self.path, []) if isinstance(p, dict) and {"endpoint", "p256dh", "auth", "pass"} <= p.keys()
        ]
        self.waiting = []  # (until, endpoint, message): what a push service could not take yet

    def keep(self, wanted):
        """Only the phones that `wanted` says yes to stay on the list."""
        with self.lock:
            left = [p for p in self.phones if wanted(p)]
            if left != self.phones:
                self.phones = left
                write_json(self.path, left)

    def add(self, subscription, key):
        """`key` is the watch pass of the login it came with: when that ends, so do its alerts."""
        phone = web_push.checked(subscription)
        if not phone:
            return False
        with self.lock:
            others = [p for p in self.phones if p["endpoint"] != phone["endpoint"]][-(MOST - 1) :]
            new = [*others, {**phone, "pass": key}]
            if new != self.phones:
                self.phones = new
                write_json(self.path, new)
        return True

    def has(self, endpoint):
        return any(p["endpoint"] == endpoint for p in self.phones)

    def send(self, message, endpoint=None):
        """{endpoint: how it went}. To one phone, or to all of them."""
        how = {}
        for phone in [p for p in self.phones if endpoint in (None, p["endpoint"])]:
            try:
                result = self.sender.send(phone, message, message["tag"])
            except Exception as e:  # one odd phone must not keep the others from hearing it
                result = type(e).__name__
            how[phone["endpoint"]] = result
            if result != "sent":
                print(f"phone alert: {result}", flush=True)
            if result == "gone":
                self.keep(lambda p, gone=phone["endpoint"]: p["endpoint"] != gone)
        return how

    def tell(self, message):
        for endpoint, result in self.send(message).items():
            if result == "later":
                self.waiting.append((time.time() + KEEP_TRYING, endpoint, message))

    def try_again(self):
        waiting, self.waiting = self.waiting, []
        for until, endpoint, message in waiting:
            newer = any(m["tag"] == message["tag"] for u, e, m in waiting if e == endpoint and u > until)
            if time.time() < until and not newer and self.send(message, endpoint).get(endpoint) == "later":
                self.waiting.append((until, endpoint, message))


def run(phones, watch, look):
    """For ever: look, tell. `look(passes)` asks the server and gives (the passes that still count, what Watch.look() wants)."""
    while True:
        time.sleep(EVERY)
        try:
            phones.try_again()
            if not phones.phones:
                continue
            good, seen = look([p["pass"] for p in phones.phones])
            phones.keep(lambda p: p["pass"] in good)
            if good:
                for message in watch.look(**seen):
                    phones.tell(message)
        except Exception as e:  # no data: what was open stays open, and nothing is called fixed
            print(f"phone alerts: {type(e).__name__}", flush=True)


def start(folder, look):
    """The phones, or None while alerts are switched off or the package for them is missing."""
    if os.environ.get("MEADOW_ALERTS") != "on":
        return None
    if not web_push.READY:
        print("no phone alerts: the Python package cryptography is missing", flush=True)
        return None
    os.makedirs(folder, mode=0o700, exist_ok=True)
    phones = Phones(folder)
    threading.Thread(target=run, args=(phones, Watch(os.path.join(folder, "told.json")), look), daemon=True).start()
    return phones
