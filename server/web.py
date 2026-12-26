#!/usr/bin/env python3
"""The web part of the hub. It shows the login, then the page, and has no power over the server: every question about
the server goes to the helper together with the login of the person who asks.

  GET  /                      the login, or the page for somebody who is signed in
  GET  /api/found             what there is on this server           (see docs/API.md)
  POST /api/picks             {"pick": {...}} or {"drop": source}   puts a creature on the map, or takes it away
  GET  /api/settings, status, door, history, why                    what the page shows
  GET  /api/notes?app=        what is new in an app that has an update, from its makers. Only after "meadow allow notes"
  POST /api/door/login        {"password"}
  POST /api/door/act          {"app", "action", "version", "copy"}  passed on to the helper, which decides. "leave" takes an update out of the line
  POST /api/door/password     {"now", "password"}               ends every other login
  POST /api/door/logout       {"everywhere": true} ends all of them
  GET  /api/alerts            the public key for alerts on a phone, when they are switched on
  POST /api/alerts            {"add": subscription}, {"remove": endpoint} or {"test": endpoint}
  GET  /terminal/             the terminal, when it is switched on and the page came over https

Visitors with an address on the internet are turned away, also when a proxy or a tunnel brings them in.
"""

import json
import mimetypes
import os
import re
import signal
import socket
import sys
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import gate
import phone_alerts
from hub import Hub
from password import terminal_pass
from picks import Refused
from release_notes import Notes, Trouble
from wire import ask

LISTEN = os.environ.get("MEADOW_LISTEN", "0.0.0.0:8090")
PAGE = Path(os.environ.get("MEADOW_PAGE", Path(__file__).parent.parent / "page")).resolve()
LOGIN = Path(__file__).resolve().parent / "login"
DATA = Path(os.environ.get("MEADOW_DATA", "/var/lib/meadow"))

LONG = 400 * 86400  # the longest a browser keeps a cookie. The helper knows when a login is over
FILE_TYPES = {".html", ".css", ".js", ".json", ".webp", ".png", ".txt", ".webmanifest"}
OPEN_TO_ALL = {
    "fonts.css": PAGE,
    "icon.png": PAGE,
    "meadow.webmanifest": PAGE,
    "login.css": LOGIN,
    "login.js": LOGIN,
}  # what the login itself needs
HEADERS = {
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; "
    "manifest-src 'self'; worker-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Frame-Options": "DENY",
}


