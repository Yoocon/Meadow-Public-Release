#!/usr/bin/env python3
"""The whole way on a pretend Proxmox: test_proxmox.py <folder of the package> <password>
Makes one container with Debian, systemd and the pretend Proxmox in tests/pretend, installs the hub in it, and takes it all away again."""

import json
import subprocess
import sys
import threading
from pathlib import Path

from visitor import Computer, Visitor, check, common, failed, until

PACKAGE, PASSWORD = Path(sys.argv[1]).resolve(), sys.argv[2]
NOW, NEXT = (PACKAGE / "VERSION").read_text().strip(), "9.9.9"
BOX = "mt-proxmox"


def sh(*words, **more):
    return subprocess.run(words, capture_output=True, text=True, **more)


def inside(command, text=None):
    return sh("docker", "exec", "-i", BOX, "bash", "-c", command, input=text)


def typed(line):
    return inside(f"meadow {line}")


FAKE_CURL = """#!/bin/bash
# GitHub with one release, for get.sh
while (( $# )); do
  case $1 in
    -o) out=$2; shift ;;
    https://api.github.com/repos/Yoocon/Meadow-Public-Release/releases*) from=releases ;;
    https://github.com/Yoocon/Meadow-Public-Release/archive/refs/tags/*) from=${1##*/} ;;
  esac
  shift
done
[[ -f /tmp/github/$from ]] && cp "/tmp/github/$from" "$out"
"""


def release(version, whole=True):
    """From now on this is the newest release on the GitHub that stands in for the real one."""
    inside("mkdir -p /var/cache/bin && cat > /var/cache/bin/curl && chmod +x /var/cache/bin/curl", text=FAKE_CURL)
    inside(
        f"rm -rf /tmp/github && mkdir /tmp/github && cd /tmp/github && cp -R /package meadow-{version} && rm -rf meadow-{version}/.git"
        f" && echo {version} > meadow-{version}/VERSION && tar -czf {version}.tar.gz meadow-{version} && rm -r meadow-{version}"
    )
    inside("cat > /tmp/github/releases", text=json.dumps([{"url": "x", "tag_name": version, "draft": False}], indent=2))
    if not whole:
        inside(f"truncate -s 100000 /tmp/github/{version}.tar.gz")


def one_line(more=""):
    """What the readme says to paste, with get.sh from here in place of the one on GitHub."""
    return inside(f'cd /root && export PATH=/var/cache/bin:$PATH {more} && bash -c "$(cat /package/get.sh)"')


def state():
    return json.loads(inside("pretend.py state").stdout)


