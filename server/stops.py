"""Notices when something stops by itself and when it is back, for the history. It looks also while no page is open."""

import time

EVERY = 60  # seconds between two looks


def lasted(seconds):
    n, unit = (
        (seconds / 86400, "day")
        if seconds >= 2 * 86400
        else (seconds / 3600, "hour")
        if seconds >= 2 * 3600
        else (seconds / 60, "minute")
    )
    n = max(1, round(n))
    return f"{n} {unit}{'' if n == 1 else 's'}"


class Stops:
    def __init__(self, clock=time.time):
        self.clock = clock
        self.ran = set()  # what ran the last time
        self.off = {}  # source: [since when, is it written down]

    def look(self, states, busy=()):
        """The new lines of the history. `states` is {source: True, False or None}, `busy` what a button works on right now.
        One look off is nothing yet, so a restart leaves no line."""
        lines, now = [], self.clock()
        self.off = {source: off for source, off in self.off.items() if source in states}
        for source, on in states.items():
            off = self.off.get(source)
            if source in busy:
                self.off.pop(source, None)
            elif on and off:
                if off[1]:
                    lines.append(self.line(source, now, True, f"Back after {lasted(now - off[0])}"))
                del self.off[source]
            elif on is False and off and not off[1]:
                off[1] = True
                lines.append(self.line(source, off[0], False, "Stopped"))
            elif on is False and not off and source in self.ran:
                self.off[source] = [now, False]
        self.ran = {source for source, on in states.items() if on}
        return lines

    @staticmethod
    def line(source, at, ok, text):
        return {"at": int(at), "app": source, "what": "stop", "ok": ok, "text": text}
