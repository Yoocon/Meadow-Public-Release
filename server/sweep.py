"""Once a day: which errors are new in the logs. Off until "meadow allow errors".

The first look only learns what is usual here and tells nothing. After that a line counts as new when nothing like it was there in the
last month. "Like it" leaves out numbers and times. What is kept of old lines is only a checksum, and what is shown went through
the same filter as the log lines on a card (log_lines.py)."""

import hashlib
import re
import time

from files import read_json, write_json
from log_lines import GONE, TOO_LONG, TROUBLE, clean

DAY, FORGET = 86400, 30 * 86400
READ = 5000  # lines of one log, the newest
LINES, APPS = 3, 8  # so much is shown
HARMLESS = re.compile(r"\b(0|no|without) (errors?|fail\w*|warnings?)\b|\b(level[=:]\W?)?(info|debug|trace|notice)\b", re.I)
CHANGES = re.compile(
    rf"{re.escape(GONE)}|\[address\]|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)[a-z]*\b"
    r"|\b(?=\w*\d)\w+\b|[\W_]+",
    re.I,
)


def mark(source, line):
    return hashlib.sha256(f"{source} {CHANGES.sub(' ', line).lower()}".encode()).hexdigest()[:16]


class Sweep:
    """The file: {"last": when it looked, "known": {mark: when it was last there}, "news": {"at", "apps": [{"name", "lines", "more"}]}}"""

    def __init__(self, path, clock=time.time):
        self.path, self.clock = path, clock

    def read(self):
        try:
            kept = read_json(self.path, {})
            if isinstance(kept["known"], dict) and isinstance(kept["last"], (int, float)) and "news" in kept:
                return kept
        except (OSError, ValueError, KeyError, TypeError):
            pass
        return {"last": None, "known": {}, "news": None}

    def due(self):
        last = self.read()["last"]
        return last is None or self.clock() - last >= DAY

    def look(self, logs):
        """`logs(since)` gives (source, name, text, sure) for each log. `sure`: every line in it is an error."""
        kept, now = self.read(), self.clock()
        known = {k: at for k, at in kept["known"].items() if now - at < FORGET}
        apps = []
        for source, name, text, sure in logs(kept["last"] or now - DAY):
            fresh = []
            for line in text.splitlines()[-READ:]:
                if not sure and (not TROUBLE.search(line[:TOO_LONG]) or HARMLESS.search(line[:TOO_LONG])):
                    continue
                line = clean(line)
                if not line:
                    continue
                one = mark(source, line)
                if one not in known:
                    fresh.append(line)
                known[one] = now
            if fresh:
                apps.append({"name": name, "lines": fresh[-LINES:], "more": max(0, len(fresh) - LINES)})
        news = {"at": int(now), "apps": apps[:APPS], "others": len(apps[APPS:])} if apps and kept["last"] else None
        write_json(self.path, {"last": now, "known": known, "news": news})

    def news(self):
        """What the page shows, for a day or two at most."""
        news = self.read()["news"]
        return news if news and self.clock() - news["at"] < 2 * DAY else None
