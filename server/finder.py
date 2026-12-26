"""Finding apps: from what the helper sees to a list a person can pick from. This part has the network and no power.

A Docker container is known by its image. A container or VM of Proxmox is known by its name, and by what answers on
the usual ports of known apps: the title of the page tells which app it is. Only machines the helper named are asked.
"""

import http.client
import json
import re
import ssl
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from html import unescape
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from wake import is_on

APPS = json.loads((Path(__file__).parent / "apps.json").read_text())
ALSO_PORTS = (80, 443, 8080, 3000, 8000, 5000)  # where an app without a port of its own often is
PORTS = sorted({*ALSO_PORTS, *(p for app in APPS.values() for p in app["ports"])})
SCAN_FRESH, CHECK_FRESH = 600, 8
ALIVE = "tcp://"  # in place of a web address: only whether the machine is on
VAGUE = {
    "server",
    "app",
    "core",
    "web",
    "docker",
    "main",
    "frontend",
    "backend",
    "aio",
    "allinone",
    "latest",
}  # names an image can have that say nothing
HELPERS = re.compile(
    r"postgres|pgvecto|vectorchord|mariadb|mysql|redis|valkey|mongo|memcached|rabbitmq|elasticsearch|opensearch|meilisearch|typesense|clickhouse|"
    r"machine-learning|gotenberg|tika|socket-proxy|browserless|alpine-chrome|flaresolverr|watchtower|autoheal"
)
UNCHECKED = ssl.create_default_context()  # only asks whether something answers. Home servers sign their own certificates
UNCHECKED.check_hostname, UNCHECKED.verify_mode = False, ssl.CERT_NONE


def plain(text):
    return re.sub(r"[^a-z0-9]", "", str(text).lower())


BY_NAME = {word: key for key, app in APPS.items() for word in (key, plain(app["name"]), *app["also"])}


def by_name(name):
    return BY_NAME.get(plain(name))


def by_image(image):
    """ "ghcr.io/immich-app/immich-server:v2" is immich. The last word counts, the one before it only when that says nothing."""
    words = [plain(w) for w in re.sub(r":[^/:]*$", "", image.split("@")[0]).split("/")]
    for word in reversed(words):
        if word in BY_NAME:
            return BY_NAME[word]
        if word not in VAGUE:
            return None
    return None


def by_page(text, port):
    """Which app this page belongs to, from its title, or None. The longest name wins: "Home Assistant" before "Home"."""
    title = re.search(r"<title[^>]*>([^<]{1,200})", text, re.I)
    title = unescape(title[1]) if title else ""
    known = [
        (len(app["name"]), key)
        for key, app in APPS.items()
        if re.search(rf"(?<![\w-]){re.escape(app['name'])}(?![\w-])", title, re.I)
    ]
    if known:
        return max(known)[1]
    ours = [key for key, app in APPS.items() if port in app["ports"] and app["name"].lower() in text.lower()]
    return ours[0] if len(ours) == 1 else None


def fetch(address, wait=3, hops=3):
    """(status, first part of the page). Follows a redirect only on the same machine."""
    at = urlsplit(address)
    kind = http.client.HTTPSConnection if at.scheme == "https" else http.client.HTTPConnection
    link = kind(at.hostname, at.port, timeout=wait, **({"context": UNCHECKED} if at.scheme == "https" else {}))
    try:
        link.request(
            "GET",
            (at.path or "/") + (f"?{at.query}" if at.query else ""),
            headers={"User-Agent": "meadow", "Accept": "text/html,*/*"},
        )
        answer = link.getresponse()
        on = answer.getheader("Location")
        text = answer.read(65536).decode("utf-8", "replace")
        status = answer.status
    finally:
        link.close()
    if on and 300 <= status < 400 and hops:
        there = urljoin(address, on)
        if urlsplit(there).hostname == at.hostname and urlsplit(there).scheme in ("http", "https"):
            return fetch(there, wait, hops - 1)
    return status, text


def knock(host, port):
    """{"port", "scheme", "app"} of what answers there, or None."""
    for scheme in ("https", "http") if port in (443, 8443, 9443, 8007, 8971) else ("http", "https"):
        try:
            status, text = fetch(f"{scheme}://{host}:{port}/", 1.5)
        except (OSError, http.client.HTTPException, ValueError) as e:
            if isinstance(e, (TimeoutError, ConnectionRefusedError)) or getattr(e, "errno", None) in (111, 113):
                return None  # nobody there: the other way of asking won't change that
            continue
        if status == 400 and scheme == "http":  # "this is an https port"
            continue
        return {"port": port, "scheme": scheme, "app": by_page(text, port)}
    return None


