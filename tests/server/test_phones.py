"""Alerts on a phone from on to off, with the real programs, a pretend server and a pretend push service"""

import hashlib
import hmac
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import password
import web_push

SERVER = Path(__file__).resolve().parents[2] / "server"
WORD = "correct horse 1"


class Push(BaseHTTPRequestHandler):
    """A push service. The last word of the address says how it answers."""

    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        name = self.path.lstrip("/")
        self.server.got.append((name, dict(self.headers), body))
        code = {"gone": 410, "busy": 503, "no": 403}.get(name, 201)
        text = b'{"reason": "BadJwtToken"}' if code == 403 else b""
        self.send_response(code)
        self.send_header("Content-Length", str(len(text)))
        self.end_headers()
        self.wfile.write(text)

    def log_message(self, *args):
        pass


class Phone:
    """What a browser does with its own keys. Written from the standard, apart from web_push.py."""

    def __init__(self, endpoint):
        from cryptography.hazmat.primitives.asymmetric import ec

        self.key, self.auth, self.endpoint = ec.generate_private_key(ec.SECP256R1()), os.urandom(16), endpoint
        self.wish = {
            "endpoint": endpoint,
            "keys": {"p256dh": web_push.b64(web_push.public(self.key)), "auth": web_push.b64(self.auth)},
        }

    def read(self, body):
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM

        mac = lambda key, text: hmac.new(key, text, hashlib.sha256).digest()
        salt, theirs, sealed = body[:16], body[21:86], body[86:]
        shared = self.key.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), theirs))
        secret = mac(mac(self.auth, shared), b"WebPush: info\0" + web_push.public(self.key) + theirs + b"\1")
        first = mac(salt, secret)
        text = AESGCM(mac(first, b"Content-Encoding: aes128gcm\0\1")[:16]).decrypt(
            mac(first, b"Content-Encoding: nonce\0\1")[:12], sealed, None
        )
        return json.loads(text[:-1])


@unittest.skipUnless(web_push.READY, "the package cryptography is missing")
class Alerts(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.at = Path(folder.name)
        self.push = HTTPServer(("127.0.0.1", 0), Push)
        self.push.got = []
        threading.Thread(target=self.push.serve_forever, daemon=True).start()
        self.addCleanup(self.push.server_close)
        self.addCleanup(self.push.shutdown)
        self.service = f"127.0.0.1:{self.push.server_port}"
        with socket.socket() as free:
            free.bind(("127.0.0.1", 0))
            self.port = free.getsockname()[1]
        self.env = {
            **os.environ,
            "PYTHONDONTWRITEBYTECODE": "1",
            "MEADOW_SOCKET": f"{self.at}/helper.sock",
            "MEADOW_LISTEN": f"127.0.0.1:{self.port}",
            "MEADOW_ALERTS": "on",
            "MEADOW_PUSH_SERVICES": self.service,
            "MEADOW_SOURCE": "docker",
        }
        for name in ("web", "helper"):
            (self.at / name).mkdir()
        password.save(str(self.at / "helper/password.json"), WORD)
        self.programs = {}
        for name in ("helper", "web"):
            self.start(name)
        self.addCleanup(lambda: [self.end(name) for name in self.programs])

    def start(self, name):
        self.programs[name] = subprocess.Popen(
            [sys.executable, SERVER / f"{name}.py"],
            env={**self.env, "MEADOW_DATA": str(self.at / name)},
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        end = time.time() + 10
        while time.time() < end:
            if (self.at / "helper.sock").exists() if name == "helper" else self.ask("/health")[0] == 200:
                return
            time.sleep(0.05)
        self.fail(f"{name} does not start")

    def end(self, name):
        self.programs[name].terminate()
        self.programs[name].wait()

    def ask(self, path, body=None, login=("", "")):
        head = {
            "Cookie": login[0],
            "X-Meadow-Key": login[1],
            "Origin": f"http://127.0.0.1:{self.port}",
            "Content-Type": "application/json",
        }
        question = urllib.request.Request(
            f"http://127.0.0.1:{self.port}{path}", json.dumps(body).encode() if body is not None else None, head
        )
        try:
            with urllib.request.urlopen(question, timeout=10) as answer:
                self.cookie = (answer.headers["Set-Cookie"] or "").split(";")[0]
                return answer.status, json.loads(answer.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())
        except OSError:
            return 0, {}

    def login(self):
        status, answer = self.ask("/api/door/login", {"password": WORD})
        self.assertEqual(status, 200)
        return self.cookie, answer["key"]

    def phones(self):
        return [p["endpoint"].rsplit("/")[-1] for p in json.loads((self.at / "web/alerts/phones.json").read_text())]

    def test_from_on_to_off(self):
        mine, phone = self.login(), Phone(f"http://{self.service}/mine")
        ask = lambda path, body=None: self.ask(path, body, mine)
        self.assertEqual(self.ask("/api/alerts", {"add": phone.wish})[0], 401, "only after signing in")
        key = ask("/api/alerts")[1]["key"]
        self.assertEqual(ask("/api/alerts", {"test": phone.endpoint})[0], 404)
        for bad in (
            {**phone.wish, "endpoint": "https://10.0.0.1/x"},
            {**phone.wish, "endpoint": "https://web.push.apple.com.evil.example/x"},
            {**phone.wish, "keys": {}},
            "x",
            None,
        ):
            self.assertEqual(ask("/api/alerts", {"add": bad})[0], 400, bad)
        for _ in range(2):
            self.assertEqual(ask("/api/alerts", {"add": phone.wish}), (200, {}))
        self.assertEqual(self.phones(), ["mine"], "twice is one phone")
        self.assertEqual(ask("/api/alerts", {"test": phone.endpoint}), (200, {}))
        [(_, head, body)] = self.push.got
        self.assertEqual(phone.read(body)["title"], "It works")
        self.assertIn(f"k={key}", head["Authorization"])
        for file in (self.at / "web/alerts").iterdir():
            self.assertEqual(file.stat().st_mode & 0o777, 0o600, file)
        self.end("web")
        self.start("web")
        self.assertEqual(ask("/api/alerts")[1]["key"], key, "the same key after a restart")
        self.assertEqual(ask("/api/alerts", {"test": phone.endpoint})[0], 200, "and the same phones")
        self.assertEqual(ask("/api/alerts", {"remove": phone.endpoint})[0], 200)
        self.assertEqual(ask("/api/alerts", {"test": phone.endpoint})[0], 404)

    def test_a_push_service_that_says_no(self):
        mine = self.login()
        for name, words in (("gone", "off and on again"), ("busy", "can't be reached"), ("no", "403 BadJwtToken")):
            phone = Phone(f"http://{self.service}/{name}")
            self.ask("/api/alerts", {"add": phone.wish}, mine)
            status, answer = self.ask("/api/alerts", {"test": phone.endpoint}, mine)
            self.assertEqual(status, 502)
            self.assertIn(words, answer["error"])
        self.assertEqual(self.phones(), ["busy", "no"], "who took it back is off the list")

    def test_the_web_part_keeps_nothing_that_opens_the_hub(self):
        mine = self.login()
        self.ask("/api/alerts", {"add": Phone(f"http://{self.service}/mine").wish}, mine)
        [kept] = json.loads((self.at / "web/alerts/phones.json").read_text())
        for half in (mine[0].partition("=")[2], mine[1]):
            self.assertNotIn(half, json.dumps(kept))
        self.assertEqual(self.ask("/api/status", login=(f"meadow={kept['pass']}", kept["pass"]))[0], 401)
