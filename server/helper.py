#!/usr/bin/env python3
"""The helper: the part that can see the server and press its buttons. No network address, only a socket file.

  helper.py                    runs. Needs MEADOW_SOURCE: docker or proxmox
  helper.py password           sets the password: one line from a pipe
  helper.py new-password       makes one up, sets it and prints it
  helper.py allow|deny <what>  restart, update, logs, notes or errors. Counts at once
  helper.py switches           says what is on
  helper.py wake on|off ...    a computer that the page may wake (extras.py)
  helper.py again add|remove   a regular job that may run again (extras.py)
  helper.py forget             takes away what was kept for Undo

Every question but the login needs both halves of a login (password.py), so the web part by itself learns nothing
and can press nothing. For alerts it holds a second key of a login, which can only look and ends with that login. What the buttons may do is in allow.json, which only this side can write.

Jobs run one at a time. An update that is asked for meanwhile waits in a line. When one does not work, the line ends and
the others stay as they are. The line is only in memory: after a restart of the helper nothing starts by itself.
"""

import os
import re
import signal
import socketserver
import sys
import threading
import time

import log_lines
import password
import stops
import sweep
from box import Box
from docker_source import KEEP, Docker, DockerError
from extras import JOB, PC, Extras, Mistake
from failures import Failures
from files import read_json, write_json
from proxmox_source import Proxmox, ProxmoxError
from wire import SOCKET, read_line, send_line

DATA = os.environ.get("MEADOW_DATA", "/var/lib/meadow-helper")
PASSWORD, ALLOW, HISTORY, KEPT, EXTRAS, FAILED, ERRORS = (
    f"{DATA}/{name}.json" for name in ("password", "allow", "history", "undo", "extras", "failed", "errors")
)
SWITCHES = {"docker": ("restart", "update", "logs", "notes", "errors"), "proxmox": ("restart", "update", "errors")}
FRESH = 4  # seconds one look at the server is reused
ASK_EVERY = 12 * 3600  # how often it looks for newer images, only while updates are allowed
REST = 10  # seconds between two jobs of the same app
OWN_WORK = 300  # after a button was pressed an app gets this long before anyone is alarmed
MOST_HISTORY = 100
SAYS = "Only the program goes back. Its data stays as the newer version left it."
UNDO = {"old", "new", "policy", "image", "build", "from", "to", "at"}  # what an entry for Undo has
SKIPPED = "Skipped: the offer changed while it waited. Look at it again."
KNOWN_ERRORS = (DockerError, ProxmoxError)


def allow_from(words):
    """For those who run the ready made image (compose.ready.yaml): its MEADOW_ALLOW says which buttons are on. Without it the file stays as it is."""
    if words is not None:
        wanted = re.findall(r"\w+", words)
        for odd in set(wanted) - set(SWITCHES["docker"]):
            print(f"MEADOW_ALLOW: there is no button called {odd}. There are {', '.join(SWITCHES['docker'])}", flush=True)
        write_json(ALLOW, {what: what in wanted for what in SWITCHES["docker"]})


def switched_on(what):
    """Off unless the file says true. A broken file switches everything off."""
    try:
        return read_json(ALLOW, {}).get(what) is True
    except (OSError, ValueError, AttributeError):
        return False


