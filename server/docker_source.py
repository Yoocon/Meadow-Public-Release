"""Docker: which containers there are, how they do, and the three things the buttons may do to one of them.

This talks to /var/run/docker.sock. Whoever can do that can do anything on the machine, so only the helper has the
socket, and only the calls written out below exist. A name from outside is looked up in Docker's own list first.
"""

import calendar
import http.client
import json
import re
import socket
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote, urlencode

from release_notes import num, project
from sweep import READ

OWN = "io.meadow.part"  # the label on the hub's own containers: never shown, never touched
KEPT = "-before-update"  # what the container from before an update is called
KEPT_IMAGE = "meadow-kept"  # and the name its image gets, or Docker might throw it away
OLDER = ".older"  # added to both for what the update before that kept, until the new one works
KEEP = 7 * 86400
STEADY, HEALTHY = 20, 180  # seconds a new one must run, or has to become healthy
PATIENCE = 60  # seconds an app has at least to stop by itself, before Docker ends it the hard way
STARTING = "It is still starting after three minutes. Look at it before you do more"
DELETED = 2  # what Docker calls a file that is gone
WAKER = "meadow-wake"
STOPPED = (130, 137, 143)  # how a program ends that somebody stopped
INSIDE = 3  # so many files are named that would stay behind in an update

DATABASE = re.compile(r"postgres|pgvecto|vectorchord|mariadb|mysql|mongo|influxdb|elasticsearch|opensearch|meilisearch")
# What programs write all the time and nobody misses
SCRAP = re.compile(
    r"^/(tmp|run|dev|proc|sys|var/(run|tmp|log|cache|lock)|root/\.(cache|npm))(/|$)|/(__pycache__|\.cache)(/|$)|^/etc/(hosts|hostname|resolv\.conf|mtab|ld\.so\.cache)$|\.(pyc|pid|sock|log)$"
)
COPY = [
    "If the new version does not work, the old one comes back by itself.",
    "The old version stays for a week, so you can go back. Its data is not copied, so make a backup first when it matters.",
]
DATABASE_RISK = "This is a database. After a big jump it may refuse to read its old data, and the apps that use it stop."


class DockerError(Exception):
    pass


class Plug(http.client.HTTPConnection):
    def __init__(self, path, timeout):
        super().__init__("docker", timeout=timeout)
        self.path = path

    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX)
        self.sock.settimeout(self.timeout)
        self.sock.connect(self.path)


def split_image(image):
    """ "ghcr.io/a/b:1.2" to ("ghcr.io/a/b", "1.2")."""
    name, colon, tag = image.rpartition(":")
    return (name, tag) if colon and "/" not in tag else (image, "latest")


def short(digest):
    return f"build {digest.split(':')[-1][:8]}"


def seconds(text):
    """Docker's time in Unix time, or None for "never"."""
    when = time.strptime(text[:19], "%Y-%m-%dT%H:%M:%S")
    return calendar.timegm(when) if when.tm_year > 1970 else None


def new_body(old, before, after):
    """What to create in place of `old`: everything somebody chose for it. What only came with the old image is left out,
    so that the new image brings its own."""
    config, base = old["Config"], before.get("Config") or {}
    body = {
        k: config[k]
        for k in (
            "Env",
            "Cmd",
            "Entrypoint",
            "Labels",
            "WorkingDir",
            "User",
            "ExposedPorts",
            "Volumes",
            "Healthcheck",
            "StopSignal",
            "StopTimeout",
            "Tty",
            "OpenStdin",
            "Domainname",
            "Hostname",
        )
        if config.get(k)
    }
    for key in ("Cmd", "Entrypoint", "WorkingDir", "User", "Healthcheck", "StopSignal"):
        if body.get(key) == base.get(key):
            body.pop(key, None)
    if "Entrypoint" in body and not body.get("Cmd") and config.get("Cmd"):
        body["Cmd"] = config["Cmd"]  # an entrypoint of one's own switches the image's command off
    body["Env"] = [e for e in config.get("Env") or [] if e not in (base.get("Env") or [])]
    for key in ("ExposedPorts", "Volumes"):
        body[key] = {k: v for k, v in (config.get(key) or {}).items() if k not in (base.get(key) or {})}
    body["Labels"] = {k: v for k, v in (config.get("Labels") or {}).items() if (base.get("Labels") or {}).get(k) != v}
    if "com.docker.compose.image" in body["Labels"]:
        body["Labels"]["com.docker.compose.image"] = after["Id"]  # else "docker compose up" would make it once more
    if old["HostConfig"].get("NetworkMode") == "host" or body.get("Hostname") == old["Id"][:12]:
        body.pop("Hostname", None)
    host = dict(old["HostConfig"])
    # A volume without a name of its own belongs to this container alone. Left out, its data would seem gone
    named = {b.split(":")[1] for b in host.get("Binds") or [] if b.count(":")} | {
        m.get("Target") for m in host.get("Mounts") or [] if m.get("Source") or m.get("Type") != "volume"
    }
    loose = [m for m in old.get("Mounts") or [] if m.get("Type") == "volume" and m["Destination"] not in named]
    if loose:
        host["Binds"] = [
            *(host.get("Binds") or []),
            *(f"{m['Name']}:{m['Destination']}{'' if m.get('RW', True) else ':ro'}" for m in loose),
        ]
        host["Mounts"] = [m for m in host.get("Mounts") or [] if m.get("Target") not in {x["Destination"] for x in loose}]
    return {**body, "Image": config["Image"], "HostConfig": host}


