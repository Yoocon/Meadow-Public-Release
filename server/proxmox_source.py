"""Proxmox: its containers, VMs, storage and nodes, through its own API and with a key that can only read.

The right to restart is given to that key by "meadow allow restart" and taken back by "meadow deny restart", so
Proxmox itself refuses everything else, whatever this program asks for.
"""

import hashlib
import ipaddress
import json
import re
import socket
import ssl
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from sweep import READ
from wake import wake

NOT_ITS_OWN = re.compile(r"^(lo|docker|br-|veth|tailscale|wg|tun|virbr|cni|flannel)")
ADDRESSES_FRESH = 300


SAYS_WHICH = re.compile(r"starting new backup job: (.*)")
TO_STORAGE = re.compile(r"--storage (\S+)|storage '([^']+)'")
UPDATES = "/run/meadow-update.sock"  # and there, while "meadow allow update" is on (proxmox/update.py)
AGAIN = "/run/meadow-again.sock"  # systemd listens there, once a job was set up (proxmox/again.sh)


COPY = "First comes a backup of the whole container, on {}. It stays there."
BACK = " If the update fails, the container is put back as it was, without what the app saved in between."


class ProxmoxError(Exception):
    pass


def first_address(found):
    """The first plain IPv4 address in the list, without the ones that only mean the machine itself."""
    for text in found:
        try:
            address = ipaddress.IPv4Address(str(text).split("/")[0])
        except ValueError:
            continue
        if not (address.is_loopback or address.is_link_local or address.is_unspecified):
            return str(address)
    return None