class Helper:
    def __init__(self, source, box):
        self.source, self.box = source, box
        self.logins, self.extras = password.Logins(PASSWORD), Extras(EXTRAS)
        self.failures, self.sweep = Failures(FAILED), sweep.Sweep(ERRORS)
        self.lock, self.looking = threading.Lock(), threading.Lock()
        self.seen, self.seen_at = None, 0.0
        self.jobs, self.busy = {}, threading.Lock()
        self.line, self.halt = [], None  # the updates that wait, oldest first, and why the last line ended early
        self.newer, self.asked_at = {}, 0.0
        self.logging, self.writing = threading.Lock(), threading.Lock()
        self.wake = threading.Event()

    # ── Looking ──────────────────────────────────────────────────────────────
    def look(self):
        """Everything there is, with its numbers: {"things", "problem", "failed"}. `failed` has the jobs that ended with an error."""
        with self.looking:
            if self.seen is None or time.monotonic() - self.seen_at > FRESH:
                self.seen = None
                try:
                    things, problem = self.source.look(), ""
                except KNOWN_ERRORS as e:
                    things, problem = [], f"{e}."
                self.seen = {"things": [*self.own(), *things], "problem": problem}
                self.seen_at = time.monotonic()
            return {**self.seen, "failed": self.failed_jobs()}

    def own(self):
        """The machine itself, where Proxmox does not say it already, how warm it is, and the computer that can be woken."""
        out = []
        if self.source.kind == "docker":
            out.append(
                {
                    "source": "node/this",
                    "kind": "node",
                    "name": "This server",
                    "up": True,
                    "state": "on",
                    "ports": [],
                    **self.box.numbers(),
                }
            )
        heat, limit = self.box.heat()
        if heat is not None:
            out.append(
                {
                    "source": "heat",
                    "kind": "heat",
                    "name": "Temperature",
                    "up": True,
                    "state": "on",
                    "ports": [],
                    "heat": heat,
                    "hot": limit,
                }
            )
        pc = self.extras.read()["pc"]
        if pc:  # whether it is on is for the web part to find out: it has the network
            out.append(
                {
                    "source": PC,
                    "kind": "pc",
                    "name": pc["name"],
                    "up": None,
                    "state": "off",
                    "ports": [],
                    "answers": pc["answers"],
                }
            )
        return out

    def door(self):
        """What may be pressed now, how the last job of each went, and which switches are off."""
        look = self.look()
        names = [t["source"] for t in look["things"] if t["kind"] in ("docker", "lxc", "qemu")]
        can = SWITCHES[self.source.kind]
        off = [what for what in can if not switched_on(what)]
        kept = self.kept()
        with self.lock:
            jobs = {k: dict(v) for k, v in self.jobs.items()}
            for place, waits in enumerate(self.line, 1):
                jobs[waits["app"]] = {"id": waits["id"], "action": "update", "state": "waiting", "text": "", "place": place}
            halt = self.halt
            newer = {
                self.source.updates + k: {
                    "from": v["from"],
                    "to": v["to"],
                    "risk": v["risk"],
                    "copy": v["copy"],
                    "notes": bool(v.get("notes")) and "notes" not in off,
                }
                for k, v in self.newer.items()
            }
        undo = {
            self.source.updates + k: {"from": v["from"], "to": v["to"], "at": v["at"], "copy": v["old"], "says": [SAYS]}
            for k, v in kept.items()
        }
        updates = switched_on("update")
        lately = {}
        for entry in reversed(self.history()):
            if entry["ok"] and entry["what"] in ("restart", "update"):
                lately.setdefault(entry["app"], {})[entry["what"]] = entry["at"]
        on = lambda what: names if what in can and what not in off else []
        return {
            "apps": {
                "restart": on("restart"),
                "logs": on("logs"),
                "lately": lately,
                "update": newer if updates else {},
                "undo": {k: v for k, v in undo.items() if k in names} if updates else {},
            },
            "jobs": jobs,
            "halt": halt,
            "can": can,
            "off": off,
            "wake": PC if self.extras.read()["pc"] else None,
            "again": self.regular_jobs(),
            "failed": self.other_failures(),
            "errors": self.new_errors(),
        }

    def regular_jobs(self):
        """{"job/nightly-backup": {"title", "state", "at"}}: how the last run of each went. One that isn't there is left out."""
        out = {}
        for name, title in self.extras.read()["jobs"].items():
            try:
                out[JOB + name] = {"title": title, **self.source.job(name)}
            except KNOWN_ERRORS:
                continue
        return out

    def failed_jobs(self):
        """{source: {"name", "at"}}: jobs that ended with an error, by the name somebody gave them."""
        titles = self.extras.read()["jobs"]
        return {k: {**v, "name": titles.get(k.partition("/")[2], v["name"])} for k, v in self.failures.open().items()}

    def new_errors(self):
        return self.sweep.news() if switched_on("errors") else None

    def sweep_daily(self):
        while True:
            if switched_on("errors") and self.sweep.due():
                try:
                    self.sweep.look(self.source.all_logs)
                except (*KNOWN_ERRORS, OSError) as e:
                    print(f"looking for new errors: {e}", flush=True)
            time.sleep(60)

    def other_failures(self):
        """The ones that nobody named with "meadow again", so the page has no button for them."""
        named = self.extras.read()["jobs"]
        return {k: v for k, v in self.failed_jobs().items() if k.partition("/")[2] not in named}

    @staticmethod
    def kept(old=False):
        """What Undo can go back to, or what is too old for that. An entry that can't be read is neither, so nothing of it is deleted."""
        try:
            found = read_json(KEPT, {}).items()
        except (OSError, ValueError, AttributeError):
            return {}
        whole = {k: v for k, v in found if isinstance(v, dict) and UNDO <= v.keys() and isinstance(v["at"], (int, float))}
        return {k: v for k, v in whole.items() if (time.time() - v["at"] >= KEEP) is old}

    @staticmethod
    def history():
        """Newest first."""
        try:
            found = read_json(HISTORY, [])
            return found if isinstance(found, list) else []
        except (OSError, ValueError):
            return []

    def write_down(self, *entries):
        with self.writing:
            try:
                write_json(HISTORY, [*reversed(entries), *self.history()][:MOST_HISTORY])
            except OSError as e:
                print(f"history: {e}", flush=True)

    def busy_with(self):
        """What a button works on, or did a moment ago."""
        with self.lock:
            return {
                source for source, job in self.jobs.items() if job["state"] == "running" or time.time() - job["at"] < OWN_WORK
            }

    def watch_stops(self):
        watch = stops.Stops()
        while True:
            try:
                lines = watch.look(self.source.states(), self.busy_with())
                if lines:
                    self.write_down(*lines)
            except KNOWN_ERRORS:
                pass  # nobody can say what runs, so nothing has stopped
            try:
                lines = self.failures.look(*self.source.failed(), self.source.was_stopped)
                if lines:
                    names = self.failed_jobs()
                    self.write_down(
                        *({**line, **{k: v for k, v in names.get(line["app"], {}).items() if k == "name"}} for line in lines)
                    )
            except (*KNOWN_ERRORS, OSError) as e:
                print(f"looking for failed jobs: {e}", flush=True)
            time.sleep(stops.EVERY)

    def why(self, app):
        """The app's last few log lines, without secrets."""
        if self.source.kind != "docker":
            return 404, {"error": "Log lines only exist for Docker"}
        if not switched_on("logs"):
            return 403, {"error": "Log lines are switched off"}
        if not self.logging.acquire(blocking=False):
            return 409, {"error": "Another log is being read"}
        try:
            return 200, log_lines.pick(self.source.logs(app.removeprefix("docker/"), log_lines.READ, 2 * 86400))
        except KNOWN_ERRORS as e:
            return 404, {"error": str(e)}
        finally:
            self.logging.release()

    def notes(self, app):
        """Where the notes for a waiting update are. The web part fetches them: this side has no network."""
        if not switched_on("notes"):
            return 403, {"error": "Patch notes are switched off"}
        with self.lock:
            found = self.newer.get(app.removeprefix(self.source.updates), {}).get("notes")
        return (200, found) if found else (404, {"error": "There are no notes for this app"})

    # ── Buttons ──────────────────────────────────────────────────────────────
    def act(self, app, action, version, copy):
        """(status, answer). Checks everything again itself, starts the job and answers at once."""
        if action == "leave":
            return self.leave(app)
        if action == "wake":
            return self.wake_up(app)
        if action == "again":
            return self.run_again(app)
        if action not in ("restart", "update", "undo"):
            return 400, {"error": "unknown button"}
        if not switched_on("restart" if action == "restart" else "update"):
            return 403, {"error": "this button is switched off"}
        now = self.door()["apps"]
        name = app.removeprefix(self.source.updates)
        if action == "restart":
            if app not in now["restart"]:
                return 404, {"error": "there is no such app"}
            work = lambda say: self.source.restart(name if self.source.kind == "docker" else app, say)
        elif action == "update":
            if app not in now["update"] or version != now["update"][app]["to"]:
                return 409, {"error": "the version changed meanwhile, look again"}
            work = self.update_of(app)
        else:
            offer = now["undo"].get(app)
            if not offer or version != offer["to"] or copy not in (None, offer["copy"]):
                return 409, {"error": "there is something newer meanwhile, look again"}
            work = lambda say: self.undo(name, say)
        number = f"{time.time_ns():x}"
        with self.lock:
            last = self.jobs.get(app, {"state": "", "at": 0})
            if last["state"] == "running" or any(waits["app"] == app for waits in self.line):
                return 409, {"error": "this app has its turn already"}
            if time.time() - last["at"] < REST:
                return 429, {"error": "it was just done, wait a moment"}
            free = self.busy.acquire(blocking=False)
            if not free and action != "update":
                return 409, {"error": "something else is still running"}
            self.halt = None
            if not free:
                self.line.append({"id": number, "app": app, "offer": now["update"][app]})
                return 202, {"id": number, "state": "waiting"}
            self.start(app, action, number)
        threading.Thread(target=self.work, args=(app, action, work), daemon=False).start()
        return 202, {"id": number, "state": "running"}

    def wake_up(self, app):
        """It goes on next to everything else, because it is in nobody's way."""
        pc, number = self.extras.read()["pc"], f"{time.time_ns():x}"
        if app != PC or not pc:
            return 404, {"error": "there is no such computer"}
        with self.lock:
            if self.jobs.get(app, {}).get("state") == "running":
                return 409, {"error": "it gets the signal already"}
            self.start(app, "wake", number)
        threading.Thread(target=self.run, args=(app, "wake", lambda say: self.source.wake(pc)), daemon=False).start()
        return 202, {"id": number, "state": "running"}

    def run_again(self, app):
        """Only starts it. How it goes shows in door() from then on, whoever started it."""
        job = self.regular_jobs().get(app)
        if not job:
            return 404, {"error": "there is no such job"}
        if job["state"] == "running":
            return 409, {"error": "it runs right now already"}
        if not self.busy.acquire(blocking=False):
            return 409, {"error": "something else is still running"}
        try:
            self.source.run_job(app.removeprefix(JOB))
        except KNOWN_ERRORS as e:
            return 502, {"error": str(e)}
        finally:
            threading.Thread(target=self.free).start()  # an update may wait in line by now
        self.write_down(
            {"at": int(time.time()), "app": app, "name": job["title"], "what": "again", "ok": True, "text": "Started again"}
        )
        return 202, {"state": "running"}

    def start(self, app, action, number):
        self.jobs[app] = {"id": number, "action": action, "state": "running", "text": "", "at": time.time()}

    def update_of(self, app):
        name = app.removeprefix(self.source.updates)
        digest = self.newer[name]["digest"]
        return lambda say: self.update(name, digest, say)

    def work(self, app, action, work):
        """One job, then the line behind it. Whoever runs this holds `busy`, and `free` gives it back."""
        if not self.run(app, action, work):
            self.end_line(app, self.jobs[app]["text"])
        self.free()

    def free(self):
        """Works through the line, and lets go of `busy` in the same moment in which nobody waits any more."""
        while True:
            with self.lock:
                if not self.line:
                    return self.busy.release()
                waits = self.line.pop(0)
                app = waits["app"]
                self.start(app, "update", waits["id"])
            try:
                offer = self.door()["apps"]["update"].get(app)
                work = self.update_of(app) if offer == waits["offer"] else None
            except Exception as e:  # nothing may leave the line without somebody who works on it
                print(f"line: {type(e).__name__}: {e}", flush=True)
                work = None
            if not work:
                with self.lock:
                    self.jobs[app] |= {"state": "failed", "text": SKIPPED, "at": 0}
            elif not self.run(app, "update", work):
                self.end_line(app, self.jobs[app]["text"])

    def end_line(self, app, why):
        with self.lock:
            if self.line:
                self.halt = {"app": app, "text": why, "left": [waits["app"] for waits in self.line]}
                self.line.clear()

    def leave(self, app):
        """Out of the line, or away with the message about the app that ended it."""
        with self.lock:
            waiting = [waits for waits in self.line if waits["app"] != app]
            ended = self.halt is not None and self.halt["app"] == app
            if len(waiting) == len(self.line) and not ended:
                return 409, {"error": "it does not wait any more, look again"}
            self.line = waiting
            if ended:
                self.halt = None
        return 200, {}

    def run(self, app, action, work):
        """Does it, writes down how it ended, and says whether it worked."""

        def say(text):
            with self.lock:
                self.jobs[app]["text"] = text

        try:
            text, ok = work(say), True
        except KNOWN_ERRORS as e:
            text, ok = f"{e}", False
        except Exception as e:  # a fault in this program must not leave a job that never ends
            print(f"{action}: {type(e).__name__}: {e}", flush=True)
            text, ok = "Something went wrong. Look at the app before trying again", False
        name = {"name": self.extras.read()["pc"]["name"]} if action == "wake" else {}
        self.write_down({"at": int(time.time()), "app": app, **name, "what": action, "ok": ok, "text": text})
        self.seen_at = 0.0
        with self.lock:
            self.jobs[app] |= {"state": "ok" if ok else "failed", "text": text, "at": time.time()}
        return ok

    def update(self, name, digest, say):
        text, saved = self.source.update(name, digest, say)
        try:
            if saved:
                write_json(KEPT, {**self.kept(), name: saved})
        except OSError:
            text += ", but it can't be undone from here"
        with self.lock:
            self.newer.pop(name, None)
        return text

    def undo(self, name, say):
        kept = self.kept()
        text = self.source.undo(name, kept.pop(name), say)
        write_json(KEPT, kept)
        self.asked_at = 0.0  # the newer one waits again
        self.wake.set()
        return text

    def watch_images(self):
        """Look for newer images now and then. Nothing leaves the machine while updates are switched off."""
        while True:
            if switched_on("update") and (not self.asked_at or time.monotonic() - self.asked_at > ASK_EVERY):
                try:
                    newer = self.source.waiting(lambda: not switched_on("update"))
                    with self.lock:
                        self.newer, self.asked_at = newer, time.monotonic()
                    for name in self.kept(old=True):
                        if self.busy.acquire(blocking=False):
                            try:
                                self.source.drop_kept(name)
                                rest = {**self.kept(old=True), **self.kept()}
                                write_json(KEPT, {k: v for k, v in rest.items() if k != name})
                            finally:
                                self.free()
                except (*KNOWN_ERRORS, OSError, ValueError) as e:
                    print(f"looking for updates: {e}", flush=True)
            self.wake.wait(30)
            self.wake.clear()

    # ── Questions from the web part ──────────────────────────────────────────
    def answer(self, ask):
        verb, token = ask.get("verb"), ask.get("token")
        text = lambda key, most=300: str(ask.get(key) or "")[:most]
        if verb == "login":
            return self.logins.login(text("password", 1000), text("address"))
        if verb == "watch":
            passes = [p for p in ask.get("passes") or [] if isinstance(p, str) and self.logins.may_watch(p)]
            return (
                (200, {**self.look(), "passes": passes, "busy": sorted(self.busy_with()), "errors": self.new_errors()})
                if passes
                else (401, {"error": "sign in first"})
            )
        halves = {"page": (), "terminal": (text("pass"), "terminal")}.get(verb, (text("key"),))
        if not isinstance(token, str) or not (self.logins.knows(token, *halves) if halves else self.logins.has(token)):
            return 401, {"error": "sign in first"}
        if verb in ("page", "terminal", "check"):
            return 200, {}
        if verb == "logout":
            if self.logins.logout(token, ask.get("everywhere") is True):
                return 200, {}
            return 500, {"error": "It could not be saved, so a restart of the hub would undo it. Is the disk full?"}
        if verb == "password":
            return self.logins.change(token, text("now", 1000), text("new", 1000), text("address"))
        if verb == "watch-pass":
            return 200, {"pass": self.logins.watch_pass(token)}
        if verb == "look":
            return 200, self.look()
        if verb == "door":
            return 200, self.door()
        if verb == "history":
            return 200, {"entries": [e for e in self.history() if time.time() - e["at"] < 7 * 86400]}
        if verb == "why":
            return self.why(text("app"))
        if verb == "notes":
            return self.notes(text("app"))
        if verb == "act":
            return self.act(text("app"), ask.get("action"), ask.get("version"), ask.get("copy"))
        return 404, {"error": "unknown question"}


