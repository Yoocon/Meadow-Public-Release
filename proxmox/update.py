#!/usr/bin/env python3
"""Updates one container that came from the community scripts (community-scripts.org). The helper asks for it over a socket file.

It does what their own update does: a backup of the container, then the command "update" inside it, and the backup
back in its place when that fails. Nothing from the internet runs on this host, only in the container, as when somebody types it.

This runs as root, so it takes two questions and nothing else, and only while /etc/meadow/update is there ("meadow allow update"):

  look          the containers with something newer: {"found": {"105": {"from", "to", "risk", "backups"}}}
  update 105    {"say": ...} while it works, then {"ok": ...} or {"failed": ...}
"""

import fcntl
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "server"))
from release_notes import newer, num

ALLOWED, LOCK, GUESTS = Path("/etc/meadow/update"), Path("/run/meadow-update.lock"), Path("/etc/pve/lxc")
TAGS = {"community-script", "proxmox-helper-scripts"}
SCRIPTS = "https://raw.githubusercontent.com/community-scripts/ProxmoxVE/main/ct/{}.sh"
LATEST = {
    "gh": "https://api.github.com/repos/{}/releases/latest",
    "codeberg": "https://codeberg.org/api/v1/repos/{}/releases/latest",
}
# How their scripts look for a newer version: check_for_gh_release "app" "owner/name" "only this version"
ASKS = re.compile(r'check_for_(gh|codeberg)_release "([\w .-]{1,60})" "([\w.-]{1,80}/[\w.-]{1,80})"(?: "([^"$]{0,60})")?')
SHELLS = {"alpine": "ash"}
# "clear" fails without a screen, so it does nothing here. PHS_SILENT tells the scripts that nobody can answer
UPDATE = (
    "d=$(mktemp -d) || exit 1; printf '#!/bin/sh\\n:\\n' > $d/clear; chmod +x $d/clear; "
    "export HOME=/root TERM=dumb PHS_SILENT=1 PATH=$d:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin; "
    "update; done=$?; rm -rf $d; exit $done"
)
NOTHING_DONE = {
    75: 'Its update asks questions, so do it in its console: type "update". The backup from before stays',
    113: "It has too little memory or CPU for its update. Give it more in Proxmox and try again. Nothing was changed",
    114: "Its disk is almost full, so the update did not start. Nothing was changed",
}


class Failed(Exception):
    pass


def run(*words, wait=60):
    """(did it work, what it said)"""
    try:
        done = subprocess.run(words, stdin=subprocess.DEVNULL, capture_output=True, timeout=wait)
    except subprocess.TimeoutExpired:
        return False, "It took too long"
    except OSError as e:
        return False, str(e)
    return done.returncode == 0, (done.stdout + done.stderr).decode("utf-8", "replace")


