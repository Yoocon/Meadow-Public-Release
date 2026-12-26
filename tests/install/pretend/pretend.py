#!/usr/bin/env python3
"""A pretend Proxmox for the tests. By its name it is pveum or pveversion; "serve" is the API and four guests with web pages.
Shapes and rights follow the documentation of the Proxmox API; it is not Proxmox."""

import json
import re
import shutil
import ssl
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

STORE = Path("/var/lib/pretend.json")
GUESTS = {
    "lxc/101": ("photos", "10.9.9.101", {2283: "Immich"}),
    "lxc/102": ("jellyfin", "10.9.9.102", {8096: "Jellyfin", 9999: "x"}),
    "qemu/103": ("media", "10.9.9.103", {8989: "Sonarr", 7878: "Radarr", 8080: "qBittorrent Web UI"}),
    "lxc/104": ("bare", "10.9.9.104", {}),
}


def state():
    empty = {"users": [], "roles": {}, "acl": [], "tokens": {}, "off": [], "quiet": [], "boots": 0}
    return {**empty, **(json.loads(STORE.read_text()) if STORE.exists() else {})}


def save(now):
    STORE.write_text(json.dumps(now))


def pveum(words):
    now = state()
    plain, named, i = [], {}, 0
    while i < len(words):
        if words[i].startswith("-"):
            named[words[i].lstrip("-")] = words[i + 1]
            i += 2
        else:
            plain.append(words[i])
            i += 1
    what, rest = (
        " ".join(plain[:3] if plain[:2] == ["user", "token"] else plain[:2]),
        plain[3:] if plain[:2] == ["user", "token"] else plain[2:],
    )
    if what == "role add":
        if rest[0] in now["roles"]:
            sys.exit("role already exists")
        now["roles"][rest[0]] = named["privs"].split(",")
    elif what == "role modify":
        now["roles"][rest[0]] = named["privs"].split(",")
    elif what == "role delete":
        now["roles"].pop(rest[0])
    elif what == "user list":
        print(json.dumps([{"userid": "root@pam"}, *({"userid": u} for u in now["users"])]).replace(": ", ":"))
    elif what == "user add":
        now["users"].append(rest[0])
    elif what == "user delete":
        now["users"].remove(rest[0])
        now["acl"] = [a for a in now["acl"] if a[1] != rest[0]]
        now["tokens"] = {k: v for k, v in now["tokens"].items() if not k.startswith(rest[0])}
    elif what == "acl modify":
        now["acl"].append([rest[0], named["users"], named["roles"]])
    elif what == "acl delete":
        now["acl"] = [a for a in now["acl"] if a != [rest[0], named["users"], named["roles"]]]
    elif what == "user token remove":
        now["tokens"].pop("!".join(rest))
    elif what == "user token add":
        now["tokens"]["!".join(rest)] = "11111111-2222-3333-4444-555555555555"
        print(
            json.dumps(
                {"full-tokenid": "!".join(rest), "info": {"privsep": named["privsep"]}, "value": now["tokens"]["!".join(rest)]}
            )
        )
    else:
        sys.exit(f"pretend pveum does not know: {what}")
    save(now)


