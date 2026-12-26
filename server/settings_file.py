"""The settings file: settings.example.conf says what can stand in it. "meadow apply" reads it.

  settings_file.py check   the file comes from a pipe. Prints one command of "meadow" a line, its words with tabs between them.
                           The one called "map" has all that belongs to the ranch, as JSON
  settings_file.py map     that JSON comes from a pipe, and goes into the settings of the page

All mistakes are found before anything changes, each with the number of its line and what to write instead."""

import difflib
import json
import os
import re
import socket
import sys
from pathlib import Path

from extras import PC, Extras, Mistake, a_pc
from files import read_json, write_json
from finder import Finder, by_name
from picks import FIELDS, MOST, Picks, Refused, short, web_address

ROSTER = Path(__file__).parent.parent / "page" / "ranch" / "roster.js"
PLACES = {"server ranch": "base", "rose garden": "daily", "main street": "media", "workshop hill": "workshop"}
ON = {"on": True, "yes": True, "true": True, "off": False, "no": False, "false": False}
DOCKER_ONLY = ("logs", "notes")
KNOWN = {
    "hub": ("port", "alerts", "terminal"),
    "buttons": ("restart", "update", "backups", "errors", *DOCKER_ONLY),
    "map": ("building names", "latitude", "longitude", "pictures"),
    "wake": ("name", "card", "answers", "broadcast", "creature"),
    "run again": None,  # any name
    "app": ("creature", "name", "does", "place", "link", "guide"),
}


def creatures():
    """Their names, from the list the page has."""
    text = ROSTER.read_text()
    return re.findall(r"^  (\w+): ['\"]", text[text.index("const FOR") : text.index("export const ROSTER")], re.M)


def close(word, choices):
    """ " Did you mean restart?" or nothing."""
    found = difflib.get_close_matches(word.lower(), list(choices), 1, 0.6)
    return f" Did you mean {found[0]}?" if found else ""