class Visit(BaseHTTPRequestHandler):
    timeout = 20
    protocol_version = "HTTP/1.1"
    server_version, sys_version = "meadow", ""
    hub = None
    notes = Notes()
    phones = None  # phone_alerts.Phones, while alerts are switched on

    # ── Who is there? ────────────────────────────────────────────────────────
    def parse_request(self):
        if not super().parse_request():
            return False
        why = gate.refuses(self.client_address[0], self.headers)
        if why:
            self.close_connection = True
            self.answer(403, {"error": why})
            return False
        if self.headers.get("Transfer-Encoding") or (self.command != "POST" and self.headers.get("Content-Length", "0") != "0"):
            self.close_connection = True  # nobody reads that body, and it must not pass for the next question
        return True

    @property
    def https(self):
        return self.headers.get("X-Forwarded-Proto", "").split(",")[0].strip() == "https"

    @property
    def cookie_name(self):
        return "__Host-meadow" if self.https else "meadow"

    @property
    def token(self):
        """The half of the login that is in the cookie. Other programs on this server set cookies here too, so only this one is read."""
        for piece in self.headers.get("Cookie", "").split(";"):
            name, _, value = piece.strip().partition("=")
            if name == self.cookie_name:
                return value
        return ""

    @property
    def login(self):
        """Both halves, as the helper wants them. The page sends its half along with every question."""
        return {"token": self.token, "key": self.headers.get("X-Meadow-Key", "")}

    def cookie(self, value, age):
        return [
            (
                "Set-Cookie",
                f"{self.cookie_name}={value}; Path=/; Max-Age={age}; HttpOnly; SameSite=Strict{'; Secure' if self.https else ''}",
            )
        ]

    def host(self):
        """The name this visitor typed, without the port. Only a plain one is put into links."""
        try:
            name = urllib.parse.urlsplit(f"//{self.headers.get('Host', '')}").hostname or ""
        except ValueError:
            return ""
        return f"[{name}]" if ":" in name else name if re.fullmatch(r"[a-z0-9.-]{1,253}", name) else ""

    def terminal(self):
        """Its address, with the pass of this login in it, or None while it is off or the connection is not private."""
        host = self.headers.get("Host", "")
        return (
            f"https://{host}/terminal/?pass={terminal_pass(self.login['key'])}"
            if self.https and gate.terminal_on() and re.fullmatch(r"[A-Za-z0-9.:\[\]-]{1,260}", host)
            else None
        )

    # ── Answers ──────────────────────────────────────────────────────────────
    def answer(self, code, body, kind="application/json", extra=()):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        for name, value in {
            **HEADERS,
            "Content-Type": kind,
            "Content-Length": str(len(data)),
            **({"Cache-Control": "no-store"} if kind == "application/json" else {}),
            **dict(extra),
        }.items():
            self.send_header(name, value)
        if self.close_connection:
            self.send_header("Connection", "close")
        self.end_headers()
        if self.command != "HEAD" and code != 304:
            self.wfile.write(data)

    def file(self, folder, name, keep=None):
        target = (folder / name).resolve() if "\0" not in name else folder
        if folder not in target.parents or target.suffix not in FILE_TYPES or not target.is_file():
            return self.answer(404, {"error": "not found"})
        kind = {".webp": "image/webp", ".js": "text/javascript", ".webmanifest": "application/manifest+json"}.get(
            target.suffix
        ) or mimetypes.types_map.get(target.suffix, "application/octet-stream")
        about = target.stat()
        tag = f'"{about.st_mtime_ns:x}-{about.st_size:x}"'  # the phone keeps the file and only asks whether it is still this one
        head = [
            ("Cache-Control", keep or ("private, max-age=604800" if target.suffix in (".webp", ".png") else "private, no-cache")),
            ("ETag", tag),
        ]
        kind += "; charset=utf-8" if kind.startswith("text/") else ""
        if not keep and self.headers.get("If-None-Match") == tag:
            return self.answer(304, b"", kind, head)
        return self.answer(200, target.read_bytes(), kind, head)

    # ── Routes ───────────────────────────────────────────────────────────────
    def do_GET(self):
        path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        name = path.lstrip("/")
        if name == "health":  # for the installer: both parts run and talk to each other. Says nothing else
            well = ask("check", wait=5)[0] == 401
            return self.answer(200 if well else 503, {"ok": well})
        if name in OPEN_TO_ALL:
            return self.file(OPEN_TO_ALL[name], name)
        if path.startswith("/api/"):
            return self.api(path) if self.signed_in("check", **self.login) else None
        if path.startswith("/terminal/"):
            half = {"token": self.token, "pass": self.asked("pass")}
            if path != "/terminal/token" and not self.signed_in("terminal", **half):  # ttyd's page asks for that one by itself
                return None
            if not self.terminal():
                return self.answer(404, {"error": "the terminal is off, or this page did not come over https"})
            return gate.terminal(self, half)
        if not name and ask("page", token=self.token)[0] == 401:
            return self.file(LOGIN, "login.html", keep="no-store")
        return self.file(PAGE, name or "app.html") if self.signed_in("page", token=self.token) else None

    do_HEAD = do_GET

    def asked(self, name):
        return urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get(name, [""])[0]

    def signed_in(self, verb, **halves):
        """Whether the helper knows this login. If not, the answer went out, and it ends the cookie, so that the page shows the login again."""
        status = ask(verb, **halves)[0] if halves["token"] else 401
        if status == 401:
            self.answer(401, {"error": "sign in first"}, extra=self.cookie("", 0) if verb == "check" else ())
        elif status != 200:
            self.answer(status, {"error": "the server part does not answer"})
        return status == 200

    def api(self, path):
        try:
            if path == "/api/status":
                return self.answer(200, self.hub.status(self.login, self.terminal()))
            if path == "/api/settings":
                return self.answer(200, self.hub.settings(self.login, self.host(), self.terminal()))
            if path == "/api/found":
                return self.answer(200, self.hub.found(self.login))
            if path == "/api/door":
                return self.answer(*ask("door", **self.login))
            if path == "/api/history":
                return self.answer(*ask("history", **self.login))
            if path == "/api/alerts" and self.phones:
                return self.answer(200, {"key": self.phones.sender.public})
            if path == "/api/why":
                return self.answer(*ask("why", wait=45, **self.login, app=self.asked("app")))
            if path == "/api/notes":
                status, about = ask("notes", **self.login, app=self.asked("app"))
                return self.answer(status, self.notes.of(**about) if status == 200 else about)
            return self.answer(404, {"error": "not found"})
        except Trouble as e:
            return self.answer(502, {"error": str(e)})
        except PermissionError:
            return self.answer(401, {"error": "sign in first"})
        except ConnectionError:
            return self.answer(502, {"error": "the server part does not answer"})
        except OSError:
            raise
        except Exception as e:  # odd numbers: the page says "no data" instead of losing the line
            print(f"{path}: {type(e).__name__}: {e}", flush=True)
            return self.answer(503, {"error": "no data right now"})

    def body(self):
        """The JSON object somebody sent from this very page, or None after the refusal went out."""
        origin = urllib.parse.urlsplit(self.headers.get("Origin", ""))
        self.close_connection = True  # until the whole body has been read
        if not origin.netloc or origin.netloc != self.headers.get("Host"):
            return self.answer(403, {"error": "wrong origin"})
        if not self.headers.get("Content-Type", "").startswith("application/json"):
            return self.answer(415, {"error": "JSON only"})
        try:
            size = int(self.headers.get("Content-Length", "-1"))
            if not 0 <= size <= 4096:
                return self.answer(413, {"error": "too large"})
            found = json.loads(self.rfile.read(size) or b"{}")
        except ValueError:
            return self.answer(400, {"error": "bad request"})
        if not isinstance(found, dict):
            return self.answer(400, {"error": "bad request"})
        self.close_connection = False
        return found

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        body = self.body()
        if body is None:
            return None
        who = gate.address(self.client_address[0], self.headers)
        if path == "/api/door/login":
            status, answer = ask("login", password=str(body.get("password", "")), address=who)
            if status != 200:
                return self.answer(status, {"error": answer.get("error", "login failed")})
            return self.answer(200, {"key": answer["key"]}, extra=self.cookie(answer["token"], LONG))
        if not self.signed_in("check", **self.login):
            return None
        if path == "/api/door/logout":
            status, answer = ask("logout", **self.login, everywhere=body.get("everywhere") is True)
            return self.answer(status, answer, extra=self.cookie("", 0) if status == 200 else ())
        if path == "/api/door/password":
            return self.answer(
                *ask("password", **self.login, now=str(body.get("now", "")), new=str(body.get("password", "")), address=who)
            )
        if path == "/api/alerts" and self.phones:
            return self.alerts(body)
        if path == "/api/door/act":
            return self.answer(
                *ask("act", **self.login, **{k: body[k] for k in ("app", "action", "version", "copy") if k in body})
            )
        if path == "/api/picks":
            return self.choose(body)
        return self.answer(404, {"error": "not found"})

    def alerts(self, body):
        """Turns alerts on or off for the phone that asks, or sends it a test."""
        try:
            if "add" in body:
                status, answer = ask("watch-pass", **self.login)
                if status != 200:
                    return self.answer(status, answer)
                if not self.phones.add(body["add"], answer["pass"]):
                    return self.answer(400, {"error": "This browser's push service is not one that the hub knows."})
                return self.answer(200, {})
            if "remove" in body:
                self.phones.keep(lambda p: p["endpoint"] != body["remove"])
                return self.answer(200, {})
        except OSError:
            return self.answer(500, {"error": "It could not be saved. Is the disk full?"})
        endpoint = body.get("test")
        if not self.phones.has(endpoint):
            return self.answer(404, {"error": "This device is not on the list. Turn alerts off and on again."})
        how = self.phones.send(
            {"title": "It works", "body": "Alerts from your server show up like this.", "app": None, "tag": "test"}, endpoint
        )[endpoint]
        if how == "sent":
            return self.answer(200, {})
        why = {
            "gone": "This device takes no alerts any more. Turn them off and on again.",
            "later": "The push service can't be reached right now. Try again.",
        }
        return self.answer(502, {"error": why.get(how, f"The push service did not take it: {how}")})

    def choose(self, body):
        try:
            if "pick" in body:
                self.hub.picks.pick(body["pick"], list(self.hub.view(self.login).lines.values()))
            elif "drop" in body:
                self.hub.picks.drop(body["drop"])
            else:
                return self.answer(400, {"error": "Choose something first."})
        except Refused as e:
            return self.answer(400, {"error": str(e)})
        except PermissionError:
            return self.answer(401, {"error": "sign in first"})
        except ConnectionError:
            return self.answer(502, {"error": "the server part does not answer"})
        return self.api("/api/settings")

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    daemon_threads = True
    address_family = socket.AF_INET

    def handle_error(self, request, client_address):
        """A visitor who hangs up is nothing to write about."""
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):
            super().handle_error(request, client_address)


def main():
    if len(sys.argv) > 1:
        print(__doc__)
        sys.exit(0 if sys.argv[1] in ("-h", "--help") else 2)
    signal.signal(signal.SIGTERM, lambda *_: os._exit(0))  # nothing here has to be finished first
    Visit.hub = Hub(DATA / "settings.json")
    Visit.phones = phone_alerts.start(DATA / "alerts", Visit.hub.trouble)
    host, port = LISTEN.rsplit(":", 1)
    Server((host, int(port)), Visit).serve_forever()


if __name__ == "__main__":
    main()