class Proxmox:
    kind = "proxmox"
    updates = "lxc/"  # what can be updated has a source that starts like this

    def __init__(self, address, token_file, arp="/proc/net/arp"):
        self.address, self.token_file, self.arp = address.rstrip("/"), token_file, Path(arp)
        host = urllib.parse.urlparse(self.address).hostname
        self.trust = None
        if self.address.startswith("https:"):
            self.trust = ssl.create_default_context()
            if host in (
                "127.0.0.1",
                "localhost",
            ):  # the same machine: nobody stands in between, and the certificate names another address
                self.trust.check_hostname, self.trust.verify_mode = False, ssl.CERT_NONE
        self.addresses, self.pool = {}, ThreadPoolExecutor(8)
        self.backups = {}  # {task: which backup job it was}

    def call(self, method, path, wait=10):
        token = Path(self.token_file).read_text().strip()
        ask = urllib.request.Request(
            f"{self.address}/api2/json{path}",
            method=method,
            headers={"Authorization": f"PVEAPIToken={token}"},
            data=b"" if method == "POST" else None,
        )
        opener = urllib.request.build_opener(
            urllib.request.ProxyHandler({}), *([urllib.request.HTTPSHandler(context=self.trust)] if self.trust else [])
        )
        try:
            with opener.open(ask, timeout=wait) as answer:
                return json.load(answer)["data"]
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                raise ProxmoxError("Proxmox does not allow this") from e
            raise ProxmoxError(f"Proxmox says {e.code}") from e
        except (OSError, ValueError, KeyError) as e:
            raise ProxmoxError("Proxmox does not answer") from e

    # ── Looking ──────────────────────────────────────────────────────────────
    def rows(self):
        return [r for r in self.call("GET", "/cluster/resources") if not r.get("template")]

    def states(self):
        """{source: does it run}. Quicker than look()."""
        return {
            r["id"]: r.get("status") == "running"
            for r in self.rows()
            if r["type"] in ("lxc", "qemu") and r.get("status") not in (None, "unknown")
        }

    def look(self):
        rows = self.rows()
        guests = [r for r in rows if r["type"] in ("lxc", "qemu")]
        addresses = dict(zip((g["id"] for g in guests), self.pool.map(self.where, guests)))
        share = lambda row, part: row[part] / row[f"max{part}"] if row.get(f"max{part}") and part in row else None
        out = []
        for row in rows:
            kind = row["type"]
            if kind not in ("lxc", "qemu", "node", "storage"):
                continue
            on = row.get("status") in ("running", "online", "available")
            thing = {
                "source": row["id"],
                "kind": kind,
                "name": row.get("name") or row.get("storage") or row.get("node", ""),
                "up": on if row.get("status") not in (None, "unknown") else None,
                "state": "on" if on else "off",
                "cpu": row.get("cpu") if on else None,
                "mem": share(row, "mem") if on else None,
                "disk": share(row, "disk"),
                "uptime": row.get("uptime"),
                "ports": [],
            }
            if kind in ("lxc", "qemu"):
                thing |= {
                    "number": row["vmid"],
                    "address": addresses[row["id"]],
                    "tags": [t for t in re.split(r"[;, ]", row.get("tags") or "") if t],
                }
            if kind == "qemu" and not thing["disk"]:
                thing["disk"] = None  # Proxmox does not know how full a VM is, and says 0
            out.append(thing)
        return out

    def where(self, guest):
        """Its own address, kept for a few minutes. None when it is off or doesn't say."""
        if guest.get("status") != "running":
            return None
        at, known = self.addresses.get(guest["id"], (0, None))
        if time.monotonic() - at < ADDRESSES_FRESH and at:
            return known
        base = f"/nodes/{guest['node']}/{guest['type']}/{guest['vmid']}"
        found = self.from_container(base) if guest["type"] == "lxc" else self.from_agent(base)
        found = found or self.from_neighbours(base)
        self.addresses[guest["id"]] = (time.monotonic(), found)
        return found

    def from_container(self, base):
        try:
            return first_address(
                a.get("inet") for a in self.call("GET", f"{base}/interfaces") or [] if not NOT_ITS_OWN.match(a.get("name", ""))
            )
        except ProxmoxError:
            return None

    def from_agent(self, base):
        try:
            cards = self.call("GET", f"{base}/agent/network-get-interfaces")["result"]
            return first_address(
                a.get("ip-address")
                for card in cards
                if not NOT_ITS_OWN.match(card.get("name", ""))
                for a in card.get("ip-addresses") or []
            )
        except (ProxmoxError, KeyError, TypeError):
            return None  # no guest agent, or no right to ask it (Proxmox 8)

    def from_neighbours(self, base):
        """Its network cards from its settings, looked up among the machines this host has just talked to."""
        try:
            config = self.call("GET", f"{base}/config")
            cards = " ".join(str(v) for k, v in config.items() if re.fullmatch(r"net\d+", k))
            fixed = first_address(re.findall(r"\bip=([\d.]+)", cards))
            macs = {m.lower() for m in re.findall(r"\b(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}\b", cards)}
            lines = [line.split() for line in self.arp.read_text().splitlines()[1:]]
            return fixed or first_address(
                line[0] for line in lines if len(line) > 3 and line[3].lower() in macs and line[2] != "0x0"
            )
        except (ProxmoxError, OSError):
            return None

    # ── Restart ──────────────────────────────────────────────────────────────
    def restart(self, source, say):
        row = next((r for r in self.rows() if r["id"] == source and r["type"] in ("lxc", "qemu")), None)
        if not row:
            raise ProxmoxError("There is no such machine")
        base = f"/nodes/{row['node']}/{row['type']}/{row['vmid']}/status"
        on = row.get("status") == "running"
        say("Restarting" if on else "Starting")
        task = self.call("POST", f"{base}/{'reboot' if on else 'start'}", wait=60)
        end = time.monotonic() + 300
        while time.monotonic() < end:
            state = self.call("GET", f"/nodes/{row['node']}/tasks/{urllib.parse.quote(task, safe=':')}/status")
            if state["status"] == "stopped":
                if state.get("exitstatus") != "OK":
                    raise ProxmoxError(f"Proxmox says: {str(state.get('exitstatus'))[:120]}")
                if self.call("GET", f"{base}/current")["status"] == "running":
                    return "It is running again"
            time.sleep(1.5)
        raise ProxmoxError("It is not back after five minutes")

    @staticmethod
    def all_logs(since):
        """For the daily look for new errors (sweep.py): what this host itself calls an error. What runs in containers has logs of its own."""
        words = [
            "journalctl",
            "--quiet",
            "--no-pager",
            "--priority=err",
            f"--since=@{int(since)}",
            f"--lines={READ}",
            "--output=json",
        ]
        try:
            text = subprocess.run(words, capture_output=True, text=True, errors="replace", timeout=120, check=True).stdout
        except (OSError, subprocess.SubprocessError) as e:
            raise ProxmoxError("The log of this server can't be read") from e
        lines = []
        for entry in map(json.loads, text.splitlines()):
            if isinstance(entry.get("MESSAGE"), str):
                lines.append(f"{entry.get('SYSLOG_IDENTIFIER') or 'system'}: {' '.join(entry['MESSAGE'].split())}")
        yield "node", "The server", "\n".join(lines), True

    # ── Updates, for containers from the community scripts ────────────────────
    @staticmethod
    def updater(question, wait, say=lambda text: None):
        """Asks the part that may update (proxmox/update.py), and gives back its last word: {"found"} or {"ok"}."""
        try:
            with socket.socket(socket.AF_UNIX) as s:
                s.settimeout(wait)
                s.connect(UPDATES)
                s.sendall(f"{question}\n".encode())
                for line in s.makefile(encoding="utf-8"):
                    answer = json.loads(line)
                    if "failed" in answer:
                        raise ProxmoxError(str(answer["failed"]))
                    if "say" not in answer:
                        return answer
                    say(str(answer["say"]))
        except (OSError, ValueError, TypeError) as e:
            raise ProxmoxError("The part that updates does not answer") from e
        raise ProxmoxError("The update stopped halfway. Look at the container in Proxmox")

    def waiting(self, stop=lambda: False):
        """{number: {"from", "to", "digest", "risk", "copy"}}"""
        found = self.updater("look", 900)["found"]
        return {
            number: {
                "from": new["from"],
                "to": new["to"],
                "digest": new["to"],
                "risk": new["risk"],
                "copy": [COPY.format(new["backups"]) + ("" if new["risk"] else BACK)],  # the risk says who puts it back
            }
            for number, new in found.items()
        }

    def update(self, number, digest, say):
        """(what to say, nothing for Undo: the way back is the backup, in Proxmox)"""
        return self.updater(f"update {number}", 12 * 3600, say)["ok"], None

    # ── A regular job, and a computer to wake ────────────────────────────────
    @staticmethod
    def job(name):
        """How the last run of a systemd service of this host went. Anybody may ask that."""
        wanted = ("LoadState", "ActiveState", "Result", "ExecMainExitTimestamp")
        try:
            text = subprocess.run(
                ["systemctl", "show", "--timestamp=unix", f"--property={','.join(wanted)}", "--", f"{name}.service"],
                capture_output=True,
                text=True,
                timeout=10,
                check=True,
            ).stdout
        except (OSError, subprocess.SubprocessError) as e:
            raise ProxmoxError("The jobs of this server can't be read") from e
        found = dict(line.split("=", 1) for line in text.splitlines() if "=" in line)
        if found.get("LoadState") != "loaded":
            raise ProxmoxError("There is no such job")
        if found["ActiveState"] in ("activating", "active", "reloading"):
            return {"state": "running", "at": None}
        ended = found.get("ExecMainExitTimestamp", "").removeprefix("@")
        return {"state": "ok" if found["Result"] == "success" else "failed", "at": int(ended) if ended.isdecimal() else None}

    def failed(self):
        """(what ended with an error: {key: {"name", "at"}}, what runs right now): services of this host and backups."""
        backups, running = self.failed_backups()
        return {**self.failed_services(), **backups}, running

    @staticmethod
    def was_stopped(key):
        return False  # systemd and Proxmox call that by another name, so it is not in the list

    @staticmethod
    def failed_services():
        wanted = ("Id", "ActiveState", "Result", "InactiveEnterTimestamp")
        try:
            text = subprocess.run(
                ["systemctl", "show", "--timestamp=unix", "--state=failed", f"--property={','.join(wanted)}", "*.service"],
                capture_output=True,
                text=True,
                timeout=10,
                check=True,
            ).stdout
        except (OSError, subprocess.SubprocessError) as e:
            raise ProxmoxError("The services of this server can't be read") from e
        out = {}
        for part in text.split("\n\n"):
            unit = dict(line.split("=", 1) for line in part.splitlines() if "=" in line)
            at = unit.get("InactiveEnterTimestamp", "").removeprefix("@")
            if unit.get("ActiveState") == "failed" and at.isdecimal():
                name = unit["Id"].removesuffix(".service")
                out[f"service/{name}"] = {"name": name, "at": int(at)}
        return out

    def failed_backups(self):
        """The newest run of each backup job. Two jobs are told apart by what Proxmox writes in the first line of their log.
        One that failed before that, like when its storage was away, is over when a later one of the same guests to that storage works."""
        rows, out, running, seen, worked = self.rows(), {}, [], set(), set()
        names = {str(r["vmid"]): r.get("name") for r in rows if r["type"] in ("lxc", "qemu")}
        tasks = []
        for node in (r["node"] for r in rows if r["type"] == "node" and r.get("status") == "online"):
            tasks += self.call("GET", f"/nodes/{node}/tasks?typefilter=vzdump&source=all&limit=50")
        for task in sorted(tasks, key=lambda t: -t["starttime"]):
            job, storage, named = self.backup_job(task)
            if job is None or job in seen:
                continue
            seen.add(job)
            guest = str(task.get("id") or "")
            if re.match(r"OK$|WARNINGS", str(task.get("status"))):
                worked |= {(guest, storage), (guest, None)}
            elif not named and (guest, storage) in worked:
                continue
            if not task.get("endtime"):
                running.append(job)
            elif task.get("status") != "OK" and not re.match(r"WARNINGS|.*interrupted", str(task.get("status"))):
                out[job] = {"name": f"Backup of {names.get(guest) or guest}" if guest else "Backup", "at": task["endtime"]}
        self.backups = {t["upid"]: self.backups[t["upid"]] for t in tasks if t["upid"] in self.backups}
        return out, running

    def backup_job(self, task):
        """(a short word that is the same for each run of the same job, or None while its log says nothing yet; its storage;
        does the log say which job it is)"""
        if task["upid"] not in self.backups:
            log = self.call("GET", f"/nodes/{task['node']}/tasks/{urllib.parse.quote(task['upid'], safe=':')}/log?limit=20")
            text = "\n".join(str(line.get("t")) for line in log)
            found = SAYS_WHICH.search(text)
            if not found and not task.get("endtime"):
                return None, None, False
            to = TO_STORAGE.search(found[1] if found else text)
            which = found[1] if found else str(task.get("id"))
            job = f"backup/{hashlib.sha256(which.encode()).hexdigest()[:12]}"
            self.backups[task["upid"]] = (job, to and (to[1] or to[2]), bool(found))
        return self.backups[task["upid"]]

    @staticmethod
    def run_job(name):
        """This program may start nothing. It gives the name to systemd, which only takes the ones in /etc/meadow/again."""
        try:
            with socket.socket(socket.AF_UNIX) as s:
                s.settimeout(10)
                s.connect(AGAIN)
                s.sendall(f"{name}\n".encode())
                s.shutdown(socket.SHUT_WR)
                if s.recv(10).strip() != b"ok":
                    raise ProxmoxError("The server did not start it")
        except OSError as e:
            raise ProxmoxError("The server did not start it") from e

    @staticmethod
    def wake(pc):
        if not wake(pc["mac"], pc["broadcast"], pc["answers"]):
            raise ProxmoxError(
                "It did not answer within four minutes. It may wait at its login screen, or the signal does not reach it"
            )
        return "It is awake"