def endpoints(old):
    """{network: how it is connected}, the main one first. Docker's own three networks take no wishes."""
    mode = old["HostConfig"].get("NetworkMode", "default")
    out = {}
    for name, at in sorted(((old.get("NetworkSettings") or {}).get("Networks") or {}).items(), key=lambda row: row[0] != mode):
        if name in ("bridge", "host", "none"):
            continue
        aliases = [a for a in at.get("Aliases") or [] if a != old["Id"][:12]]
        out[name] = {
            k: v
            for k, v in {
                "Aliases": aliases,
                "IPAMConfig": at.get("IPAMConfig"),
                "DriverOpts": at.get("DriverOpts"),
                "Links": at.get("Links"),
            }.items()
            if v
        }
    return out


def can_update(row, info, everyone):
    """Is it safe to make this container anew with a newer image?"""
    host, labels = info["HostConfig"], info["Config"].get("Labels") or {}
    pinned = "@sha256:" in info["Config"]["Image"] or info["Config"]["Image"].startswith("sha256:")
    swarm = any(k.startswith("com.docker.swarm.") for k in labels)
    borrows = str(host.get("NetworkMode", "")).startswith("container:")
    lends = any(str((other.get("HostConfig") or {}).get("NetworkMode", "")) == f"container:{row['Id']}" for other in everyone)
    return not (pinned or swarm or borrows or lends or host.get("AutoRemove"))


