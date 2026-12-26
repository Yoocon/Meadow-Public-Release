"""How the web part and the helper talk: one line of JSON there, one line of JSON back, over a socket file that only they can reach."""

import json
import os
import socket

SOCKET = os.environ.get("MEADOW_SOCKET", "/run/meadow/helper.sock")
LONGEST = 1 << 21


def read_line(connection):
    data = b""
    while not data.endswith(b"\n"):
        piece = connection.recv(65536)
        if not piece or len(data) > LONGEST:
            raise ConnectionError("the line broke off")
        data += piece
    return json.loads(data)


def send_line(connection, value):
    connection.sendall(json.dumps(value).encode() + b"\n")


def ask(verb, wait=20, **words):
    """(status, answer) from the helper. A helper that is away is an ordinary answer, not a crash."""
    try:
        with socket.socket(socket.AF_UNIX) as connection:
            connection.settimeout(wait)
            connection.connect(SOCKET)
            send_line(connection, {"verb": verb, **words})
            status, answer = read_line(connection)
            return status, answer
    except (OSError, ValueError):
        return 502, {"error": "the server part does not answer"}