class Settings:
    """The file as parts with lines: [(part, number of its line, {word: (value, number of its line)})]. `wrong` = what to tell."""

    def __init__(self, text, kind, there=None, names=None):
        self.kind, self.there, self.wrong, self.parts = kind, there, [], []
        self.names = names or {}  # {source: what a machine of Proxmox is called}, since the file only has its number
        now = None
        for number, line in enumerate(text.splitlines(), 1):
            line = re.sub(r"(^|\s)#.*", "", line).strip().lstrip("\ufeff")
            if not line:
                continue
            if line.startswith("["):
                now = self.part(number, line)
            elif "=" not in line:
                self.say(number, f'"{line}" is not a setting. Write: name = value, or put # in front of a remark.')
            elif not self.parts and now is None:
                self.say(number, "This line belongs to no part. Write a part above it, like [buttons].")
            elif now is not None:
                word, _, value = (w.strip() for w in line.partition("="))
                self.word(number, now, word, value.strip("\"'") if value[:1] == value[-1:] else value)

    def say(self, number, words):
        self.wrong.append(f"Line {number}: {words}")

    def part(self, number, line):
        title = line[1:-1].strip() if line.endswith("]") else ""
        name, _, about = title.partition(" ") if title.lower().startswith("app ") else (title.lower(), "", "")
        name, about = name.lower(), about.strip().strip("\"'")
        if name not in KNOWN or (name == "app" and not about):
            known = ", ".join(f"[{k}]" for k in KNOWN if k != "app")
            self.say(number, f"{line} is no part of the settings.{close(name, KNOWN)} There are {known} and [app <its name>].")
            return ("", number, {})  # its lines are looked at no further
        for other in self.parts:
            if other[0] == (name, about):
                self.say(number, f"{line} is here twice, the first time in line {other[1]}. Put both together.")
        self.parts.append(((name, about), number, {}))
        return self.parts[-1]

    def word(self, number, part, word, value):
        if not part[0]:
            return
        name, about = part[0]
        known = KNOWN[name]
        if known is not None and word.lower() not in known:
            title = f"[{name} {about}]".replace(" ]", "]")
            self.say(number, f"{title} has no setting called {word}.{close(word, known)} It can have: {', '.join(known)}.")
            return
        word = word if known is None else word.lower()
        if word in part[2]:
            self.say(number, f"{word} is here twice, the first time in line {part[2][word][1]}. Keep one of them.")
        part[2][word] = (value, number)

    def switch(self, word, value, number):
        if value.lower() not in ON:
            self.say(number, f'"{word} = {value}" does not work. Write {word} = on or {word} = off.')
        return ON.get(value.lower(), False)

    # ── The commands ─────────────────────────────────────────────────────────
    def commands(self):
        out = []
        for (name, _), number, words in self.parts:
            if name == "hub":
                out += self.hub(words)
            elif name == "buttons":
                store, at = words.get("backups", ("", number))
                if store and not re.fullmatch(r"[\w.-]{1,60}", store):
                    self.say(at, "Write the name that this storage has in Proxmox, like backups = local.")
                for word, (value, line) in words.items():
                    if word == "backups":
                        continue
                    on = self.switch(word, value, line)
                    if word in DOCKER_ONLY and self.kind != "docker":
                        if on:
                            self.say(line, f"{word} works only on Docker. Write {word} = off.")
                        continue
                    out.append(
                        ("allow", word, store)
                        if on and store and word == "update" and self.kind == "proxmox"
                        else ("allow" if on else "deny", word)
                    )
            elif name == "wake":
                out += self.wake(number, words)
            elif name == "run again":
                for job, (value, line) in words.items():
                    if not Extras.is_name(job):
                        self.say(
                            line, f'"{job}" is not the name of a container or service. Write: its-name = What the page calls it.'
                        )
                    elif len(value) > 40:
                        self.say(line, "This name is too long for the page. 40 letters are the most.")
                    elif (
                        self.kind == "docker"
                        and value.lower() != "off"
                        and self.there is not None
                        and f"docker/{job}" not in self.there
                    ):
                        names = [s.partition("/")[2] for s in self.there]
                        self.say(line, f"This server has no container called {job}.{close(job, names)}")
                    out.append(("again", "remove", job) if value.lower() == "off" else ("again", "add", job, value or job))
        ranch = {"picks": self.picks(), "look": self.look()}
        return [("map", json.dumps(ranch)), *out] if any(ranch.values()) else out

    def hub(self, words):
        out = []
        if "port" in words:
            value, line = words["port"]
            if not value.isdecimal() or not 10 <= int(value) <= 65535:
                self.say(line, f'"{value}" is not a port. Write a number like port = 8090.')
            out.append(("port", value))
        if "terminal" in words:
            value, line = words["terminal"]
            if value.lower() in ("on", "yes", "true"):
                self.say(line, "Write which login of this server it is for, like terminal = anna, or terminal = off.")
            elif value == "root":
                self.say(line, "The terminal is never for root. Write a login of your own. It can use sudo where it has to.")
            elif not re.fullmatch(r"[a-z_][a-z0-9_-]{0,31}", value):
                self.say(line, f'"{value}" is not a login. Write one like terminal = anna, or terminal = off.')
            out.append(("terminal", "off") if ON.get(value.lower()) is False else ("terminal", "on", "--user", value))
        if "alerts" in words:
            out.append(("alerts", "on" if self.switch("alerts", *words["alerts"]) else "off"))
        return out

    def wake(self, number, words):
        value = lambda word: words.get(word, ("", number))[0]
        if value("name").lower() == "off":
            return [("wake", "off")]
        for word, example in (("card", "aa:bb:cc:dd:ee:ff"), ("answers", "192.168.1.50:445")):
            if not value(word):
                self.say(number, f"[wake] needs a line with {word}, like: {word} = {example}")
                return []
        more = [value("broadcast")] if value("broadcast") else []
        for word in ("card", "answers", "broadcast"):
            right = {"card": "aa:bb:cc:dd:ee:ff", "answers": "192.168.1.50:445", "broadcast": "192.168.1.255", word: value(word)}
            if not right[word]:
                continue
            try:
                a_pc("", right["card"], right["answers"], right["broadcast"])
            except Mistake as e:
                self.say(words[word][1], str(e))
        if len(value("name")) > 40:
            self.say(words["name"][1], "This name is too long for the page. 40 letters are the most.")
        return [("wake", "on", value("name") or "Computer", value("card"), value("answers"), *more)]

    # ── The map ──────────────────────────────────────────────────────────────
    def picks(self):
        """What stands in the [app ...] parts, as the page keeps it (picks.py). Only the fields that are in the file."""
        out, taken, everybody = [], {}, creatures()
        for (name, about), number, words in self.parts:
            if name == "wake" and "creature" in words:
                about = words.get("name", ("Computer", 0))[0]
                words = {"creature": words["creature"], "name": (about, number)}
            elif name != "app":
                continue
            source = PC if name == "wake" else self.source(number, about)
            pick = {
                "source": source,
                "app": self.names.get(source) or about,
                "sleeps": source == PC or bool(self.there) and not self.there.get(source.partition(":")[0], True),
            }
            for field, most in FIELDS.items():
                word = "link" if field == "open" else field
                if word not in words:
                    continue
                value, line = words[word]
                if len(value) > most:
                    self.say(line, f"This is too long for the page. {most} letters are the most.")
                elif field in ("open", "guide") and value and not web_address(value):
                    self.say(
                        line, f'"{value}" is not a link. It starts with http:// or https://, like https://films.example.com/'
                    )
                pick[field] = value
            if "place" in words:
                value, line = words["place"]
                if value.lower() not in PLACES:
                    self.say(line, f'There is no place called "{value}".{close(value, PLACES)} It can be: {", ".join(PLACES)}.')
                pick["habitat"] = PLACES.get(value.lower())
            if "creature" not in words:
                self.say(number, f"[app {about}] needs a line with its creature, like: creature = {everybody[0].capitalize()}")
            else:
                value, line = words["creature"]
                who = re.sub(r"[^a-z]", "", value.lower())
                if who not in everybody:
                    hint = close(who, everybody) or " The page shows all of them under Add a creature."
                    self.say(line, f'There is no creature called "{value}".{hint}')
                elif who in taken:
                    self.say(line, f"{value} looks after another app already, in line {taken[who]}. Choose somebody else.")
                taken.setdefault(who, line)
                pick["creature"] = who
            out.append(pick)
        return out

    def source(self, number, about):
        """The key of an app: a container by its name, one of Proxmox by its number, or a web address."""
        if "://" in about:
            if not web_address(about):
                self.say(number, f'"{about}" is not a web address. It looks like https://nas.example.com/')
            return f"web/{about}"
        if about.lower() == "this server":
            return "node/this" if self.kind == "docker" else f"node/{socket.gethostname()}"
        if about.lower() == "temperature" and f"{self.kind}/{about}" not in (self.there or ()):
            return "heat"
        if self.kind == "docker":
            source = f"docker/{about.removeprefix('docker/')}"
        else:
            base, colon, inside = about.partition(":")
            if not base.isdecimal():
                self.say(
                    number, f'"{about}" is not a number of Proxmox. Write [app 101], or [app 101:sonarr] for one that runs in it.'
                )
                return about
            source = next((f"{kind}/{base}" for kind in ("lxc", "qemu") if f"{kind}/{base}" in (self.there or ())), f"lxc/{base}")
            source += colon + inside
        if self.there is not None and source.partition(":")[0] not in self.there:
            names = [s.partition("/")[2] for s in self.there]
            what = "container" if self.kind == "docker" else "container or VM"
            self.say(number, f"This server has no {what} called {about}.{close(about, names)}")
        return source

    def look(self):
        """What stands in [map], as the page keeps it (look() in picks.py)."""
        words = next((words for (name, _), _, words in self.parts if name == "map"), {})
        out, here = {}, {}
        if "building names" in words:
            out["building_labels"] = self.switch("building names", *words["building names"])
        for word, most in (("latitude", 90), ("longitude", 180)):
            if word in words:
                value, line = words[word]
                if not re.fullmatch(r"-?\d{1,3}(\.\d+)?", value) or abs(float(value)) > most:
                    self.say(
                        line, f'"{value}" is not a {word}. Write a number from -{most} to {most}, like {word} = {most * 0.6:.1f}.'
                    )
                else:
                    here[word] = float(value)
        if len(here) == 2:
            out["location"] = here
        elif len([w for w in ("latitude", "longitude") if w in words]) == 1:
            self.say(
                next(words[w][1] for w in ("latitude", "longitude") if w in words), "latitude and longitude only work together."
            )
        if "pictures" in words:
            value, line = words["pictures"]
            if value.lower() not in ("auto", "60", "30"):
                self.say(line, f'"pictures = {value}" does not work. Write auto, 60 or 30.')
            out["frame_rate"] = value.lower()
        return out


