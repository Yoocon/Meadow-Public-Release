"""Regular jobs that ended with an error, like a backup: noticed once, and over when the next run works.

What ends with an error is for the source to say (failed() in docker_source.py and proxmox_source.py). This part remembers what was
seen, so that a restart of the hub tells nothing twice."""

import time

from files import read_json, write_json

NEWS, SHOWN = 86400, 7 * 86400  # seconds: one that ended longer ago is no news the first time, and none is shown for longer
QUIET = 6 * 3600  # one that fails all the time gets a line in the history this often


class Failures:
    """known = {key: {"name", "at", "counts", "told"}}. `counts` is false for what somebody stopped, and for old news."""

    def __init__(self, path, clock=time.time):
        self.path, self.clock = path, clock
        try:
            kept = read_json(path, {})
            self.known = {k: v for k, v in kept.items() if isinstance(v, dict) and {"name", "at", "counts", "told"} <= v.keys()}
        except (OSError, ValueError, AttributeError):
            self.known = {}

    def look(self, failed, running=(), stopped=lambda key: False):
        """The new lines of the history. `failed` is {key: {"name", "at"}}, `running` has the keys that work right now: nobody knows
        yet how that ends, so they stay as they were."""
        now, lines = self.clock(), []
        new = {k: v for k, v in self.known.items() if k in running and k not in failed}
        for key, job in failed.items():
            old = self.known.get(key)
            if old and old["at"] == job["at"]:
                new[key] = {**old, "name": job["name"]}
                continue
            told = old["told"] if old else 0
            counts = now - job["at"] < NEWS and not stopped(key)
            if counts and now - told > QUIET:
                told = now
                lines.append(
                    {
                        "at": int(job["at"]),
                        "app": key,
                        "name": job["name"],
                        "what": "job",
                        "ok": False,
                        "text": "Ended with an error",
                    }
                )
            new[key] = {**job, "counts": counts, "told": told}
        if new != self.known:
            self.known = new
            write_json(self.path, new)
        return lines

    def open(self):
        """{key: {"name", "at"}}: what the page shows."""
        return {
            k: {"name": v["name"], "at": v["at"]} for k, v in self.known.items() if v["counts"] and self.clock() - v["at"] < SHOWN
        }
