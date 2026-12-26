"""A visitor for the tests: one browser with one cookie, and a small way to say what must be true."""

import http.client
import json
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "server"))
from password import terminal_pass

failed = []


def check(what, ok, seen=""):
    print(f"{'ok    ' if ok else 'FAILED'} {what}{'' if ok else f'   saw: {str(seen)[:300]}'}", flush=True)
    if not ok:
        failed.append(what)


def until(test, seconds=60):
    end = time.time() + seconds
    while time.time() < end:
        found = test()
        if found:
            return found
        time.sleep(0.5)
    return test()


class Visitor:
    def __init__(self, port, host="127.0.0.1", https=False):
        self.port, self.host, self.https = port, host, https
        self.cookie = self.key = ""  # the two halves of a login

    def ask(self, method, path, body=None, headers=()):
        link = http.client.HTTPConnection(self.host, self.port, timeout=60)
        name = f"{self.host}:{self.port}"
        head = {
            "Host": name,
            **({"Cookie": self.cookie} if self.cookie else {}),
            **({"X-Meadow-Key": self.key} if self.key else {}),
            **({"X-Forwarded-Proto": "https"} if self.https else {}),
        }
        if method == "POST":
            head |= {"Origin": f"http://{name}", "Content-Type": "application/json"}
        head |= dict(headers)
        link.request(
            method,
            path,
            json.dumps(body).encode() if body is not None else None,
            {k: v for k, v in head.items() if v is not None},
        )
        answer = link.getresponse()
        self.head, text = answer.headers, answer.read()
        if answer.getheader("Set-Cookie"):
            self.cookie = answer.getheader("Set-Cookie").split(";")[0]
        link.close()
        try:
            return answer.status, json.loads(text)
        except ValueError:
            return answer.status, text.decode("utf-8", "replace")

    def get(self, path, **more):
        return self.ask("GET", path, **more)

    def post(self, path, body, **more):
        return self.ask("POST", path, body, **more)

    def login(self, password):
        status, answer = self.post("/api/door/login", {"password": password})
        self.key = answer.get("key", "")
        return status, answer

    def act(self, app, action, **more):
        """Press a button and wait for the end of its job."""
        status, answer = self.post("/api/door/act", {"app": app, "action": action, **more})
        if status != 202:
            return status, answer
        job = lambda: self.get("/api/door")[1].get("jobs", {}).get(app, {})
        until(lambda: job().get("state") != "running", 240)
        return status, job()


class Computer:
    """One in the home network that can be asleep: one more address of this machine in Docker's own network, that comes and goes."""

    address, card = "172.17.0.250", "02:00:00:00:00:09"

    def __init__(self):
        self.asleep()

    def _ip(self, what):
        ip = ["ip", "address", what, f"{self.address}/32", "dev", "docker0"]
        subprocess.run(
            ["docker", "run", "--rm", "--network", "host", "--cap-add", "NET_ADMIN", "python:3.13-alpine", *ip],
            capture_output=True,
        )

    def awake(self):
        self._ip("add")

    def asleep(self):
        self._ip("del")