def merged(now, ranch):
    """The settings of the page with what the file says on top. What only the page knows stays."""
    picks = [dict(p) for p in now.get("picks", [])]
    for wish in ranch["picks"]:
        about, sleeps = wish.pop("app"), wish.pop("sleeps")
        key = by_name(about.partition(":")[2] or about.rpartition("/")[2])
        kind = wish["source"].partition("/")[0]
        known = Finder.words(key, about.rstrip("/").rpartition("/")[2][:40].capitalize(), kind)
        pick = next((p for p in picks if p["source"] == wish["source"]), None)
        other = next((p for p in picks if p is not pick and p["creature"] == wish["creature"]), None)
        if other:
            who = wish["creature"].capitalize()
            raise Refused(f"{who} looks after {other['name']} on the map already. Choose somebody else for {about}.")
        if not pick:
            pick = {"name": known["title"], "does": known["does"], "habitat": known["habitat"], "sleeps": sleeps}
            first, taken = short(key or known["title"]), {p["id"] for p in picks}
            pick["id"] = next(k for k in (first, *(f"{first}-{n}" for n in range(2, MOST + 2))) if k not in taken)
            picks.append(pick)
        pick |= wish
    return Picks.check({**now, **ranch["look"], "picks": picks})


def to_map(ranch):
    path = Path(os.environ.get("MEADOW_DATA", "/var/lib/meadow")) / "settings.json"
    try:
        write_json(path, merged(read_json(path, {}), ranch))
    except (Refused, OSError, ValueError, KeyError) as e:
        sys.exit(f"The map stays as it is. {e}")


def check(text):
    kind = os.environ.get("MEADOW_SOURCE", "")
    settings = Settings(text, kind, *containers(kind))
    commands = settings.commands()
    if settings.wrong:
        sys.exit("\n".join(settings.wrong) + "\nNothing was changed.")
    print("\n".join("\t".join(words) for words in commands))


def containers(kind):
    """What there is, or None when nobody can say right now, and the names on Proxmox."""
    from docker_source import Docker, DockerError
    from proxmox_source import Proxmox, ProxmoxError

    try:
        if kind == "docker":
            return Docker().states(), {}
        data = os.environ.get("MEADOW_DATA", "/var/lib/meadow-helper")
        proxmox = Proxmox(os.environ.get("MEADOW_PROXMOX", "https://127.0.0.1:8006"), f"{data}/proxmox-key")
        return proxmox.states(), {r["id"]: r.get("name") for r in proxmox.rows()}
    except (DockerError, ProxmoxError, OSError):
        return None, {}


if __name__ == "__main__":
    if sys.argv[1:] == ["check"]:
        check(sys.stdin.read())
    elif sys.argv[1:] == ["map"]:
        to_map(json.load(sys.stdin))
    else:
        sys.exit(__doc__)