def container(tool, words):
    """pct, pvesm and vzdump, for one container of the community scripts: /srv/<number> is its disk, /srv/<number>.how how its update ends."""
    text = " ".join(words)
    number = next((w for w in words if re.fullmatch(r"\d{3}", w)), "")
    disk, kept = Path(f"/srv/{number}"), Path("/srv/backups")
    kept.mkdir(parents=True, exist_ok=True)
    now = state()
    if tool == "pvesm" and words[0] == "status":
        print("Name Type Status Total Used Available %\ntank zfspool active 1 1 1 1%\nold dir disabled 0 0 0 0%")
    elif tool == "pvesm":
        print("Volid Format Type Size VMID")
        for file in kept.glob(f"{number}-*"):
            print(f"tank:backup/{file.name} tar.zst backup 1 {number}")
    elif tool == "vzdump":
        assert "--remove 0" in text and "--storage tank" in text, text
        shutil.copytree(disk, kept / f"{number}-{len(list(kept.iterdir()))}")
    elif words[0] == "status":
        print("status: stopped" if f"lxc/{number}" in now["off"] else "status: running")
    elif words[0] in ("stop", "start"):
        off = [k for k in now["off"] if k != f"lxc/{number}"]
        save({**now, "off": [*off, f"lxc/{number}"] if words[0] == "stop" else off})
    elif words[0] == "restore":
        assert "--force 1" in text and "--storage local-lvm" in text and f"lxc/{number}" in now["off"], text
        shutil.rmtree(disk)
        shutil.copytree(kept / words[2].rpartition("/")[2], disk)
    elif words[:2] == ["exec", number] and words[3] == "cat":
        print((disk / words[4].lstrip("/").replace("/", "_")).read_text())
    elif words[:2] == ["exec", number] and words[3] == "bash":
        # the real shell runs it, with an "update" that says where it looks first and ends with a number of its own
        pretend = (
            'update() { echo "$PHS_SILENT ${PATH%%:*}"; test -x "${PATH%%:*}/clear" || ls "${PATH%%:*}/clear"; return 75; }; '
        )
        ran = subprocess.run(["bash", "-c", pretend + words[5]], capture_output=True, text=True)
        assert ran.returncode == 75 and ran.stdout.startswith("1 /tmp/"), (words, ran)
        assert not Path(ran.stdout.split()[1]).exists(), "it leaves its folder behind"
        how = Path(f"/srv/{number}.how").read_text().strip()
        time.sleep(1)
        if how != "asks":
            (disk / "root_.films").write_text("2.0.0\n" if how == "works" else "broken\n")
        print("a line for the journal")
        sys.exit({"works": 0, "asks": 75}.get(how, 1))
    else:
        sys.exit(1)


def scripts():
    """What GitHub says about the script and the newest version of that app."""

    class GitHub(BaseHTTPRequestHandler):
        def do_GET(self):
            body = (
                b'  if check_for_gh_release "Films" "somebody/films"; then'
                if self.path.endswith("/ct/films.sh")
                else b'{"tag_name": "v2.0.0"}'
            )
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    ThreadingHTTPServer(("127.0.0.1", 9999), GitHub).serve_forever()


def resources(now):
    out = [
        {
            "id": "node/pve",
            "type": "node",
            "node": "pve",
            "status": "online",
            "cpu": 0.1,
            "maxcpu": 8,
            "mem": 4e9,
            "maxmem": 16e9,
            "disk": 2e10,
            "maxdisk": 1e11,
            "uptime": 86400,
        },
        {
            "id": "storage/pve/tank",
            "type": "storage",
            "storage": "tank",
            "node": "pve",
            "status": "available",
            "disk": 5e11,
            "maxdisk": 1e12,
        },
        {"id": "sdn/pve/localnetwork", "type": "sdn", "node": "pve", "status": "ok", "sdn": "localnetwork"},
        {"id": "qemu/900", "type": "qemu", "vmid": 900, "node": "pve", "name": "a-template", "status": "stopped", "template": 1},
    ]
    for key, (name, _, _) in GUESTS.items():
        on = key not in now["off"]
        out.append(
            {
                "id": key,
                "type": key.split("/")[0],
                "vmid": int(key.split("/")[1]),
                "node": "pve",
                "name": name,
                "status": "running" if on else "stopped",
                "template": 0,
                "cpu": 0.02 if on else 0,
                "maxcpu": 2,
                "mem": 1e9 if on else 0,
                "maxmem": 2e9,
                "disk": 0 if key.startswith("qemu") else 3e9,
                "maxdisk": 8e9,
                "uptime": 3600 if on else 0,
                "tags": "home;test",
            }
        )
    return out