def common(port, password, host="127.0.0.1"):
    """What must hold on every kind of server, before anything is switched on."""
    nobody = Visitor(port, host)
    status, page = nobody.get("/")
    check(
        "without a login the first page is only the login", status == 200 and "Sign in" in page and "js/main.js" not in page, page
    )
    for path in (
        "/app.html",
        "/js/ui.js",
        "/ranch/hub-stage.js",
        "/api/found",
        "/api/settings",
        "/api/status",
        "/api/door",
        "/api/history",
        "/api/alerts",
        "/api/why?app=x",
        "/terminal/",
        "/api/nothing",
    ):
        status, body = nobody.get(path)
        check(f"without a login {path} says nothing", status == 401 and body == {"error": "sign in first"}, (status, body))
    for path, body in (
        ("/api/picks", {"drop": "x"}),
        ("/api/door/act", {"app": "x", "action": "restart"}),
        ("/api/door/password", {"now": "x", "password": "y" * 12}),
        ("/api/alerts", {"test": "x"}),
    ):
        check(f"without a login {path} does nothing", nobody.post(path, body)[0] == 401)
    for path in ("/../server/web.py", "/%2e%2e/server/web.py", "/login.html/../../server/web.py"):
        check(f"no way out of the folder: {path}", nobody.get(path)[0] in (401, 404))
    for name, value in (
        ("X-Forwarded-For", "8.8.8.8"),
        ("X-Forwarded-For", "192.168.1.5, 8.8.8.8"),
        ("Cf-Connecting-Ip", "2606:4700::1"),
        ("Tailscale-Funnel-Request", "?1"),
        ("Forwarded", 'for="[2606:4700::1]:80"'),
        ("X-Real-Ip", "nonsense"),
    ):
        check(f"a visitor from the internet is turned away: {name} {value}", nobody.get("/", headers={name: value})[0] == 403)
    check(
        "a visitor at home behind a proxy gets the login", nobody.get("/", headers={"X-Forwarded-For": "192.168.1.5"})[0] == 200
    )
    check(
        "a login from another page is refused",
        nobody.post("/api/door/login", {"password": password}, headers={"Origin": "http://evil.example"})[0] == 403,
    )

    me = Visitor(port, host)
    check("a wrong password is refused", me.login("not the password")[0] == 401 and not me.cookie)
    status, _ = me.login(password)
    check(
        "the right password opens it",
        status == 200
        and me.cookie.startswith("meadow=")
        and "HttpOnly" in me.head["Set-Cookie"]
        and "SameSite=Strict" in me.head["Set-Cookie"],
        me.head,
    )
    check("then the page comes", "js/main.js" in me.get("/")[1])
    thief = Visitor(port, host)
    thief.login(password)
    other_half, thief.key = thief.key, ""
    thief.cookie = me.cookie
    check("the cookie alone, which other programs on this server can see, opens nothing", thief.get("/api/door")[0] == 401)
    check("and it does nothing", thief.post("/api/picks", {"drop": "x"})[0] == 401 and me.get("/api/door")[0] == 200)
    thief.cookie, thief.key = me.cookie, other_half
    check("nor does the other half of another login", thief.get("/api/door")[0] == 401)
    odd = {"Cookie": f'prefs={{"a":1}}; {me.cookie}'}
    check("a strange cookie of another program does no harm", me.get("/api/door", headers=odd)[0] == 200)
    other = Visitor(port, host)
    other.login(password)
    check(
        "the password can't be changed without it",
        me.post("/api/door/password", {"now": "not the password", "password": password + "x"})[0] == 403,
    )
    check(
        "a new password is set from the page",
        me.post("/api/door/password", {"now": password, "password": password + "x"})[0] == 200
        and me.get("/api/status")[0] == 200,
    )
    check("and ends every other login", other.get("/api/status")[0] == 401 and other.login(password)[0] == 401)
    me.post("/api/door/password", {"now": password + "x", "password": password})
    other.login(password)
    me.post("/api/door/logout", {"everywhere": True})
    check("signing out everywhere ends all of them", [v.get("/api/status")[0] for v in (me, other)] == [401, 401])
    me.login(password)
    secure = Visitor(port, host, https=True)
    secure.login(password)
    check(
        "over https the cookie is for https alone",
        secure.cookie.startswith("__Host-meadow=") and "Secure" in secure.head["Set-Cookie"],
        secure.head["Set-Cookie"],
    )
    secure.post("/api/door/logout", {})
    check("signing out ends the login", secure.get("/api/status")[0] == 401)
    check("the map starts empty", me.get("/api/settings")[1]["apps"] == [])
    check("alerts are off", me.get("/api/alerts")[0] == 404 and me.post("/api/alerts", {"test": "x"})[0] == 404)
    check(
        "the terminal is off",
        me.get("/api/settings")[1]["terminal"] is None and me.get(f"/terminal/?pass={terminal_pass(me.key)}")[0] == 404,
    )
    return me