class Docker:
    kind = "docker"
    updates = "docker/"  # what can be updated has a source that starts like this

    def __init__(self, path="/var/run/docker.sock"):
        self.path = path
        self.before, self.pool = {}, ThreadPoolExecutor(8)
        self.lock = threading.Lock()

    def call(self, method, path, body=None, wait=30, raw=False):
        plug = Plug(self.path, wait)
        try:
            data = json.dumps(body).encode() if body is not None else None
            plug.request(method, path, data, {"Content-Type": "application/json"} if data else {})
            answer = plug.getresponse()
            text = answer.read()
        except OSError as e:
            raise DockerError("Docker does not answer") from e
        finally:
            plug.close()
        if answer.status >= 400:
            try:
                why = json.loads(text).get("message", "")
            except (ValueError, AttributeError):
                why = ""
            raise DockerError(why or f"Docker says {answer.status}")
        return text if raw else json.loads(text) if text.strip() else None

    # ── Looking ──────────────────────────────────────────────────────────────
    def rows(self):
        return [
            r
            for r in self.call("GET", "/containers/json?all=1")
            if OWN not in (r.get("Labels") or {}) and not self.name(r).endswith(KEPT)
        ]

    def states(self):
        """{source: does it run}. Quicker than look(). One that ended without an error was turned off, so nobody knows whether it should run."""
        ended = lambda row: row["State"] == "exited" and row.get("Status", "").startswith("Exited (0)")
        return {f"docker/{self.name(row)}": None if ended(row) else row["State"] == "running" for row in self.rows()}

    def failed(self):
        """(jobs whose last run ended with an error: {source: {"name", "at"}}, the ones that run right now). A job is a container that
        nobody asked Docker to keep running. An app that should run and doesn't is down, and that is told elsewhere."""
        out, running = {}, []
        for row in self.rows():
            source = f"docker/{self.name(row)}"
            if row["State"] == "running":
                running.append(source)
            if row["State"] not in ("exited", "dead") or row.get("Status", "").startswith("Exited (0)"):
                continue
            info = self.call("GET", f"/containers/{row['Id']}/json")
            keep = (info["HostConfig"].get("RestartPolicy") or {}).get("Name") in ("always", "unless-stopped")
            state, at = info["State"], seconds(info["State"].get("FinishedAt") or "0001-01-01T00:00:00")
            if at and not keep and (state.get("OOMKilled") or state["ExitCode"] not in (0, *STOPPED)):
                out[source] = {"name": self.name(row), "at": at}
        return out, running

    def was_stopped(self, source):
        """Did somebody stop it? Then Docker sent it a signal just before it ended."""
        info = self.call("GET", f"/containers/{self.find(source.removeprefix('docker/'))['Id']}/json")
        at = seconds(info["State"]["FinishedAt"])
        asks = {"container": [info["Id"]], "event": ["kill"]}
        span = {"since": at - self.patience(info) - 5, "until": min(at + 2, int(time.time())), "filters": json.dumps(asks)}
        return bool(self.call("GET", "/events?" + urlencode(span), raw=True).strip())

    @staticmethod
    def name(row):
        return min((row.get("Names") or ["/" + row["Id"][:12]]), key=lambda n: n.count("/")).lstrip("/")

    def find(self, name):
        """The container with exactly this name, from Docker's own list."""
        for row in self.rows():
            if self.name(row) == name:
                return row
        raise DockerError("There is no such container")

    def numbers(self, row):
        """CPU as a share of the whole machine since the last look, memory as a share of its limit."""
        if row["State"] != "running":
            return {}
        try:
            now = self.call("GET", f"/containers/{row['Id']}/stats?stream=0&one-shot=1", wait=6)
            used, everything = now["cpu_stats"]["cpu_usage"]["total_usage"], now["cpu_stats"].get("system_cpu_usage", 0)
            old_used, old_everything = self.before.get(row["Id"], (used, everything))
            self.before[row["Id"]] = (used, everything)
            memory = now.get("memory_stats") or {}
            taken = memory.get("usage", 0) - (memory.get("stats") or {}).get("inactive_file", 0)
            return {
                "cpu": (used - old_used) / (everything - old_everything) if everything > old_everything else None,
                "mem": taken / memory["limit"] if memory.get("limit") else None,
            }
        except (DockerError, KeyError, TypeError):
            return {}

    def look(self):
        rows = self.rows()
        self.before = {k: v for k, v in self.before.items() if k in {r["Id"] for r in rows}}
        measured = list(self.pool.map(self.numbers, rows))
        out = []
        for row, numbers in zip(rows, measured):
            state, words = row["State"], row.get("Status", "")
            up = state == "running" and "(unhealthy)" not in words
            out.append(
                {
                    "source": f"docker/{self.name(row)}",
                    "kind": "docker",
                    "name": self.name(row),
                    "image": row["Image"],
                    "up": None if state == "running" and "(health: starting)" in words else up,
                    "state": "on" if state in ("running", "restarting", "paused") else "off",
                    "ports": sorted(
                        {
                            (p["PrivatePort"], p["PublicPort"])
                            for p in row.get("Ports") or []
                            if p.get("PublicPort") and p.get("Type") == "tcp" and p.get("IP") not in ("127.0.0.1", "::1")
                        }
                    ),
                    "uptime": self.age(words) if state == "running" else 0,
                    "disk": None,
                    **numbers,
                }
            )
        return out

    @staticmethod
    def age(words):
        """Seconds, from "Up 3 days (healthy)". As exact as Docker says it."""
        found = re.search(r"Up (?:About )?(\d+|an?|Less than a) (second|minute|hour|day|week|month|year)", words)
        if not found:
            return None
        n = int(found[1]) if found[1].isdigit() else 1
        return (
            n
            * {"second": 1, "minute": 60, "hour": 3600, "day": 86400, "week": 604800, "month": 2592000, "year": 31536000}[
                found[2]
            ]
        )

    def all_logs(self, since):
        """For the daily look for new errors, see sweep.py."""
        for row in self.rows():
            try:
                yield f"docker/{self.name(row)}", self.name(row), self.logs(self.name(row), READ, time.time() - since), False
            except DockerError:
                continue  # gone meanwhile, or its log is kept elsewhere

    def logs(self, name, lines, since):
        """The newest lines as text. Without a terminal of its own, each piece starts with 8 bytes that say how long it is."""
        info = self.call("GET", f"/containers/{self.find(name)['Id']}/json")
        data = self.call(
            "GET",
            f"/containers/{info['Id']}/logs?"
            + urlencode({"stdout": 1, "stderr": 1, "tail": lines, "since": int(time.time() - since)}),
            raw=True,
        )
        if not info["Config"].get("Tty"):
            pieces, at = [], 0
            while at + 8 <= len(data):
                size = int.from_bytes(data[at + 4 : at + 8], "big")
                pieces.append(data[at + 8 : at + 8 + size])
                at += 8 + size
            data = b"".join(pieces)
        return data.decode("utf-8", "replace")

    # ── Restart ──────────────────────────────────────────────────────────────
    def restart(self, name, say):
        row = self.find(name)
        say("Restarting")
        patience = self.patience(self.call("GET", f"/containers/{row['Id']}/json"))
        self.call("POST", f"/containers/{row['Id']}/restart?t={patience}", wait=patience + 30)
        return self.steady(row["Id"], say) or "It is running again"

    @staticmethod
    def patience(info):
        return max(PATIENCE, info["Config"].get("StopTimeout") or 0)

    def halt(self, number):
        """Lets it finish and stop by itself. An app that is cut off can lose what it did not write down yet."""
        info = self.call("GET", f"/containers/{number}/json")
        if info["State"]["Running"]:
            patience = self.patience(info)
            self.call("POST", f"/containers/{number}/stop?t={patience}", wait=patience + 30)

    def steady(self, number, say, seconds=STEADY):
        """Wait until it runs well, or raise with what is wrong. Gives back a sentence when it runs but is not ready yet."""
        start, first = time.monotonic(), None
        while True:
            state = (info := self.call("GET", f"/containers/{number}/json"))["State"]
            health = (state.get("Health") or {}).get("Status")
            first = info.get("RestartCount", 0) if first is None else first
            passed = time.monotonic() - start
            if state["Status"] in ("exited", "dead") or info.get("RestartCount", 0) > first or state.get("Restarting"):
                raise DockerError("It stopped again right after the start")
            if health == "unhealthy":
                raise DockerError("Its own health check fails")
            if health == "healthy" or (health in (None, "none", "") and passed >= seconds):
                return
            if passed > HEALTHY:
                return STARTING
            say("Checking that it works")
            time.sleep(1)

    # ── Updates ──────────────────────────────────────────────────────────────
    def waiting(self, stop=lambda: False):
        """{name: {"from", "to", "digest", "risk", "notes"}}. Docker itself asks the place the image came from."""
        found = {}
        rows = self.rows()
        for row in rows:
            if stop():
                break
            try:
                info = self.call("GET", f"/containers/{row['Id']}/json")
                if not can_update(row, info, rows):
                    continue
                image = self.call("GET", f"/images/{quote(info['Image'], safe=':')}/json")
                here = {d.split("@")[1] for d in image.get("RepoDigests") or [] if "@" in d}
                if not here:  # its image was made on this machine
                    continue
                newest = self.call("GET", f"/distribution/{quote(info['Config']['Image'], safe='/:')}/json", wait=30)[
                    "Descriptor"
                ]["digest"]
                if newest not in here:
                    risk = [DATABASE_RISK] if DATABASE.search(info["Config"]["Image"].lower()) else []
                    risk += self.left_behind(info)
                    found[self.name(row)] = {
                        "from": self.version(image) or short(sorted(here)[0]),
                        "to": short(newest),
                        "digest": newest,
                        "risk": risk,
                        "copy": COPY,
                        "notes": self.notes_of(image, info["Config"]["Image"]),
                    }
            except (DockerError, KeyError):
                continue  # nobody could say, so the page offers nothing
        return found

    def left_behind(self, info):
        """A warning about files that the app wrote into its own container and not into a volume. The new container won't have them."""
        mounts = [m["Destination"].rstrip("/") for m in info.get("Mounts") or []]
        kinds = {c["Path"]: c["Kind"] for c in self.call("GET", f"/containers/{info['Id']}/changes", wait=60) or []}
        folders = {path.rpartition("/")[0] for path in kinds}
        files = sorted(
            path
            for path, kind in kinds.items()
            if kind != DELETED and path not in folders and path not in mounts and not SCRAP.search(path)
        )
        if not files:
            return []
        more = f" and {len(files) - INSIDE} more" if len(files) > INSIDE else ""
        return [
            f"It keeps files inside its container, and the new one starts without them: {', '.join(files[:INSIDE])}{more}. "
            "If they matter, give them a volume first."
        ]

    def notes_of(self, image, name):
        """Where the makers write what is new: {"about", "version", "tag"}, from the labels of the image, or None."""
        labels = (image.get("Config") or {}).get("Labels") or {}
        links = (labels.get(f"org.opencontainers.image.{key}") for key in ("source", "url"))
        about, version = next(filter(None, map(project, links)), None), self.version(image)
        return {"about": about, "version": version, "tag": split_image(name)[1]} if about and num(version) else None

    @staticmethod
    def version(image):
        text = str(((image.get("Config") or {}).get("Labels") or {}).get("org.opencontainers.image.version", ""))
        return text if re.fullmatch(r"[\w.+-]{1,40}", text) else ""

    def pull(self, image, digest):
        """Fetch exactly the build that the button named, then give it the usual name."""
        name, tag = split_image(image)
        text = self.call("POST", "/images/create?" + urlencode({"fromImage": name, "tag": digest}), wait=1800, raw=True).decode(
            "utf-8", "replace"
        )
        for line in text.splitlines():
            if '"error"' in line:
                raise DockerError(f"The download failed: {json.loads(line).get('error', '')[:120]}")
        self.tag(f"{name}@{digest}", name, tag)
        return self.call("GET", f"/images/{quote(image, safe='/:')}/json")

    def update(self, name, digest, say):
        """(what to say, what Undo needs). Goes back by itself when the new one does not run."""
        row = self.find(name)
        old = self.call("GET", f"/containers/{row['Id']}/json")
        if not can_update(row, old, self.rows()):
            raise DockerError("This container can't be updated from here")
        before = self.call("GET", f"/images/{quote(old['Image'], safe=':')}/json")
        say("Downloading the new one")
        self.move_kept(name, "", OLDER)
        self.tag(old["Image"], KEPT_IMAGE, name)
        try:
            after = self.pull(old["Config"]["Image"], digest)
        except DockerError:
            self.tag(before["Id"], *split_image(old["Config"]["Image"]))
            self.drop_kept(name)
            self.move_kept(name, OLDER, "")
            raise
        policy, kept = old["HostConfig"].get("RestartPolicy") or {"Name": "no"}, name + KEPT
        say("Stopping the old one")
        self.call(
            "POST", f"/containers/{old['Id']}/update", {"RestartPolicy": {"Name": "no"}}
        )  # else both start after a power cut
        new = None
        try:
            self.halt(old["Id"])
            self.call("POST", f"/containers/{old['Id']}/rename?name={quote(kept)}")
            say("Starting the new one")
            networks = endpoints(old)
            first = dict(list(networks.items())[:1])
            new = self.call(
                "POST",
                f"/containers/create?name={quote(name)}",
                {**new_body(old, before, after), **({"NetworkingConfig": {"EndpointsConfig": first}} if first else {})},
            )["Id"]
            for network, how in list(networks.items())[1:]:
                self.call("POST", f"/networks/{quote(network)}/connect", {"Container": new, "EndpointConfig": how})
            self.call("POST", f"/containers/{new}/start", wait=120)
            starting = self.steady(new, say)
        except Exception as e:
            say("It does not work, going back")
            self.back(name, old["Id"], new, policy, old["Config"]["Image"], before["Id"])
            self.move_kept(name, OLDER, "")
            raise DockerError(
                f"The new one did not work, so the old one is back. {e if isinstance(e, DockerError) else ''}".strip()
            ) from e
        self.drop_kept(name, OLDER)
        return starting or "Updated, and it works", {
            "old": old["Id"],
            "new": new,
            "policy": policy,
            "image": old["Config"]["Image"],
            "build": before["Id"],
            "from": short(digest),
            "to": self.version(before) or short((sorted(before.get("RepoDigests") or [before["Id"]]))[0]),
            "at": int(time.time()),
        }

    def back(self, name, old, new, policy, image, build):
        """The container from before the update takes its place again. Each step may have been done already."""
        if new:
            self.halt(new)
            self.call("DELETE", f"/containers/{new}?force=1", wait=90)  # its volumes stay
        if self.name_of(old) != name:
            self.call("POST", f"/containers/{old}/rename?name={quote(name)}")
        self.call("POST", f"/containers/{old}/update", {"RestartPolicy": policy})
        self.call("POST", f"/containers/{old}/start", wait=120)
        try:  # last, because the app itself runs without it
            self.tag(build, *split_image(image))
            self.drop_kept(name)
        except DockerError as e:
            print(f"{name} is back, but its image could not get its old name: {e}", flush=True)

    def tag(self, build, repo, tag):
        self.call("POST", f"/images/{quote(build, safe='/:@')}/tag?" + urlencode({"repo": repo, "tag": tag}))

    def name_of(self, number):
        return self.call("GET", f"/containers/{number}/json")["Name"].lstrip("/")

    def undo(self, name, saved, say):
        if self.find(name)["Id"] != saved["new"]:
            raise DockerError("This container was made anew since the update, so there is nothing to go back to")
        self.name_of(saved["old"])  # raises when it is gone, before anything is touched
        say("Putting the old one back")
        self.back(name, saved["old"], saved["new"], saved["policy"], saved["image"], saved["build"])
        return self.steady(saved["old"], say) or "The one from before the update is back"

    def kept_row(self, name, which):
        return next((r for r in self.call("GET", "/containers/json?all=1") if self.name(r) == name + which + KEPT), None)

    def drop_kept(self, name, which=""):
        """Take away what an earlier update kept. Volumes stay, an image only goes when it has no other name."""
        row = self.kept_row(name, which)
        if row and row["State"] != "running":
            self.call("DELETE", f"/containers/{row['Id']}")
        self.untag(name + which)

    # ── A regular job, and a computer to wake ────────────────────────────────
    def job(self, name):
        """How the last run of a container went that does its work and ends."""
        info = self.call("GET", f"/containers/{self.find(name)['Id']}/json")["State"]
        if info["Running"]:
            return {"state": "running", "at": None}
        ended = seconds(info["FinishedAt"])
        return {"state": "failed" if ended and info["ExitCode"] else "ok", "at": ended}

    def run_job(self, name):
        self.call("POST", f"/containers/{self.find(name)['Id']}/start", wait=60)

    def wake(self, pc):
        """The helper has no network, so a small container of the hub's own image sends the signal. It is gone afterwards."""
        own = next((r for r in self.call("GET", "/containers/json") if (r.get("Labels") or {}).get(OWN) == "helper"), None)
        if not own:
            raise DockerError("The hub does not find itself")
        self.take_away(WAKER)
        new = self.call(
            "POST",
            f"/containers/create?name={WAKER}",
            {
                "Image": own["ImageID"],
                "Cmd": ["/opt/meadow/server/wake.py", pc["mac"], pc["broadcast"], pc["answers"]],
                "Labels": {OWN: "wake"},
                "HostConfig": {
                    "NetworkMode": "host",
                    "ReadonlyRootfs": True,
                    "CapDrop": ["ALL"],
                    "SecurityOpt": ["no-new-privileges:true"],
                },
            },
        )["Id"]
        try:
            self.call("POST", f"/containers/{new}/start", wait=60)
            code = self.call("POST", f"/containers/{new}/wait", wait=300)["StatusCode"]
        finally:
            self.take_away(WAKER)
        if code:
            raise DockerError(
                "It did not answer within four minutes. It may wait at its login screen, or the signal does not reach it"
            )
        return "It is awake"

    def take_away(self, name):
        try:
            self.call("DELETE", f"/containers/{name}?force=1", wait=60)
        except DockerError:
            pass  # it isn't there

    def move_kept(self, name, which, to):
        """Give it another name, so that there is room for the next one."""
        row = self.kept_row(name, which)
        if not row:
            return self.untag(name + which)
        if to:
            self.drop_kept(name, to)  # left over from an update that broke off
        self.call("POST", f"/containers/{row['Id']}/rename?name={quote(name + to + KEPT)}")
        self.tag(row["ImageID"], KEPT_IMAGE, name + to)
        self.untag(name + which)

    def untag(self, tag):
        try:
            self.call("DELETE", f"/images/{KEPT_IMAGE}:{quote(tag)}")
        except DockerError:
            pass  # there was none
