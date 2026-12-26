"""The choices: which creatures are on the map and what each stands for. One settings file, written only after signing in.

It can also be edited by hand. A mistake in it never breaks the page: the last good version stays, and the page says so.
"""

import os
import re
import threading
from urllib.parse import urlsplit

from files import read_json, write_json

HABITATS = [
    {"id": "base", "name": "Server ranch", "scenery": "winter", "ground": "land"},
    {"id": "daily", "name": "Rose garden", "scenery": "summer", "ground": "land"},
    {"id": "media", "name": "Main street", "scenery": "autumn", "ground": "shore"},
    {"id": "workshop", "name": "Workshop hill", "scenery": "spring", "ground": "land"},
]
RATES = {"auto": "auto", "60": 60, "30": 30}  # pictures a second of the map
MOST = 100
FIELDS = {"name": 40, "does": 80, "open": 300, "guide": 300}


class Refused(Exception):
    """A sentence for the person who asked."""


def web_address(text):
    try:
        at = urlsplit(text)
        return (
            at.scheme in ("http", "https")
            and bool(at.hostname)
            and at.username is None
            and (at.port or 1) > 0
            and not re.search(r"[\s\"'<>\\]", text)
        )
    except ValueError:
        return False


def short(text):
    return re.sub(r"[^a-z0-9]+", "-", str(text).lower()).strip("-")[:30] or "app"


def tidy(pick, known):
    """A pick with every field checked. Raises Refused with what is wrong."""
    if not isinstance(pick, dict):
        raise Refused("That is not a choice.")
    out = {"source": pick.get("source"), "creature": pick.get("creature")}
    if not isinstance(out["source"], str) or not re.fullmatch(r"[\w./:@~%?=&+,\-\[\]]{1,300}", out["source"]):
        raise Refused("Choose what the creature stands for.")
    if out["source"].startswith("web/") and not web_address(out["source"][4:]):
        raise Refused("The address has to start with http:// or https://.")
    if not isinstance(out["creature"], str) or not re.fullmatch(r"[a-z]{2,30}", out["creature"]):
        raise Refused("Choose a creature.")
    for field, most in FIELDS.items():
        value = pick.get(field) or ""
        if not isinstance(value, str) or len(value) > most or re.search(r"[\x00-\x1f\x7f]", value):
            raise Refused(f"The {field} is too long or has odd characters.")
        out[field] = value.strip()
    for field in ("open", "guide"):
        if out[field] and not web_address(out[field]):
            raise Refused("A link has to start with http:// or https://.")
    out["habitat"] = pick.get("habitat") if pick.get("habitat") in known else known[0]
    out["sleeps"] = pick.get("sleeps") is True  # it was off when it was picked, so off is no alarm
    out["seen"] = (
        pick.get("seen") if isinstance(pick.get("seen"), str) and web_address(pick["seen"]) else ""
    )  # where it answered then, to notice when it stops
    needs = pick.get("needs") or []
    out["needs"] = (
        [n for n in needs if isinstance(n, str) and re.fullmatch(r"[a-z0-9-]{1,34}", n)][:20] if isinstance(needs, list) else []
    )
    return out


