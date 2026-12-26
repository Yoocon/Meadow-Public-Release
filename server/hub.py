"""What everyone who is signed in sees: the picked things with their numbers, put together from the helper's answers and the web checks."""

import hashlib
import json
import math
import threading
import time
from pathlib import Path

from finder import ALIVE, Finder
from picks import HABITATS, Picks, look
from wire import ask

FRESH = 3  # seconds one status report is reused
HEAT = {"cool": 60, "hot": 85, "danger": 95}
FULL = 0.9  # from here on the page shows red, and phones hear of it
MACHINES = ("docker", "lxc", "qemu")
VERSION = (Path(__file__).parent.parent / "VERSION").read_text().strip()  # an open page notices when it changes
FOUND = ("source", "kind", "number", "name", "app", "title", "does", "state", "habitat", "helper", "within")


def base_of(source):
    """The machine that something runs in: "qemu/102:sonarr" is in "qemu/102". Docker names stay whole."""
    return source.partition(":")[0] if source.startswith(("lxc/", "qemu/")) else source


def limits(thing):
    """When it is too hot: the maker's own limit, when the sensor knows it."""
    hot = (thing or {}).get("hot")
    return {"cool": HEAT["cool"], "hot": min(HEAT["hot"], hot - 10), "danger": min(HEAT["danger"], hot)} if hot else HEAT


def machine(source):
    """Where an app lives, for the server map."""
    kind, _, number = base_of(source).partition("/")
    if kind in ("lxc", "qemu"):
        return {"kind": kind, "number": int(number)}
    return {"kind": kind} if kind in ("docker", "node", "storage") else None


def address(source, line, host):
    """Where a tap on Open goes, when nobody typed something else."""
    web = (line or {}).get("web")
    if source.startswith("web/"):
        return source[4:]
    if isinstance(web, dict):  # a port of this machine: under the name the visitor used for it
        return f"{web['scheme']}://{host}:{web['port']}/" if host else ""
    return web or ""


class View:
    """One answer of the helper: the things by their source, and the lines of the finder for them."""

    def __init__(self, answer, finder):
        for thing in answer["things"]:
            if thing["kind"] == "pc":  # the helper can't look, it has no network
                thing["up"] = finder.reachable([ALIVE + thing["answers"]])[ALIVE + thing["answers"]]
                thing["state"] = "on" if thing["up"] else "off"
        self.things = {t["source"]: t for t in answer["things"]}
        self.lines = {f["source"]: f for f in finder.found(answer["things"])}
        self.problem, self.failed = answer["problem"], answer.get("failed") or {}
        self.at = time.monotonic()

    def thing(self, source):
        return self.things.get(base_of(source))