sh("docker", "rm", "-f", "-v", BOX)
built = sh("docker", "build", "-q", "-t", "mt-pretend", str(Path(__file__).parent / "pretend"))
assert built.returncode == 0, built.stderr
sh(
    "docker",
    "run",
    "-d",
    "--name",
    BOX,
    "--privileged",
    "--cgroupns=host",
    "-v",
    "/sys/fs/cgroup:/sys/fs/cgroup:rw",
    "--tmpfs",
    "/run",
    "--tmpfs",
    "/tmp",
    "-v",
    f"{PACKAGE}:/package:ro",
    "mt-pretend",
)
try:
    address = sh("docker", "inspect", "-f", "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}", BOX).stdout.strip()
    until(lambda: inside("systemctl is-active pretend").stdout.strip() == "active")
    before = inside(
        "find / -xdev -not -path '/proc/*' -not -path '/var/log/*' -not -path '/tmp/*' -not -path '/var/cache/*' | sort"
    ).stdout
    users = inside("cat /etc/passwd /etc/group").stdout
    check("a fresh Proxmox has no git", inside("command -v git").returncode != 0)
    release(NOW, whole=False)
    done = one_line()
    check(
        "half a download changes nothing",
        done.returncode != 0 and "not whole" in done.stderr and inside("ls -d /opt/meadow").returncode != 0,
        done,
    )
    release(NOW)
    done = one_line(f"MEADOW_PASSWORD='{PASSWORD}'")
    check("it installs with one line", done.returncode == 0 and "http://" in done.stdout, done.stdout + done.stderr)
    if failed:
        print(inside("journalctl -u meadow -u meadow-helper --no-pager | tail -30").stdout)
        raise SystemExit(1)
    time_up = inside(
        "systemctl is-active meadow meadow-helper meadow-terminal; systemctl is-enabled meadow meadow-helper meadow-terminal"
    ).stdout.split()
    check(
        "two services run, the terminal does not",
        time_up == ["active", "active", "inactive", "enabled", "enabled", "disabled"],
        time_up,
    )
    who = inside("ps -eo user:20,args | grep '[/]opt/meadow'").stdout
    check("nothing of it runs as root", who.count("\n") == 2 and "root" not in who, who)
    check(
        "the key to Proxmox can only look",
        state()["roles"]["MeadowLook"] == ["VM.Audit", "Sys.Audit", "Datastore.Audit", "VM.GuestAgent.Audit"]
        and [a[2] for a in state()["acl"]] == ["MeadowLook"],
        state(),
    )
    check(
        "the web part can't read the key or the password",
        inside("runuser -u meadow-web -- cat /var/lib/meadow-helper/proxmox-key /var/lib/meadow-helper/password.json").returncode
        != 0,
    )

    me = common(8090, PASSWORD, address)
    found = until(
        lambda: (
            (f := me.get("/api/found")[1]) and not f["looking"] and len(f["found"]) > 6 and {x["source"]: x for x in f["found"]}
        ),
        60,
    )
    check(
        "templates and networks are left out",
        bool(found)
        and set(found) - {"heat"}
        == {
            "node/pve",
            "storage/pve/tank",
            "lxc/101",
            "lxc/102",
            "lxc/104",
            "qemu/103",
            "qemu/103:sonarr",
            "qemu/103:radarr",
            "qemu/103:qbittorrent",
        },
        list(found or []),
    )
    check("a container with an odd name is known by its page", found["lxc/101"]["app"] == "immich")
    check("one is known by its name", found["lxc/102"]["app"] == "jellyfin")
    check(
        "three apps in one VM are found",
        all(found[f"qemu/103:{a}"]["within"] == "qemu/103" for a in ("sonarr", "radarr", "qbittorrent"))
        and found["qemu/103"]["app"] is None,
    )
    check("a bare one shows under its own name", (found["lxc/104"]["app"], found["lxc/104"]["title"]) == (None, "bare"))
    for source, creature in (
        ("lxc/101", "cameraleon"),
        ("qemu/103:sonarr", "narwave"),
        ("node/pve", "rackox"),
        ("storage/pve/tank", "plattersnail"),
        ("lxc/104", "orchestrich"),
    ):
        status, settings = me.post("/api/picks", {"pick": {"source": source, "creature": creature}})
        check(f"a creature for {source}", status == 200, settings)
    apps = {a["id"]: a for a in settings["apps"]}
    check(
        "links and machines are right",
        apps["immich"]["open"] == "http://10.9.9.101:2283/"
        and apps["immich"]["machine"] == {"kind": "lxc", "number": 101}
        and apps["sonarr"]["action"] == "qemu/103"
        and apps["sonarr"]["shares"] == 2,
        apps,
    )
    seen = me.get("/api/status")[1]
    check(
        "everybody is up, with numbers",
        all(a["up"] is True for a in seen["apps"].values())
        and seen["apps"]["immich"]["mem"] == 0.5
        and "disk" not in seen["apps"]["sonarr"]
        and seen["apps"]["tank"]["disk"] == 0.5,
        seen["apps"],
    )
    check("the rest is among the others", sorted(o["name"] for o in seen["others"]) == ["jellyfin"], seen["others"])

    inside("pretend.py off lxc/101")
    check("one that is off is down", until(lambda: me.get("/api/status")[1]["apps"]["immich"]["up"] is False, 20))
    check("restart is refused while it is off", me.act("lxc/101", "restart")[0] == 403)
    check(
        "log lines are for Docker only",
        inside("meadow allow logs").returncode != 0,
    )
    done = inside("meadow allow restart")
    check(
        "meadow allow restart gives the right",
        done.returncode == 0 and [a[2] for a in state()["acl"]] == ["MeadowLook", "MeadowPress"],
        (done.stdout + done.stderr, state()["acl"]),
    )
    status, job = me.act("lxc/101", "restart")
    check("then the button starts it", job.get("state") == "ok" and state()["off"] == [], job)
    check("the machine itself has no button", me.act("node/pve", "restart")[0] == 404 and me.act("qemu/900", "restart")[0] == 404)
    inside("meadow deny restart")
    check(
        "meadow deny restart takes it back",
        me.act("lxc/104", "restart")[0] == 403 and [a[2] for a in state()["acl"]] == ["MeadowLook"],
        state()["acl"],
    )

    inside("pretend.py quiet 8989")
    check(
        "an app that stops inside a running VM is down",
        until(lambda: me.get("/api/status")[1]["apps"]["sonarr"]["up"] is False, 40),
        me.get("/api/status")[1]["apps"]["sonarr"],
    )
    inside("pretend.py quiet")
    check("and up again", until(lambda: me.get("/api/status")[1]["apps"]["sonarr"]["up"] is True, 40))

    # Updates, for a container from the community scripts
    inside(
        "mkdir -p /etc/pve/lxc /srv/104 /etc/systemd/system/meadow-update@.service.d"
        " && printf 'ostype: debian\nrootfs: local-lvm:vm-104-disk-0,size=4G\ntags: community-script;tv\n\n[before]\ntags: x\n' > /etc/pve/lxc/104.conf"
        " && printf 'ostype: debian\nrootfs: local-lvm:x\ntags: home\n' > /etc/pve/lxc/101.conf"
        " && printf 'export UPDATE_SCRIPT_NAME=\"films\"\n' > /srv/104/usr_bin_update && echo 1.9.0 > /srv/104/root_.films && echo works > /srv/104.how"
        " && printf '[Service]\nEnvironment=MEADOW_TRY=http://127.0.0.1:9999\n' > /etc/systemd/system/meadow-update@.service.d/try.conf"
    )
    check("updates are off at first, and so is the part for them", inside("ls /run/meadow-update.sock").returncode != 0)
    done = inside("meadow allow update nowhere")
    check("a storage without backups is refused", done.returncode != 0 and "There are: tank" in done.stderr, done)
    done = inside("meadow allow update")
    check("meadow allow update takes the only storage for backups", done.returncode == 0 and "goes to tank" in done.stdout, done)
    offers = lambda: me.get("/api/door")[1].get("apps", {}).get("update", {})
    offer = until(lambda: offers().get("lxc/104"), 60) or {}
    check(
        "only what came from the scripts gets the button, and a snapshot is warned about",
        list(offers()) == ["lxc/104"]
        and (offer.get("from"), offer.get("to")) == ("1.9.0", "2.0.0")
        and "snapshots" in offer["risk"][0]
        and "tank" in offer["copy"][0],
        offers(),
    )
    inside("sed -i '/^$/,$d' /etc/pve/lxc/104.conf")
    films = lambda: inside("cat /srv/104/root_.films; ls /srv/backups | wc -l").stdout.split()

    def try_it(how):
        inside(f"echo {how} > /srv/104.how; echo 1.9.0 > /srv/104/root_.films; systemctl restart meadow-helper")
        until(lambda: offers().get("lxc/104"), 60)
        return me.act("lxc/104", "update", version="2.0.0")[1]

    job = try_it("fails")
    check(
        "an update that fails puts the backup back",
        job.get("state") == "failed" and "as it was" in job["text"] and films() == ["1.9.0", "1"],
        job,
    )
    check("and the container runs again", "lxc/104" not in state()["off"], state()["off"])
    job = try_it("asks")
    check(
        "one that asks questions is left alone",
        job.get("state") == "failed" and "in its console" in job["text"] and films()[0] == "1.9.0",
        job,
    )
    job = try_it("works")
    check("an update works, and its backup stays", job.get("state") == "ok" and films() == ["2.0.0", "3"], (job, films()))
    check("then there is nothing newer", until(lambda: not offers(), 10) is not None, offers())
    asked = "import socket; s = socket.socket(socket.AF_UNIX); s.connect('/run/meadow-update.sock'); s.sendall({}); print(s.recv(999))"
    check(
        "the web part can't ask for one",
        inside(f'runuser -u meadow-web -- python3 -c "{asked.format(chr(98) + chr(39) + "look" + chr(39))}"').returncode != 0,
    )
    odd = [
        inside(f"printf '{q}\\n' | /opt/meadow/current/proxmox/update.py").stdout
        for q in ("update 101", "update 104;id", "update all", "x")
    ]
    check("only containers of the scripts, and only by their number", all('"failed"' in answer for answer in odd), odd)
    done = inside("meadow deny update; ls /run/meadow-update.sock /etc/meadow/update; systemctl is-active meadow-update.socket")
    check(
        "meadow deny update takes the part away",
        "/etc/meadow/update\n" not in done.stdout and "inactive" in done.stdout and offers() == {},
        done,
    )
    inside("rm -rf /etc/pve /srv/* /etc/systemd/system/meadow-update@.service.d")

    # Jobs that end with an error, without anybody naming them
    # The daily look for new errors
    done = inside("meadow allow errors")
    file = "/var/lib/meadow-helper/errors.json"
    check(
        "the daily look for errors learns first",
        done.returncode == 0 and until(lambda: inside(f"grep last {file}").returncode == 0, 20),
        done,
    )
    inside("logger -p err -t films 'the disk is gone, password=hunter2'")
    inside(f'sed -i \'s/"last": [0-9]*/"last": 1/\' {file}; systemctl restart meadow-helper')
    news = until(lambda: me.get("/api/door")[1].get("errors"), 20) or {}
    check("then it tells what is new, without the secret", "the disk is gone" in str(news) and "hunter2" not in str(news), news)
    check(
        "meadow deny errors stops it",
        inside("meadow deny errors").returncode == 0
        and until(lambda: me.get("/api/door")[1].get("errors") is None and me.get("/api/door")[1].get("off"), 20),
    )

    inside("systemctl reset-failed")  # what the pretend machine itself could not start
    inside("pretend.py backup nightly1 'job errors'; pretend.py backup weekly1 OK")
    inside(
        "printf '[Service]\nType=oneshot\nExecStart=/bin/false\n' > /etc/systemd/system/sweep.service; systemctl daemon-reload; systemctl start sweep"
    )
    inside("systemctl restart meadow-helper")
    failed_now = lambda: {v["name"] for v in me.get("/api/door")[1].get("failed", {}).values()}
    check("a backup and a service that failed show", until(lambda: failed_now() == {"Backup", "sweep"}, 30), failed_now())
    lines = [e for e in me.get("/api/history")[1]["entries"] if e["what"] == "job" and e["name"] in ("Backup", "sweep")]
    check("the history has each once, without what the log says", len(lines) == 2 and "secret" not in json.dumps(lines), lines)
    inside("pretend.py backup nightly2 OK; systemctl reset-failed sweep; systemctl restart meadow-helper")
    check(
        "they are over when the next run works",
        until(lambda: me.login(PASSWORD)[0] == 200 and not failed_now(), 30),
        failed_now(),
    )
    inside("rm /etc/systemd/system/sweep.service; systemctl daemon-reload")

    inside("systemctl stop pretend")
    seen = until(lambda: (s := me.get("/api/status")[1])["problems"] and s, 20)
    check(
        "when Proxmox is away the page says so and calls nobody down",
        bool(seen)
        and "does not answer" in seen["problems"][0]
        and seen["apps"]["tank"]["up"] is None
        and not seen["apps"]["tank"].get("gone"),
        (seen["problems"], seen["apps"]["tank"]),
    )
    inside("systemctl start pretend")

    # The next version, one that does not start, and the way back
    copy = "rm -rf /tmp/next && cp -R /package /tmp/next && mkdir -p /tmp/next/.git && ln -sfn /tmp/next /tmp/link && cd /tmp/link && echo {} > VERSION && {} && bash install.sh"
    done = one_line()
    check("the same line says when there is nothing newer", done.returncode == 0 and "have it already" in done.stdout, done)
    release(NEXT)
    done = one_line()
    check(
        "an update keeps password and choices",
        done.returncode == 0
        and NEXT in inside("meadow status").stdout
        and until(lambda: me.login(PASSWORD)[0] == 200, 10)
        and len(me.get("/api/settings")[1]["apps"]) == 5,
        done.stdout + done.stderr,
    )
    done = inside(
        copy.format("1.0.2", "echo 'raise SystemExit(1)' > server/web.py").replace(
            "bash install.sh", "sed -i 's/{1..60}/{1..6}/' meadow && bash install.sh"
        )
    )
    check(
        "a version that does not start is taken back",
        done.returncode != 0
        and NEXT in inside("meadow status").stdout
        and "yes" in inside("meadow status").stdout
        and not inside("ls /opt/meadow/versions | grep 1.0.2").stdout,
        done.stdout + done.stderr,
    )
    check("a folder reached through a link stays whole", inside("ls -d /tmp/next/.git").returncode == 0)
    done = inside("meadow undo")
    check(
        "meadow undo goes to the version before",
        done.returncode == 0 and NOW in inside("meadow status").stdout and until(lambda: me.login(PASSWORD)[0] == 200, 10),
        done.stdout + done.stderr,
    )

    # Waking a computer, and running a regular job again
    door = me.get("/api/door")[1]
    check("neither shows until it is set up", door["wake"] is None and door["again"] == {}, door)
    pc = Computer()
    check("a wrong network card is refused", typed("wake on PC nonsense 172.17.0.250:445").returncode != 0)
    done = typed(f"wake on PC {pc.card} {pc.address}:445")
    check("a computer can be set up", done.returncode == 0, done.stdout + done.stderr)
    until(lambda: "pc/1" in [f["source"] for f in me.get("/api/found")[1].get("found", [])], 40)
    status, settings = me.post("/api/picks", {"pick": {"source": "pc/1", "creature": "pandafk"}})
    mine = settings["apps"][-1]["id"] if status == 200 else ""
    check(
        "it gets a creature, sleeps, and can be woken",
        until(lambda: me.get("/api/status")[1]["apps"].get(mine, {}).get("up") is False, 40)
        and me.get("/api/door")[1]["wake"] == "pc/1",
        (status, settings),
    )
    threading.Timer(4, pc.awake).start()
    status, job = me.act("pc/1", "wake")
    ended = until(lambda: (j := me.get("/api/door")[1]["jobs"]["pc/1"])["state"] in ("ok", "failed") and j, 60)
    check("Wake it waits until the computer answers", status == 202 and ended and ended["state"] == "ok", (status, job, ended))
    check("and the map shows it awake", until(lambda: me.get("/api/status")[1]["apps"][mine]["up"] is True, 40))
    pc.asleep()
    check("it can be switched off again", typed("wake off").returncode == 0 and me.get("/api/door")[1]["wake"] is None)

    inside(
        "printf '[Service]\nType=oneshot\nExecStart=/bin/bash -c \"[ -e /run/done ] || { touch /run/done; exit 3; }; sleep 3\"\n' > /etc/systemd/system/nightly.service; systemctl daemon-reload; systemctl start nightly"
    )
    check("a job without a service is refused", typed("again add nothing-here").returncode != 0)
    done = typed("again add nightly 'Nightly backup'")
    check("a service of the host can be set up", done.returncode == 0, done.stdout + done.stderr)
    seen = lambda: me.get("/api/door")[1]["again"]["job/nightly"]
    check(
        "its last run did not work",
        until(lambda: seen()["state"] == "failed", 15) and seen()["title"] == "Nightly backup",
        seen(),
    )
    status, answer = me.act("job/nightly", "again")
    check("Run again starts it", status == 202 and until(lambda: seen()["state"] == "running", 5), (status, answer, seen()))
    check("this time it works", until(lambda: seen()["state"] == "ok", 20), seen())
    ask = "runuser -u {} -- python3 -c \"import socket; s = socket.socket(socket.AF_UNIX); s.settimeout(5); s.connect('/run/meadow-again.sock'); s.sendall(b'{}\\n'); print(s.recv(9))\""
    check("only a job from the list is started", "ok" not in inside(ask.format("meadow-helper", "pretend")).stdout)
    check("and nobody else may ask", "ok" not in inside(ask.format("nobody", "nightly")).stdout)
    check(
        "taken off, nothing of it is left",
        typed("again remove nightly").returncode == 0
        and me.get("/api/door")[1]["again"] == {}
        and not inside("ls /etc/systemd/system | grep again; ls /run/meadow-again.sock 2>/dev/null").stdout,
    )
    inside("rm /etc/systemd/system/nightly.service; systemctl daemon-reload")
    typed(f"wake on PC {pc.card} {pc.address}:445")  # removing takes this away too

    # The terminal
    check(
        "the terminal is not for root",
        inside("meadow terminal on --user root").returncode != 0
        and inside("meadow terminal on --user nobody-here").returncode != 0
        and inside("useradd -o -u 0 toor; meadow terminal on --user toor").returncode != 0,
    )
    inside("userdel -f toor; sed -i /^toor/d /etc/passwd /etc/shadow /etc/group")

    # The settings file: another port, a container by its number and an app inside a VM
    conf = "[hub]\nport = 8091\n[buttons]\nrestart = off\nupdate = off\n[app 102]\ncreature = Projelly\n[app 103:radarr]\ncreature = Dishund\nname = Films\n"
    done = inside("cat > /root/settings.conf && chmod 600 /root/settings.conf && cd /root && meadow apply", text=conf)
    moved = Visitor(8091, address)
    moved.login(PASSWORD)
    apps = {a["source"]: a for a in moved.get("/api/settings")[1]["apps"]}
    check(
        "the settings file works",
        done.returncode == 0 and apps["lxc/102"]["creature"] == "projelly" and apps["qemu/103:radarr"]["name"] == "Films",
        (done.stdout + done.stderr, apps),
    )
    wrong = inside("printf '[app 109]\\ncreature = Hoardle\\n' > /tmp/bad.conf; meadow apply /tmp/bad.conf; rm /tmp/bad.conf")
    check("a number that is not there is a mistake", "Line 1" in wrong.stderr and "109" in wrong.stderr, wrong)
    inside("rm /root/settings.conf")

    done = inside("meadow remove --yes")
    after = inside(
        "find / -xdev -not -path '/proc/*' -not -path '/var/log/*' -not -path '/tmp/*' -not -path '/var/cache/*' | sort"
    ).stdout
    left = [
        line
        for line in sorted(set(after.splitlines()) - set(before.splitlines()))
        if not line.startswith(
            (
                "/etc/.pwd.lock",
                "/var/lib/pretend.json",
                "/etc/passwd-",
                "/etc/group-",
                "/etc/shadow-",
                "/etc/gshadow-",
                "/var/lib/systemd",
                "/etc/subuid-",
                "/etc/subgid-",
            )
        )
    ]
    check(
        "removing leaves nothing behind",
        done.returncode == 0 and not left and inside("cat /etc/passwd /etc/group").stdout == users,
        (left, done.stderr),
    )
    now = state()
    check("nor in Proxmox", (now["users"], now["roles"], now["acl"], now["tokens"]) == ([], {}, [], {}), now)
finally:
    if "--keep" not in sys.argv:
        sh("docker", "rm", "-f", "-v", BOX)
print(f"\n{len(failed)} failed" if failed else "\nall good")
sys.exit(bool(failed))
