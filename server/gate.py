"""Who may come in at all, and the way through to the terminal."""

import http.client
import ipaddress
import os
import re
import select
import socket
import threading
import time
import urllib.parse
from pathlib import Path

from wire import ask

TERMINAL = os.environ.get("MEADOW_TERMINAL", "/run/meadow-terminal/terminal.sock")
TAILNET = ipaddress.ip_network("100.64.0.0/10")
PASSED_ON = ("X-Forwarded-For", "X-Real-Ip", "Cf-Connecting-Ip", "True-Client-Ip", "Forwarded")
OUTSIDE = "This hub only answers at home. It does not take visitors from the internet."
QUIET = 600  # seconds a terminal without a sound stays open
WINDOWS = threading.BoundedSemaphore(4)
TERMINAL_PAGE = (
    "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' {}; "
    "base-uri 'none'; form-action 'none'; frame-ancestors 'self'"
)


def at_home(text):
    """Is this an address of a home network, this machine or a tailnet? Anything unreadable is not."""
    try:
        address = ipaddress.ip_address(text.strip().strip('"').strip("[]").split("%")[0])
    except ValueError:
        return False
    address = getattr(address, "ipv4_mapped", None) or address
    return (
        address.is_private or address.is_loopback or address.is_link_local or address in (TAILNET if address.version == 4 else ())
    )


def named(headers):
    """Every address that a proxy says it came for."""
    for name in PASSED_ON:
        for value in headers.get_all(name) or []:
            for part in value.split(","):
                if name == "Forwarded":
                    found = re.search(r'for="?(\[[^\]]*\]|[^;:",\s]*)', part, re.I)
                    if found:
                        yield found[1]
                else:
                    yield re.sub(r"^(\d+\.\d+\.\d+\.\d+):\d+$", r"\1", part.strip())


def refuses(peer, headers):
    """Why this visitor is turned away, or None."""
    if headers.get("Tailscale-Funnel-Request") or not at_home(peer) or not all(at_home(a) for a in named(headers)):
        return OUTSIDE
    return None


def own_gateway():
    """In a container, programs on the host itself come in through this address."""
    try:
        for line in Path("/proc/net/route").read_text().splitlines()[1:]:
            words = line.split()
            if words[1] == "00000000":
                return str(ipaddress.IPv4Address(int(words[2], 16).to_bytes(4, "little")))
    except (OSError, ValueError, IndexError):
        pass
    return None


NEAR = {"127.0.0.1", "::1", own_gateway() if os.path.exists("/.dockerenv") else None}


def address(peer, headers):
    """Whose wrong passwords these are. Only a proxy on this same machine is believed when it names somebody else."""
    others = [a for a in (headers.get("X-Forwarded-For") or "").split(",") if a.strip()]
    return others[-1].strip()[:60] if peer in NEAR and others else peer


# ── The terminal ─────────────────────────────────────────────────────────────
def terminal_on():
    """Does the terminal program listen? It only runs when somebody switched it on."""
    if not Path(TERMINAL).is_socket():
        return False
    try:
        with socket.socket(socket.AF_UNIX) as there:
            there.settimeout(2)
            there.connect(TERMINAL)
            return True
    except OSError:
        return False


class Pipe(http.client.HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX)
        self.sock.settimeout(10)
        self.sock.connect(TERMINAL)


def terminal(visit, halves):
    """Hand on one question to the terminal program. The login stays here: neither the cookie nor the pass goes along."""
    host = visit.headers["Host"]
    if visit.headers.get("Upgrade", "").lower() == "websocket":
        origin = urllib.parse.urlsplit(visit.headers.get("Origin", ""))
        if origin.scheme != "https" or origin.netloc != host:
            return visit.answer(403, {"error": "wrong origin"})
        return window(visit, halves)
    pipe = Pipe("terminal")
    try:
        pipe.request(visit.command, visit.path.partition("?")[0], headers={"Host": host})
        got = pipe.getresponse()
        body = got.read()
    except (OSError, http.client.HTTPException):
        return visit.answer(502, {"error": "the terminal does not answer"})
    finally:
        pipe.close()
    return visit.answer(
        got.status,
        body,
        got.getheader("Content-Type", "text/plain"),
        [
            ("Cache-Control", "no-store"),
            ("X-Frame-Options", "SAMEORIGIN"),
            ("Content-Security-Policy", TERMINAL_PAGE.format(f"wss://{host}")),
        ],
    )


def window(visit, halves):
    """One open terminal: bytes go through both ways until either side stops, the login ends, or nothing happened for ten minutes."""
    visit.close_connection = True
    if not WINDOWS.acquire(blocking=False):
        return visit.answer(503, {"error": "too many terminals are open"})
    try:
        with socket.socket(socket.AF_UNIX) as there:
            there.settimeout(10)
            there.connect(TERMINAL)
            wanted = (
                "Upgrade",
                "Connection",
                "Origin",
                "Host",
                "Sec-WebSocket-Key",
                "Sec-WebSocket-Version",
                "Sec-WebSocket-Protocol",
                "Sec-WebSocket-Extensions",
            )
            head = [
                f"GET {visit.path.partition('?')[0]} HTTP/1.1",
                *(f"{name}: {visit.headers[name]}" for name in wanted if visit.headers.get(name)),
            ]
            there.sendall(("\r\n".join(head) + "\r\n\r\n").encode("latin-1"))
            here = visit.connection
            here.settimeout(30)
            there.settimeout(30)
            other, heard, asked = {here: there, there: here}, time.monotonic(), time.monotonic()
            while time.monotonic() - heard < QUIET:
                ready, _, _ = select.select([here, there], [], [], 5)
                for side in ready:
                    data = side.recv(65536)
                    if not data:
                        return None
                    other[side].sendall(data)
                    if side is here and len(data) > 14 or side is there:
                        heard = time.monotonic()
                if time.monotonic() - asked > 15:
                    asked = time.monotonic()
                    if ask("terminal", **halves)[0] == 401:
                        return None
    except OSError:
        return None
    finally:
        WINDOWS.release()