class Hub:
    """The numbers are shared, so ten open pages ask no more than one."""

    def __init__(self, settings):
        self.picks, self.finder = Picks(settings), Finder()
        self.lock, self.seen = threading.Lock(), None

    def view(self, login):
        """`login` = both halves, for the helper. Raises PermissionError when it has ended and ConnectionError when the helper is away."""
        with self.lock:
            if self.seen is None or time.monotonic() - self.seen.at > FRESH:
                self.seen = None
                self.seen = View(self.answer("look", **login), self.finder)
            return self.seen

    @staticmethod
    def answer(verb, **words):
        status, answer = ask(verb, **words)
        if status == 401:
            raise PermissionError
        if status != 200:
            raise ConnectionError
        return answer

    def found(self, login):
        view = self.view(login)
        on_map = {p["source"]: p["id"] for p in self.picks.read()["picks"]}
        return {
            "found": [{**{k: line[k] for k in FOUND}, "id": on_map.get(source)} for source, line in view.lines.items()],
            "checked": self.finder.checked or int(time.time()),
            "looking": self.finder.looking,
            "problem": view.problem,
        }

    def settings(self, login, host, terminal):
        view, now = self.view(login), self.picks.read()
        return {
            "habitats": HABITATS,
            "apps": [self.app(pick, view, host) for pick in now["picks"]],
            "terminal": terminal,
            "look": look(now),
        }

    @staticmethod
    def app(pick, view, host):
        source = pick["source"]
        base, line = base_of(source), view.lines.get(source)
        app = {k: pick[k] for k in ("id", "source", "habitat", "name", "does", "creature", "guide", "needs")}
        app |= {"open": pick["open"] or address(source, line, host), "machine": machine(source)}
        if pick["sleeps"]:
            app["sleeps"] = True
        if base.partition("/")[0] in MACHINES:
            app |= {
                "action": base,
                "shares": sum(1 for f in view.lines.values() if f["within"] == base and f["source"] != source),
            }
        if base.startswith("pc/"):
            app |= {"action": base, "shares": 0}
        if source == "heat":
            app["heat_limits"] = limits(view.thing(source))
        return app

    def stamp(self, terminal):
        """Changes when the page should ask for the settings again."""
        self.picks.read()
        lines = self.seen.lines.values() if self.seen else ()
        text = json.dumps([self.picks.stamp, terminal, sorted((f["source"], str(f["web"])) for f in lines)])
        return hashlib.sha256(text.encode()).hexdigest()[:12]

    def report(self, view):
        """{id of a pick: how it does}. A number that nobody measured is left out."""
        picks = self.picks.read()["picks"]
        where = {}
        for pick in picks:  # what a web check asks
            web = (
                pick["source"][4:]
                if pick["source"].startswith("web/")
                else (view.lines.get(pick["source"]) or {}).get("web") or pick["seen"]
            )
            if web and isinstance(web, str):
                where[pick["id"]] = web
        answers = self.finder.reachable(where.values())
        out = {}
        for pick in picks:
            thing = view.thing(pick["source"])
            if (
                not thing and not view.problem and not pick["source"].startswith("web/")
            ):  # only when the server could look everywhere
                out[pick["id"]] = {"up": None, "gone": True}
                continue
            up = thing["up"] if thing else None
            if pick["id"] in where and up is not False:
                up = answers[where[pick["id"]]]
            numbers = {
                k: v
                for k in ("cpu", "mem", "disk", "uptime", "heat")
                if isinstance(v := (thing or {}).get(k), (int, float)) and math.isfinite(v)
            }
            place = {"place": thing["name"]} if thing and thing["kind"] in MACHINES else {}
            failed = {"failed": True} if up is False and pick["source"] in view.failed else {}
            out[pick["id"]] = {"up": up, **numbers, **place, **failed}
        return out

    def status(self, login, terminal):
        view = self.view(login)
        used = {base_of(p["source"]) for p in self.picks.read()["picks"]}
        others = [
            {"kind": t["kind"], "number": t.get("number"), "name": t["name"], "up": t["up"], "source": source}
            for source, t in view.things.items()
            if t["kind"] in MACHINES and source not in used
        ]
        return {
            "apps": self.report(view),
            "others": others,
            "settings": self.stamp(terminal),
            "problems": [text for text in (view.problem, self.picks.problem) if text],
            "version": VERSION,
        }

    def trouble(self, passes):
        """For the alerts on the phone: (the passes that still count, what Watch.look() in phone_alerts.py wants)."""
        try:
            answer = self.answer("watch", passes=passes)
        except PermissionError:
            return [], {}
        view = View(answer, self.finder)
        report, seen, blind, own = self.report(view), {}, set(), set()
        for pick in self.picks.read()["picks"]:
            key, name, now = pick["id"], pick["name"], report[pick["id"]]
            if base_of(pick["source"]) in answer["busy"]:
                own.add(key)
            if pick["source"] == "heat":
                if now.get("heat", 0) >= limits(view.thing("heat"))["danger"]:
                    seen[f"heat/{key}"] = {"name": "The server is dangerously hot", "app": key}
            elif now["up"] is None:
                blind |= {f"down/{key}", f"full/{key}"}
            elif not now["up"]:
                if not pick["sleeps"]:
                    seen[f"down/{key}"] = {"name": name, "app": key}
            else:
                seen |= {
                    f"full/{key}/{part}": {"name": f"The {part} of {name} is almost full", "app": key}
                    for part, word in (("disk", "disk"), ("memory", "mem"))
                    if now.get(word, 0) >= FULL
                }
        down = {p["source"] for p in self.picks.read()["picks"] if not p["sleeps"]}  # those are told as down
        ids = {p["source"]: p["id"] for p in self.picks.read()["picks"]}
        for key, job in view.failed.items():
            if key not in down:
                seen[f"job/{key}"] = {"name": f"{job['name']} ended with an error", "app": ids.get(key)}
        return answer["passes"], {"seen": seen, "blind": blind, "own": own, "errors": answer.get("errors")}