class Finder:
    def __init__(self, ports=PORTS):
        self.ports, self.pool, self.checks = ports, ThreadPoolExecutor(48), ThreadPoolExecutor(12)
        self.lock = threading.Lock()
        self.scans, self.at_work = {}, set()  # address to (time, [answers])
        self.answers = {}  # address to [time, times it failed in a row]
        self.checked = 0

    # ── Looking into machines ────────────────────────────────────────────────
    def scan(self, address):
        try:
            found = [a for a in self.pool.map(lambda port: knock(address, port), self.ports) if a]
            with self.lock:
                self.scans[address] = (time.monotonic(), found)
                self.checked = int(time.time())
        finally:
            with self.lock:
                self.at_work.discard(address)

    def inside(self, address):
        """What answered on this machine the last time, and a new look in the background when that is long ago."""
        with self.lock:
            at, found = self.scans.get(address, (None, []))
            if address not in self.at_work and (at is None or time.monotonic() - at > SCAN_FRESH):
                self.at_work.add(address)
                threading.Thread(target=self.scan, args=(address,), daemon=True).start()
        return found

    @property
    def looking(self):
        with self.lock:
            return any(address not in self.scans for address in self.at_work)

    # ── Does it answer? ──────────────────────────────────────────────────────
    def reachable(self, addresses):
        """{address: True, False or None}. Down only after two misses in a row, so one slow answer is no alarm."""
        now = time.monotonic()
        old = [a for a in set(addresses) if now - self.answers.get(a, (-1e9, 0))[0] > CHECK_FRESH]

        def one(address):
            if address.startswith(ALIVE):
                return is_on(address.removeprefix(ALIVE))
            try:
                return fetch(address, 4, 0)[0] < 500
            except (OSError, http.client.HTTPException, ValueError):
                return False

        for address, ok in zip(old, self.checks.map(one, old)):
            self.answers[address] = (now, 0 if ok else self.answers.get(address, (0, 0))[1] + 1)
        return {a: {0: True, 1: None}.get(self.answers[a][1], False) for a in addresses}

    # ── The list ─────────────────────────────────────────────────────────────
    def found(self, things):
        """Every thing with the app it is. Apps inside a machine get a line of their own when the machine is not one app."""
        out = []
        for thing in things:
            kind, name = thing["kind"], thing["name"]
            line = {
                "source": thing["source"],
                "kind": kind,
                "name": name,
                "number": thing.get("number"),
                "state": thing["state"],
                "within": None,
                "helper": False,
                "web": None,
            }
            inner = []
            if kind == "docker":
                key = by_image(thing["image"]) or by_name(name)
                line["helper"] = (
                    not key
                    and bool(HELPERS.search(thing["image"].lower()))
                    or bool(re.search("machine-learning", thing["image"]))
                )
                line["web"] = self.docker_port(key, thing["ports"])
            elif kind in ("lxc", "qemu"):
                answers = self.inside(thing["address"]) if thing.get("address") else []
                web = lambda a: f"{a['scheme']}://{thing['address']}:{a['port']}/"
                apps = {a["app"]: web(a) for a in reversed(answers) if a["app"]}
                key = (
                    by_name(name)
                    or next(filter(None, map(by_name, thing.get("tags", []))), None)
                    or (next(iter(apps)) if len(apps) == 1 else None)
                )
                line["web"] = apps.get(key) or (web(answers[0]) if len(answers) == 1 else None)
                inner = [(app, at) for app, at in sorted(apps.items()) if app != key]
            else:
                key = None
            out.append({**line, **self.words(key, name, kind)})
            for app, at in inner:
                out.append(
                    {
                        **line,
                        "source": f"{thing['source']}:{app}",
                        "kind": "app",
                        "number": None,
                        "name": app,
                        "within": thing["source"],
                        "web": at,
                        **self.words(app, app, "app"),
                    }
                )
        return out

    @staticmethod
    def words(key, name, kind):
        app = APPS.get(key) or {
            "name": name,
            "does": {
                "node": "Everything runs on this one",
                "storage": "Where the files live",
                "heat": "How warm the server runs",
                "pc": "Sleeps until somebody wakes it",
            }.get(kind, ""),
            "place": {"node": "base", "storage": "base", "heat": "base", "pc": "workshop"}.get(kind, "daily"),
        }
        return {"app": key, "title": app["name"], "does": app["does"], "habitat": app["place"]}

    @staticmethod
    def docker_port(key, ports):
        """{"port", "scheme"} a browser would use, or None: the app's usual one, else the lowest that people can reach."""
        usual = APPS[key]["ports"] if key else []
        best = min(ports, key=lambda p: (p[0] not in usual, p[0] not in (80, 443, 8080, 3000), p[1]), default=None)
        return {"port": best[1], "scheme": "https" if best[0] in (443, 8443, 9443) else "http"} if best else None