def serve(helper):
    class Line(socketserver.BaseRequestHandler):
        def handle(self):
            self.request.settimeout(20)
            try:
                ask = read_line(self.request)
                status, answer = helper.answer(ask if isinstance(ask, dict) else {})
            except (OSError, ValueError):
                return
            except Exception as e:
                print(f"{type(e).__name__}: {e}", flush=True)
                status, answer = 500, {"error": "something went wrong"}
            try:
                self.request.settimeout(None)
                send_line(self.request, [status, answer])
            except OSError:
                pass

    class Server(socketserver.ThreadingUnixStreamServer):
        daemon_threads = True
        request_queue_size = 64

    if os.path.exists(SOCKET):
        os.unlink(SOCKET)
    server = Server(SOCKET, Line)
    os.chmod(SOCKET, int(os.environ.get("MEADOW_SOCKET_MODE", "660"), 8))
    return server


def main():
    source = {
        "docker": lambda: Docker(),
        "proxmox": lambda: Proxmox(os.environ.get("MEADOW_PROXMOX", "https://127.0.0.1:8006"), f"{DATA}/proxmox-key"),
    }
    which = os.environ.get("MEADOW_SOURCE", "")
    if which not in source:
        sys.exit("MEADOW_SOURCE has to be docker or proxmox")
    made_up = password.ensure(PASSWORD)
    if made_up:
        print(
            f"\n  The password for the hub is:  {made_up}\n  It is shown only this once. Change it with: meadow password\n",
            flush=True,
        )
    if which == "docker":
        allow_from(os.environ.get("MEADOW_ALLOW"))
    helper = Helper(source[which](), Box(DATA))
    server = serve(helper)
    threading.Thread(target=helper.watch_stops, daemon=True).start()
    threading.Thread(target=helper.watch_images, daemon=True).start()
    threading.Thread(target=helper.sweep_daily, daemon=True).start()

    def stop(*_):
        """A running update ends first: half of one would leave an app without a container."""
        threading.Thread(target=server.shutdown).start()

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    server.serve_forever()
    with helper.lock:
        helper.line.clear()
    with helper.busy:
        pass


