#!/usr/bin/env python3
"""The terminal through the hub: test_terminal.py <port> <password> <path of ttyd>
Needs the hub on Docker. Stands in for the terminal image with one that has an SSH server and client, so nothing on this machine is logged in to."""

import base64
import json
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "server"))
from password import terminal_pass
from visitor import Visitor, check, failed, until

PORT, PASSWORD, TTYD = int(sys.argv[1]), sys.argv[2], sys.argv[3]
IMAGE, HERE = "linuxserver/openssh-server", Path(__file__).resolve().parents[2]
NAME = f"127.0.0.1:{PORT}"


def docker(*words):
    return subprocess.run(["docker", *words], capture_output=True, text=True)


class Window:
    """One websocket, by hand."""

    def __init__(self, cookie, key, origin=f"https://{NAME}", proto="https"):
        self.link = socket.create_connection(("127.0.0.1", PORT), timeout=10)
        self.link.sendall(
            (
                f"GET /terminal/ws?pass={terminal_pass(key)} HTTP/1.1\r\nHost: {NAME}\r\nCookie: {cookie}\r\nX-Forwarded-Proto: {proto}\r\nOrigin: {origin}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                f"Sec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Protocol: tty\r\n\r\n"
            ).encode()
        )
        self.first = self.link.recv(4096).decode("latin-1")
        self.open, self.text = " 101 " in self.first.split("\r\n")[0] + " ", ""

    def send(self, data):
        mask = os.urandom(4)
        self.link.sendall(bytes([0x82, 0x80 | len(data)]) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def read(self, word, seconds=15):
        """Collect what the terminal prints until `word` shows, or it ends."""
        end = time.time() + seconds
        while word not in self.text and time.time() < end:
            self.link.settimeout(max(0.1, end - time.time()))
            try:
                data = self.link.recv(65536)
            except TimeoutError:
                break
            if not data:
                self.open = False
                break
            self.text += data.decode("utf-8", "replace")
        return word in self.text


docker("rm", "-f", "mt-ssh", "mt-terminal")
try:
    docker(
        "run",
        "-d",
        "--name",
        "mt-ssh",
        "-e",
        "PASSWORD_ACCESS=true",
        "-e",
        "USER_NAME=anna",
        "-e",
        "USER_PASSWORD=annas-login",
        IMAGE,
    )
    key = until(
        lambda: next(
            (
                line
                for line in docker("exec", "mt-ssh", "cat", "/config/ssh_host_keys/ssh_host_ed25519_key.pub").stdout.splitlines()
            ),
            None,
        ),
        30,
    )
    where = docker("inspect", "-f", "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}", "mt-ssh").stdout.strip()
    until(lambda: docker("exec", "mt-ssh", "sh", "-c", "nc -z 127.0.0.1 2222").returncode == 0, 20)

    def terminal(user, host_key):
        docker("rm", "-f", "mt-terminal")
        return docker(
            "run",
            "-d",
            "--name",
            "mt-terminal",
            "--user",
            "8090",
            "--read-only",
            "--cap-drop",
            "ALL",
            "--security-opt",
            "no-new-privileges",
            "--tmpfs",
            "/tmp:mode=1777",
            "-v",
            "meadow_terminal:/run/meadow-terminal",
            "-v",
            f"{HERE}/terminal:/opt/meadow/terminal:ro",
            "-v",
            f"{HERE}/page:/opt/meadow/page:ro",
            "-v",
            f"{TTYD}:/usr/local/bin/ttyd:ro",
            "-v",
            f"{HERE}/tests/install/passwd:/etc/passwd:ro",
            "-e",
            f"TERMINAL_USER={user}",
            "-e",
            f"TERMINAL_HOST={where}",
            "-e",
            "TERMINAL_PORT=2222",
            "-e",
            f"TERMINAL_KEY={host_key}",
            "--entrypoint",
            "/opt/meadow/terminal/run.sh",
            IMAGE,
        )

    plain = " ".join(key.split()[:2])
    me = Visitor(PORT, https=True)
    me.login(PASSWORD)
    terminal("root", plain)
    time.sleep(1.5)
    check(
        "it does not start for root",
        me.get("/api/settings")[1]["terminal"] is None
        and docker("inspect", "-f", "{{.State.ExitCode}}", "mt-terminal").stdout.strip() == "2",
        docker("logs", "mt-terminal").stderr,
    )
    terminal("anna", plain)
    check(
        "over https the hub knows its address",
        until(lambda: (me.get("/api/settings")[1]["terminal"] or "").startswith(f"https://{NAME}/terminal/?pass="), 15),
        me.get("/api/settings")[1]["terminal"],
    )
    status, page = me.get(f"/terminal/?pass={terminal_pass(me.key)}")
    check(
        "its page comes through the hub, for this hub's frames alone",
        status == 200 and "<html" in page.lower() and "frame-ancestors 'self'" in me.head["Content-Security-Policy"],
        (status, dict(me.head)),
    )
    near = Visitor(PORT)
    near.login(PASSWORD)
    check(
        "over http there is no terminal",
        near.get("/api/settings")[1]["terminal"] is None and near.get(f"/terminal/?pass={terminal_pass(near.key)}")[0] == 404,
    )
    check("without a login there is none", Visitor(PORT, https=True).get("/terminal/")[0] == 401 and not Window("", "").open)
    check("nor with the cookie alone", not Window(me.cookie, "").open)
    check("not from another page", not Window(me.cookie, me.key, origin="https://evil.example").open)
    check("not over http", not Window(me.cookie.replace("__Host-", ""), me.key, proto="http").open)

    window = Window(me.cookie, me.key)
    window.send(json.dumps({"AuthToken": "", "columns": 80, "rows": 24}).encode())
    check("it asks for the password of that login", window.open and window.read("assword"), window.first + window.text)
    window.send(b"0annas-login\n")
    window.read("$", 10)
    window.send(b"0echo I am $(id -un) $((40+2))\n")
    check("then it is that login, and not root", window.read("I am anna 42"), window.text[-400:])
    me.post("/api/door/logout", {})
    check("signing out of the hub ends it", window.read("nothing like this", 25) is False and not window.open)

    me.login(PASSWORD)
    terminal("anna", "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")
    until(lambda: me.get("/api/settings")[1]["terminal"], 15)
    window = Window(me.cookie, me.key)
    window.send(json.dumps({"AuthToken": "", "columns": 80, "rows": 24}).encode())
    check(
        "a server with another key never gets the password",
        window.read("login was closed") and "assword:" not in window.text,
        window.text[-600:],
    )
    docker("rm", "-f", "mt-terminal")
    check("switched off, it is gone", me.get("/api/settings")[1]["terminal"] is None)
finally:
    docker("rm", "-f", "-v", "mt-ssh", "mt-terminal")
print(f"\n{len(failed)} failed" if failed else "\nall good")
sys.exit(bool(failed))
