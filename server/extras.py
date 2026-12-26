"""Two things that somebody sets up by hand: a computer to wake, and regular jobs that may run again.

    {"pc": {"name", "mac", "answers", "broadcast"}, "jobs": {"nightly-backup": "Nightly backup"}}

The command "meadow" writes the file. As long as it isn't there, the page shows neither."""

import ipaddress
import re

from files import read_json, write_json

PC = "pc/1"  # what the computer is called in the list of things
EVERYWHERE = "255.255.255.255"
JOB = "job/"  # and what stands before the name of a job


class Mistake(Exception):
    """A sentence for the person who typed it."""


def at_home(text):
    try:
        address = ipaddress.IPv4Address(text)
    except ValueError:
        return False
    return address.is_private and not address.is_loopback


def title(text, otherwise):
    text = re.sub(r"[\x00-\x1f\x7f]", "", text).strip() or otherwise
    if len(text) > 40:
        raise Mistake("The name is too long.")
    return text


def a_pc(name, mac, answers, broadcast=EVERYWHERE):
    if not re.fullmatch(r"[0-9a-fA-F]{2}([:-][0-9a-fA-F]{2}){5}", mac):
        raise Mistake("That is not the address of a network card. It looks like aa:bb:cc:dd:ee:ff")
    host, _, port = answers.rpartition(":")
    if not at_home(host) or not port.isdecimal() or not 0 < int(port) < 65536:
        raise Mistake("Say where it answers while it is on, with a port, like 192.168.1.50:445")
    if broadcast != EVERYWHERE and not at_home(broadcast):
        raise Mistake("That is not an address of a home network.")
    return {"name": title(name, "Computer"), "mac": mac.lower().replace("-", ":"), "answers": answers, "broadcast": broadcast}


class Extras:
    def __init__(self, path):
        self.path = path

    def read(self):
        """{"pc": ... or None, "jobs": {...}}. What does not look right is left out."""
        try:
            found = read_json(self.path, {})
            jobs = {k: v for k, v in found.get("jobs", {}).items() if self.is_name(k) and isinstance(v, str)}
            return {"pc": a_pc(**found["pc"]) if found.get("pc") else None, "jobs": jobs}
        except (OSError, ValueError, AttributeError, TypeError, Mistake):
            return {"pc": None, "jobs": {}}

    @staticmethod
    def is_name(text):
        return bool(re.fullmatch(r"[A-Za-z0-9][\w.@-]{0,99}", text))

    def wake(self, *words):
        """on <name> <network card> <address:port> [broadcast], or off."""
        if words[:1] == ("on",) and len(words) in (4, 5):
            write_json(self.path, {**self.read(), "pc": a_pc(*words[1:])})
        elif words == ("off",):
            write_json(self.path, {**self.read(), "pc": None})
        else:
            raise Mistake("meadow wake on <name> <network card> <address:port>, or meadow wake off")

    def again(self, *words):
        """add <name> [title], or remove <name>."""
        now = self.read()
        if words[:1] == ("add",) and len(words) in (2, 3) and self.is_name(words[1]):
            name = words[1]
            write_json(self.path, {**now, "jobs": {**now["jobs"], name: title("".join(words[2:]), name)}})
        elif words[:1] == ("remove",) and len(words) == 2:
            write_json(self.path, {**now, "jobs": {k: v for k, v in now["jobs"].items() if k != words[1]}})
        else:
            raise Mistake("meadow again add <name> [title], or meadow again remove <name>")