def set_password():
    try:
        password.save(PASSWORD, sys.stdin.readline().rstrip("\n"))
    except ValueError as e:
        sys.exit(str(e))
    print("The new password is set. Everyone who was signed in has to sign in again.")


def switch(what, on):
    allowed = SWITCHES.get(os.environ.get("MEADOW_SOURCE", ""), ())
    if what not in allowed:
        sys.exit(f"This can be: {', '.join(allowed)}")
    try:
        now = read_json(ALLOW, {})
    except ValueError:
        now = {}
    if what == "errors" and os.path.exists(ERRORS):
        os.unlink(ERRORS)  # it learns anew what is usual
    write_json(ALLOW, {**now, what: on})
    print(f"{what} is {'on' if on else 'off'}")


def switches():
    lines = [(what, "on" if switched_on(what) else "off") for what in SWITCHES[os.environ["MEADOW_SOURCE"]]]
    found = Extras(EXTRAS).read()
    lines += [("wake", found["pc"]["name"])] if found["pc"] else []
    lines += [("again", ", ".join(found["jobs"]))] if found["jobs"] else []
    return "\n".join(f"{what:8} {how}" for what, how in lines)


if __name__ == "__main__":
    words = sys.argv[1:]
    if not words:
        main()
    elif words == ["password"]:
        set_password()
    elif words == ["new-password"]:
        chosen = password.make_up()
        password.save(PASSWORD, chosen)
        print(chosen)
    elif len(words) == 2 and words[0] in ("allow", "deny"):
        switch(words[1], words[0] == "allow")
    elif words == ["forget"]:
        if os.environ.get("MEADOW_SOURCE") == "docker":
            for kept in read_json(KEPT, {}):
                Docker().drop_kept(kept)
            write_json(KEPT, {})
    elif words == ["switches"]:
        print(switches())
    elif words[0] in ("wake", "again"):
        try:
            getattr(Extras(EXTRAS), words[0])(*words[1:])
        except Mistake as e:
            sys.exit(str(e))
    else:
        print(__doc__)
        sys.exit(0 if words[0] in ("-h", "--help") else 2)