def read_inside(number, file):
    """A small file in the container, or nothing. Not more than its start, because whoever broke into the container may answer anything."""
    words = ["timeout", "60", "pct", "exec", number, "--", "cat", file]
    with subprocess.Popen(words, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as reading:
        text = reading.stdout.read(200_000)
        reading.stdout.close()
        return text.decode("utf-8", "replace") if reading.wait() == 0 else ""


def fetch(address):
    if "MEADOW_TRY" in os.environ:  # only the tests set this: another place that answers like GitHub
        address = address.replace("https:/", os.environ["MEADOW_TRY"])
    ask = urllib.request.Request(address, headers={"User-Agent": "meadow"})
    with urllib.request.urlopen(ask, timeout=20) as answer:
        return answer.read(2_000_000).decode("utf-8", "replace")


def settings(number):
    """The settings of a container on this host, without those of its snapshots, or None when it is none of theirs."""
    try:
        now, *snapshots = (GUESTS / f"{number}.conf").read_text().split("\n[")
    except OSError:
        return None
    found = dict(line.split(": ", 1) for line in now.splitlines() if ": " in line and not line.startswith("#"))
    if found.get("template") == "1" or not TAGS & set(re.split(r"[;, ]", found.get("tags", ""))):
        return None
    return {**found, "snapshots": snapshots}


def stays(found):
    """Why the backup can't take its place again by itself: putting it back would delete something that is not in it,
    or move it. Or None."""
    left = [k for k, v in found.items() if re.fullmatch(r"mp\d+", k) and not v.startswith("/") and "backup=1" not in v.split(",")]
    if left:
        return "a part of its data is not in the backup (its mount point has Backup switched off)"
    if found["snapshots"]:
        return "that would delete its snapshots"
    disks = [v for k, v in found.items() if re.fullmatch(r"rootfs|mp\d+", k) and not v.startswith("/")]
    if len({v.partition(":")[0] for v in disks}) > 1:  # Proxmox would put them all on one
        return "its disks are on more than one storage"
    return "it is protected in Proxmox" if found.get("protection") == "1" else None


def version(number, app):
    """What runs now. Their scripts keep it in a file in the container."""
    text = read_inside(number, f"/root/.{app.lower().replace(' ', '')}")
    return text.strip() if re.fullmatch(r"[\w.+-]{1,40}", text.strip()) else ""


def offer(number, known):
    """What is newer for this container: {"from", "to", "app"}, or None."""
    text = read_inside(number, "/usr/bin/update")
    name = re.search(r'(?:SCRIPT_NAME|SLUG)="([\w.-]{1,80})"|/ct/([\w.-]{1,80})\.sh', text)
    if not name:
        return None
    asks = ASKS.search(fetch(SCRIPTS.format(name[1] or name[2])))
    if not asks:
        return None
    where, app, about, only = asks.groups()
    now = version(number, app)
    if about not in known:
        known[about] = str(json.loads(fetch(LATEST[where].format(about))).get("tag_name", ""))
    to = only or known[about]
    if not now or not re.fullmatch(r"[\w./+-]{1,60}", to) or not newer(num(to), num(now)):
        return None
    return {"from": now.removeprefix("v"), "to": to.removeprefix("v"), "app": app}


def look():
    out, known, store = {}, {}, ALLOWED.read_text().strip()
    for file in sorted(GUESTS.glob("*.conf")):
        number, found = file.stem, settings(file.stem)
        if not found or run("pct", "status", number)[1].strip() != "status: running":
            continue
        try:
            newest = offer(number, known)
        except (OSError, ValueError, AttributeError) as e:
            print(f"{number}: {type(e).__name__}: {e}", file=sys.stderr)
            continue
        if newest:
            why = stays(found)
            risk = [f"If the update fails, you have to put the backup back in Proxmox yourself, because {why}."] if why else []
            out[number] = {"from": newest["from"], "to": newest["to"], "risk": risk, "backups": store}
    return out


def backups(number, store):
    works, text = run("pvesm", "list", store, "--content", "backup", "--vmid", number)
    if not works:
        raise Failed(f"The storage {store} can't be read, so there would be no backup. Nothing was changed")
    return {line.split()[0] for line in text.splitlines()[1:] if line.strip()}


def back_up(number, store):
    """The new backup, by the name Proxmox gives it. "--remove 0": the older ones stay, whatever the storage is set to keep."""
    before = backups(number, store)
    note = "{{guestname}}, before an update from Meadow"
    works, text = run(
        *("vzdump", number, "--storage", store, "--mode", "snapshot", "--compress", "zstd", "--remove", "0"),
        *("--notes-template", note),
        wait=4 * 3600,
    )
    new = backups(number, store) - before
    if not works or len(new) != 1:
        print(text[-3000:], file=sys.stderr)
        raise Failed("The backup did not work, so nothing was changed")
    return new.pop()


def put_back(number, backup, found):
    run("pct", "stop", number, wait=180)
    if run("pct", "status", number)[1].strip() != "status: stopped":
        raise Failed(f"The update did not work, and the container does not stop. Its backup is {backup}")
    store = found.get("rootfs", "").partition(":")[0]
    works, text = run("pct", "restore", number, backup, "--storage", store, "--force", "1", wait=4 * 3600)
    if works:
        works, text = run("pct", "start", number, wait=180)
    if not works:
        print(text[-3000:], file=sys.stderr)
        raise Failed(f"The update did not work, and neither did going back. Put the backup {backup} back in Proxmox")


def update(number, say):
    found, store = settings(number), ALLOWED.read_text().strip()
    if not found:
        raise Failed("This container did not come from the community scripts")
    try:
        newest = offer(number, {})
    except (OSError, ValueError, AttributeError):
        newest = None
    if not newest:
        raise Failed("There is nothing newer, or nobody could say so. Nothing was changed")
    say("Making a backup")
    backup = back_up(number, store)
    say("Updating it")
    shell = SHELLS.get(found.get("ostype", ""), "bash")
    words = ["pct", "exec", number, "--", shell, "-c", UPDATE]
    try:  # what it says goes to the journal: journalctl -t meadow-update
        done = subprocess.run(words, stdin=subprocess.DEVNULL, stdout=sys.stderr, timeout=2 * 3600).returncode
    except subprocess.TimeoutExpired:
        done = 1
    if done in NOTHING_DONE:
        raise Failed(NOTHING_DONE[done])
    if done == 0:
        if version(number, newest["app"]).removeprefix("v") == newest["from"]:
            raise Failed(f'It says that it is done, but {newest["from"]} still runs. Type "update" in its console to see why')
        restart = run("pct", "exec", number, "--", "test", "-e", "/var/run/reboot-required")[0]
        return "Updated. It asks for a restart" if restart else "Updated, and the backup from before stays"
    why = stays(found)
    if why:
        raise Failed(f"The update did not work. Its backup is {backup}. It was not put back, because {why}")
    say("It does not work, going back")
    put_back(number, backup, found)
    raise Failed("The update did not work, so the container is back as it was before")


def main():
    def say(kind, what):
        try:
            print(json.dumps({kind: what}), flush=True)
        except OSError:
            pass  # the helper is gone, but an update that began has to end

    words = sys.stdin.readline(100).split()
    if not ALLOWED.is_file():
        return say("failed", "Updates are switched off")
    try:
        if words == ["look"]:
            return say("found", look())
        if len(words) != 2 or words[0] != "update" or not re.fullmatch(r"[1-9]\d{2,8}", words[1]):
            return say("failed", "unknown question")
        with LOCK.open("w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            say("ok", update(words[1], lambda text: say("say", text)))
    except Failed as e:
        say("failed", str(e))
    except BlockingIOError:
        say("failed", "Another update is still running")
    except Exception as e:  # whatever it is, the page has to hear that it is over
        print(f"{type(e).__name__}: {e}", file=sys.stderr)
        say("failed", "Something went wrong. Look at the container in Proxmox before trying again")


if __name__ == "__main__":
    main()
