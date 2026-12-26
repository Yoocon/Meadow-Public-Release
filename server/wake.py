"""Wakes a computer: the signal its network card waits for while it is off, until it answers.

  wake.py <network card> <broadcast address> <address:port where it answers>

On Docker this runs in a container of its own, for as long as it takes: the helper there has no network."""

import socket
import sys
import time

LONG, EVERY = 240, 10  # seconds it has to answer, and between two signals
PORT = 9


def is_on(answers):
    """It answers, or its system says that nobody listens on that port. Both mean that it is on."""
    host, _, port = answers.rpartition(":")
    try:
        socket.create_connection((host, int(port)), timeout=2).close()
        return True
    except ConnectionRefusedError:
        return True
    except OSError:
        return False


def signal(mac, broadcast, port=PORT):
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        s.sendto(b"\xff" * 6 + bytes.fromhex(mac.replace(":", "")) * 16, (broadcast, port))


def wake(mac, broadcast, answers, long=LONG):
    """Whether it is on by then."""
    end, sent = time.monotonic() + long, None
    while time.monotonic() < end:
        if sent is None or time.monotonic() - sent >= EVERY:
            sent = time.monotonic()
            signal(mac, broadcast)
        if is_on(answers):
            return True
        time.sleep(1)
    return False


if __name__ == "__main__":
    sys.exit(0 if wake(*sys.argv[1:]) else 1)