class Api(BaseHTTPRequestHandler):
    def reply(self, code, data=None):
        body = json.dumps({"data": data}).encode()
        self.send_response(code)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def go(self):
        now = state()
        token = self.headers.get("Authorization", "").removeprefix("PVEAPIToken=")
        name, _, value = token.partition("=")
        if now["tokens"].get(name) != value:
            return self.reply(401)
        may = {p for path, user, role in now["acl"] if user == name.split("!")[0] for p in now["roles"].get(role, [])}
        path = self.path.removeprefix("/api2/json")
        found = re.fullmatch(r"/nodes/pve/(lxc|qemu)/(\d+)/(.+)", path)
        if path == "/cluster/resources":
            return self.reply(200, resources(now) if "VM.Audit" in may else [])
        if path.startswith("/nodes/pve/tasks?"):
            row = {"node": "pve", "type": "vzdump", "id": "", "user": "root@pam"}
            tasks = [
                {**row, "upid": f"UPID:{n}", "starttime": t, "endtime": t + 9, "status": s} for n, t, s in now.get("backups", [])
            ]
            return self.reply(200, tasks if "Sys.Audit" in may else [])
        if path.startswith("/nodes/pve/tasks/") and "/log" in path:
            which = "101 102" if ":nightly" in path else "103"
            return self.reply(200, [{"n": 1, "t": f"INFO: starting new backup job: vzdump {which} --storage tank --secret x"}])
        if path.startswith("/nodes/pve/tasks/"):
            return self.reply(200, {"status": "stopped", "exitstatus": "OK"})
        if not found or f"{found[1]}/{found[2]}" not in GUESTS:
            return self.reply(500)
        key, rest = f"{found[1]}/{found[2]}", found[3]
        address = GUESTS[key][1]
        if rest == "interfaces" and key.startswith("lxc"):
            return self.reply(
                200,
                [
                    {"name": "lo", "inet": "127.0.0.1/8"},
                    {"name": "docker0", "inet": "172.17.0.1/16"},
                    {"name": "eth0", "inet": f"{address}/24"},
                ],
            )
        if rest == "agent/network-get-interfaces":
            return (
                self.reply(
                    200,
                    {
                        "result": [
                            {
                                "name": "eth0",
                                "ip-addresses": [
                                    {"ip-address": "fe80::1", "ip-address-type": "ipv6"},
                                    {"ip-address": address, "ip-address-type": "ipv4"},
                                ],
                            }
                        ]
                    },
                )
                if "VM.GuestAgent.Audit" in may
                else self.reply(403)
            )
        if rest == "config":
            return self.reply(200, {"net0": "virtio=BC:24:11:00:00:01,bridge=vmbr0"})
        if rest == "status/current":
            return self.reply(200, {"status": "stopped" if key in now["off"] else "running"})
        if rest in ("status/reboot", "status/start") and self.command == "POST":
            if "VM.PowerMgmt" not in may:
                return self.reply(403)
            now["off"] = [k for k in now["off"] if k != key]
            now["boots"] += 1
            save(now)
            return self.reply(200, "UPID:pve:0001:0002:0003:vzreboot:101:meadow@pve!hub:")
        return self.reply(501)

    do_GET = do_POST = go

    def log_message(self, *args):
        pass


def guest(title):
    class Page(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.server.server_port in state()["quiet"]:
                return self.connection.close()
            body = f"<html><head><title>{title}</title></head></html>".encode()
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    return Page


def serve():
    for _, address, pages in GUESTS.values():
        subprocess.run(["ip", "addr", "add", f"{address}/32", "dev", "lo"], check=False)
        for port, title in pages.items():
            threading.Thread(target=ThreadingHTTPServer((address, port), guest(title)).serve_forever, daemon=True).start()
    subprocess.run(
        [
            "openssl",
            "req",
            "-x509",
            "-newkey",
            "rsa:2048",
            "-nodes",
            "-keyout",
            "/run/key.pem",
            "-out",
            "/run/cert.pem",
            "-days",
            "2",
            "-subj",
            "/CN=pve",
        ],
        check=True,
        capture_output=True,
    )
    threading.Thread(target=scripts, daemon=True).start()
    api = ThreadingHTTPServer(("127.0.0.1", 8006), Api)
    how = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    how.load_cert_chain("/run/cert.pem", "/run/key.pem")
    api.socket = how.wrap_socket(api.socket, server_side=True)
    api.serve_forever()


name = Path(sys.argv[0]).name
if name == "pveum":
    pveum(sys.argv[1:])
elif name in ("pct", "pvesm", "vzdump"):
    container(name, sys.argv[1:])
elif name == "pveversion":
    print("pve-manager/9.1.1/abcdef (running kernel: 6.17.2-1-pve)")
elif sys.argv[1:] == ["serve"]:
    serve()
elif sys.argv[1:2] == ["off"]:
    now = state()
    save({**now, "off": sys.argv[2:]})
elif sys.argv[1:2] == ["backup"]:  # backup nightly3 OK: one more run
    now = state()
    save({**now, "backups": [*now.get("backups", []), [sys.argv[2], int(time.time()) - 9, sys.argv[3]]]})
elif sys.argv[1:2] == ["quiet"]:
    now = state()
    save({**now, "quiet": [int(p) for p in sys.argv[2:]]})
elif sys.argv[1:] == ["state"]:
    print(json.dumps(state()))