class Picks:
    def __init__(self, path):
        self.path, self.lock = path, threading.RLock()
        self.good, self.stamp, self.problem = {"picks": []}, None, ""

    def read(self):
        """The settings as they are now. Looks at the file only when it changed."""
        with self.lock:
            try:
                about = os.stat(self.path)
                stamp = (about.st_mtime_ns, about.st_size)
            except FileNotFoundError:
                stamp = "none"
            if stamp != self.stamp:
                self.stamp = stamp
                try:
                    self.good, self.problem = self.check(read_json(self.path, {})), ""
                except Refused as e:
                    self.problem = f"The settings file has a mistake, so an older version is in use. {e}"
                except (OSError, ValueError, TypeError, AttributeError):
                    self.problem = "The settings file can't be read, so an older version is in use."
            return self.good

    @staticmethod
    def check(found):
        if not isinstance(found, dict) or not isinstance(found.get("picks", []), list):
            raise Refused("It has to be a list of picks.")
        known = [h["id"] for h in HABITATS]
        picks, seen = [], set()
        for pick in found.get("picks", [])[:MOST]:
            row = tidy(pick, known)
            key = (
                pick.get("id")
                if isinstance(pick.get("id"), str) and re.fullmatch(r"[a-z0-9-]{1,34}", pick["id"])
                else short(row["name"])
            )
            for field, value in (("id", key), ("source", row["source"]), ("creature", row["creature"])):
                if (field, value) in seen:
                    raise Refused(f"The {field} {value} is in there twice.")
                seen.add((field, value))
            picks.append({"id": key, **row})
        return {**found, "picks": picks}

    def pick(self, wish, found):
        """Add one or change one. `found` is the list of what there is."""
        with self.lock:
            now = self.read()
            if self.problem:
                raise Refused(f"{self.problem} Mend it first.")
            picks = now["picks"]
            source = wish.get("source") if isinstance(wish, dict) else None
            before = next((p for p in picks if p["source"] == source), None)
            there = next((f for f in found if f["source"] == source), None)
            if not before and not there and not str(source).startswith("web/"):
                raise Refused("That is not there any more. Look again.")
            wish = {k: v for k, v in wish.items() if k not in ("id", "sleeps", "seen")} if isinstance(wish, dict) else {}
            base = before or (
                {
                    "name": there["title"],
                    "does": there["does"],
                    "habitat": there["habitat"],
                    "sleeps": there["state"] == "off" or there["kind"] == "pc",
                    "seen": there["web"],
                }
                if there
                else {"name": urlsplit(str(source)[4:]).hostname or "", "habitat": "daily"}
            )
            row = tidy({**base, **wish}, [h["id"] for h in HABITATS])
            row["name"] = row["name"] or base["name"][:40]
            if any(p["creature"] == row["creature"] and p is not before for p in picks):
                raise Refused("This creature stands for something else already. Choose another one.")
            if before:
                row = {"id": before["id"], **row}
                picks = [row if p is before else p for p in picks]
            else:
                if len(picks) >= MOST:
                    raise Refused(f"{MOST} is the most the map can hold.")
                taken, first = {p["id"] for p in picks}, short((there or {}).get("app") or row["name"])
                key = next(k for k in (first, *(f"{first}-{n}" for n in range(2, MOST + 2))) if k not in taken)
                picks = [*picks, {"id": key, **row}]
            self.write({**now, "picks": picks})

    def drop(self, source):
        with self.lock:
            now = self.read()
            if self.problem:
                raise Refused(f"{self.problem} Mend it first.")
            gone = next((p for p in now["picks"] if p["source"] == source), None)
            if not gone:
                raise Refused("That is not on the map.")
            picks = [{**p, "needs": [n for n in p["needs"] if n != gone["id"]]} for p in now["picks"] if p is not gone]
            self.write({**now, "picks": picks})

    def write(self, value):
        try:
            write_json(self.path, value)
        except OSError as e:
            raise Refused("The choice could not be saved. Is the disk full?") from e
        self.stamp = None


def look(settings):
    """How the map looks: names at the buildings, about where the server stands, for sunset, and how often it draws. Anything odd counts as not set."""
    place = settings.get("location")
    here = [place.get(k) for k in ("latitude", "longitude")] if isinstance(place, dict) else []
    known = len(here) == 2 and all(type(v) in (int, float) for v in here) and abs(here[0]) <= 90 and abs(here[1]) <= 180
    return {
        "labels": settings.get("building_labels") is True,
        "location": {"latitude": round(here[0], 1), "longitude": round(here[1], 1)} if known else None,
        "rate": RATES.get(str(settings.get("frame_rate")), "auto"),
    }
