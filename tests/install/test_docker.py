#!/usr/bin/env python3
"""The whole way on a real Docker, from an installed hub on: test_docker.py <port> <password>
It makes its own containers (names with "mt-") and its own little image store, and takes them away again.
Run it only on a machine without other containers."""

import json
import re
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

from visitor import Computer, Visitor, check, common, failed, until

PORT, PASSWORD = int(sys.argv[1]), sys.argv[2]
STORE = "localhost:5005"


def sh(*words, **more):
    return subprocess.run(words, capture_output=True, text=True, **more)


def docker(*words):
    done = sh("docker", *words)
    if done.returncode:
        raise SystemExit(f"docker {' '.join(words)}: {done.stderr}")
    return done.stdout.strip()


def meadow(*words, text=None):
    return sh("meadow", *words, input=text)


def typed(line):
    """The command "meadow" with what somebody types behind it."""
    return meadow(*line.split())


def image(name, version, command, more=""):
    """Build and store one image that behaves like an app. This machine itself keeps the one it had, as if somebody else had made it."""
    usual = f"{STORE}/{name}:latest"
    before = sh("docker", "tag", usual, "mt-before").returncode == 0
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "Dockerfile").write_text(
            f"FROM python:3.13-alpine\nLABEL org.opencontainers.image.version={version} org.opencontainers.image.source=https://github.com/meadow-test/nobody\nENV FROM_IMAGE={version}\nSTOPSIGNAL SIGKILL\n{more}\nCMD {json.dumps(command)}\n"
        )
        docker("build", "-q", "-t", f"{STORE}/{name}:latest", folder)
    docker("push", "-q", f"{STORE}/{name}:latest")
    if before:
        docker("tag", "mt-before", usual)


SERVE = ["sh", "-c", "echo 'login password=hunter2 failed'; cd /data && exec python3 -m http.server 8096"]
me = common(PORT, PASSWORD)
check(
    "an empty server: nothing found, and no error",
    me.get("/api/found")[1]["found"][0]["kind"] == "node"
    and all(f["kind"] in ("node", "heat") for f in me.get("/api/found")[1]["found"]),
    me.get("/api/found"),
)
try:
    docker("pull", "-q", "python:3.13-alpine")  # building the hub leaves it without its name
    docker("run", "-d", "--name", "mt-store", "-p", "127.0.0.1:5005:5000", "--label", "io.meadow.part=test", "registry:2")
    until(lambda: sh("curl", "-sf", f"http://{STORE}/v2/").returncode == 0)
    image("jellyfin/jellyfin", "1.0", SERVE, "RUN mkdir /data\nVOLUME /data")
    docker("network", "create", "mt-net")
    docker(
        "run",
        "-d",
        "--name",
        "mt-films",
        "--network",
        "mt-net",
        "--network-alias",
        "films",
        "-p",
        "18096:8096",
        "-e",
        "MINE=kept",
        "--restart",
        "always",
        "--label",
        "my=label",
        f"{STORE}/jellyfin/jellyfin:latest",
    )
    docker("exec", "mt-films", "sh", "-c", "echo precious > /data/file")
    docker("tag", "python:3.13-alpine", "postgres:16")
    docker("run", "-d", "--name", "mt-db", "postgres:16", "sleep", "9999")
    docker("run", "-d", "--name", "mt-evil", "--label", "x=<b>", "python:3.13-alpine", "sleep", "9999")

    found = {
        f["source"]: f for f in until(lambda: len(me.get("/api/found")[1]["found"]) >= 4 and me.get("/api/found")[1]["found"])
    }
    films = found.get("docker/mt-films", {})
    check(
        "it knows Jellyfin by its image",
        (films.get("app"), films.get("title"), films.get("habitat"), films.get("state"), films.get("id"))
        == ("jellyfin", "Jellyfin", "media", "on", None),
        films,
    )
    check("a database is a helper", found["docker/mt-db"]["helper"] is True)
    check("the hub does not list itself", not any("meadow" in s for s in found), list(found))

    bad = [
        ({"pick": {"source": "docker/nobody", "creature": "projelly"}}, "not there"),
        ({"pick": {"source": "docker/mt-films", "creature": "<x>"}}, "creature"),
        ({"pick": 5}, ""),
        ({}, "Choose"),
        ({"pick": {"source": "docker/mt-films", "creature": "projelly", "open": "javascript:alert(1)"}}, "http"),
        ({"pick": {"source": ["a"], "creature": "x"}}, ""),
        ({"drop": "docker/mt-films"}, "not on the map"),
    ]
    for body, word in bad:
        status, answer = me.post("/api/picks", body)
        check(
            f"a wrong choice gets a sentence: {json.dumps(body)[:60]}",
            status == 400 and word in answer["error"],
            (status, answer),
        )
    status, settings = me.post("/api/picks", {"pick": {"source": "docker/mt-films", "creature": "projelly"}})
    app = settings["apps"][0] if status == 200 else {}
    check(
        "a creature is picked for it",
        (app.get("id"), app.get("name"), app.get("action"), app.get("open"), app.get("machine"))
        == ("jellyfin", "Jellyfin", "docker/mt-films", "http://127.0.0.1:18096/", {"kind": "docker"}),
        settings,
    )
    check(
        "one creature stands for one thing",
        me.post("/api/picks", {"pick": {"source": "docker/mt-db", "creature": "projelly"}})[0] == 400,
    )
    me.post(
        "/api/picks", {"pick": {"source": "docker/mt-db", "creature": "padillo", "name": "Notes store", "needs": ["jellyfin"]}}
    )
    me.post("/api/picks", {"pick": {"source": "node/this", "creature": "rackox"}})
    me.post("/api/picks", {"pick": {"source": "web/http://127.0.0.1:1/", "creature": "giragraph", "name": "Elsewhere"}})
    seen = until(
        lambda: (s := me.get("/api/status")[1])["apps"]["elsewhere"]["up"] is False and s["apps"]["jellyfin"]["mem"] and s, 30
    )
    check(
        "up, with numbers",
        seen["apps"]["jellyfin"]["up"] is True
        and 0 < seen["apps"]["jellyfin"]["mem"] < 1
        and seen["apps"]["notes-store"]["up"] is True,
        seen["apps"],
    )
    check(
        "the server itself has its numbers",
        all(0 <= seen["apps"]["this-server"][k] <= 1 for k in ("cpu", "mem", "disk")),
        seen["apps"]["this-server"],
    )
    check("an address that does not answer is down", seen["apps"]["elsewhere"]["up"] is False)
    check("what is not picked is among the others", [o["name"] for o in seen["others"]] == ["mt-evil"], seen["others"])

    # Buttons
    check(
        "the buttons are off",
        me.get("/api/door")[1]["off"] == ["restart", "update", "logs", "notes", "errors"]
        and me.get("/api/door")[1]["apps"]["restart"] == [],
    )
    for action in ("restart", "update", "undo"):
        check(f"{action} is refused while it is off", me.act("docker/mt-films", action)[0] == 403)
    check("log lines are refused while they are off", me.get("/api/why?app=docker/mt-films")[0] == 403)
    check("patch notes are refused while they are off", me.get("/api/notes?app=docker/mt-films")[0] == 403)
    for what in ("restart", "update", "logs", "notes", "errors"):
        check(f"meadow allow {what}", meadow("allow", what).returncode == 0)
    check("then nothing is off", me.get("/api/door")[1]["off"] == [])
    status, log = me.get("/api/why?app=docker/mt-films")
    check("log lines come without the secret", status == 200 and log["lines"] and "hunter2" not in json.dumps(log), log)
    check(
        "an app that is not there can't be pressed",
        me.act("docker/nobody", "restart")[0] == 404 and me.act("../x", "restart")[0] == 404,
    )
    check("the hub itself can't be pressed", me.act("docker/meadow-helper-1", "restart")[0] == 404)
    start = docker("inspect", "-f", "{{.State.StartedAt}}", "mt-films")
    status, job = me.act("docker/mt-films", "restart")
    check("restart works", job.get("state") == "ok" and docker("inspect", "-f", "{{.State.StartedAt}}", "mt-films") != start, job)

    # An app that stops
    docker("stop", "-t", "1", "mt-films")
    check("a stopped app is down", until(lambda: me.get("/api/status")[1]["apps"]["jellyfin"]["up"] is False, 20))
    docker("start", "mt-films")
    check("and up again", until(lambda: me.get("/api/status")[1]["apps"]["jellyfin"]["up"] is True, 20))

    # An update, its undo, and one that does not work
    def update_waits():
        docker("restart", "-t", "5", "meadow-helper-1")
        check("a login outlives a restart", until(lambda: me.get("/api/status")[0] == 200, 20))
        return until(lambda: me.get("/api/door")[1].get("apps", {}).get("update", {}).get("docker/mt-films"), 40)

    old = docker("inspect", "-f", "{{.Id}}", "mt-films")
    image("jellyfin/jellyfin", "2.0", SERVE, "RUN mkdir /data\nVOLUME /data")
    waits = update_waits()
    check("it sees the newer image", bool(waits) and waits["from"] == "1.0" and waits["to"].startswith("build "), waits)
    check("the card may ask for patch notes", bool(waits) and waits["notes"] is True, waits)
    status, answer = me.get("/api/notes?app=docker/mt-films")
    check(
        "a project without notes gives none, and a sentence when nobody can be asked",
        status == 200 and answer["releases"] == [] or status == 502 and " " in answer["error"],
        (status, answer),
    )
    check("only the version shown can be taken", me.act("docker/mt-films", "update", version="build 00000000")[0] == 409)
    status, job = me.act("docker/mt-films", "update", version=waits["to"])
    now = json.loads(docker("inspect", "mt-films"))[0]
    env = dict(e.split("=", 1) for e in now["Config"]["Env"])
    check("the update works", job.get("state") == "ok" and now["Id"] != old and env["FROM_IMAGE"] == "2.0", (job, env))
    check(
        "what somebody chose is kept",
        env["MINE"] == "kept"
        and now["Config"]["Labels"]["my"] == "label"
        and now["HostConfig"]["RestartPolicy"]["Name"] == "always"
        and "films" in now["NetworkSettings"]["Networks"]["mt-net"]["Aliases"]
        and now["HostConfig"]["PortBindings"]["8096/tcp"][0]["HostPort"] == "18096",
        now["HostConfig"],
    )
    check("its data is still there", docker("exec", "mt-films", "cat", "/data/file") == "precious")
    undo = me.get("/api/door")[1]["apps"]["undo"].get("docker/mt-films")
    check("it can be undone", bool(undo) and undo["to"] == "1.0", undo)
    status, job = until(
        lambda: (r := me.act("docker/mt-films", "undo", version=undo["to"], copy=undo["copy"]))[0] != 429 and r, 30
    )
    now = json.loads(docker("inspect", "mt-films"))[0]
    check(
        "undo brings the old one back",
        job.get("state") == "ok" and now["Id"] == old and now["HostConfig"]["RestartPolicy"]["Name"] == "always",
        job,
    )
    check(
        "and nothing is left lying around",
        "before-update" not in docker("ps", "-a", "--format", "{{.Names}}") and "meadow-kept" not in docker("image", "ls"),
    )
    image("jellyfin/jellyfin", "3.0", ["sh", "-c", "exit 1"])
    waits = update_waits()
    status, job = me.act("docker/mt-films", "update", version=waits["to"])
    now = json.loads(docker("inspect", "mt-films"))[0]
    check(
        "an update that fails goes back by itself",
        job.get("state") == "failed"
        and "old one is back" in job["text"]
        and now["Id"] == old
        and now["State"]["Running"]
        and now["HostConfig"]["RestartPolicy"]["Name"] == "always",
        job,
    )
    check(
        "the history names all of it",
        [e["what"] for e in me.get("/api/history")[1]["entries"] if e["what"] != "stop"][:4]
        == ["update", "undo", "update", "restart"],
        me.get("/api/history"),
    )

    # The daily look for new errors: it learned what is usual when it was switched on above
    kept = Path(docker("volume", "inspect", "-f", "{{.Mountpoint}}", "meadow_secrets"), "errors.json")
    docker("restart", "-t", "5", "meadow-helper-1")
    check(
        "the daily look for errors learned first",
        until(lambda: kept.exists() and me.get("/api/door")[1].get("errors", 0) is None, 30),
    )
    docker("exec", "mt-films", "sh", "-c", "echo 'ERROR the disk is gone, password=hunter2' > /proc/1/fd/1")
    kept.write_text(re.sub(r'"last": [\d.]+', '"last": 1', kept.read_text()))
    docker("restart", "-t", "5", "meadow-helper-1")
    news = until(lambda: me.get("/api/door")[1].get("errors"), 30)
    check("then it tells what is new, without the secret", "the disk is gone" in str(news) and "hunter2" not in str(news), news)

    # Waking a computer, and running a regular job again
    door = me.get("/api/door")[1]
    check("neither shows until it is set up", door["wake"] is None and door["again"] == {}, door)
    pc = Computer()
    check("a wrong network card is refused", typed("wake on PC nonsense 172.17.0.250:445").returncode != 0)
    done = typed(f"wake on PC {pc.card} {pc.address}:445")
    check("a computer can be set up", done.returncode == 0, done.stdout + done.stderr)
    until(lambda: "pc/1" in [f["source"] for f in me.get("/api/found")[1]["found"]], 40)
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
    me.post("/api/picks", {"drop": "pc/1"})
    check("it can be switched off again", typed("wake off").returncode == 0 and me.get("/api/door")[1]["wake"] is None)

    docker(
        "run",
        "-d",
        "--name",
        "mt-chore",
        "--label",
        "a=b",
        "python:3.13-alpine",
        "sh",
        "-c",
        "[ -e /done ] || { touch /done; exit 3; }; sleep 3",
    )
    stubborn = "trap 'exit 1' TERM; sleep 999 & wait"
    docker("run", "-d", "--name", "mt-byhand", "python:3.13-alpine", "sh", "-c", stubborn)
    time.sleep(1)
    docker("stop", "mt-byhand")
    docker("restart", "-t", "5", "meadow-helper-1")
    failed_now = lambda: me.get("/api/door")[1].get("failed", {})
    check(
        "a job that failed shows without being named, and one that somebody stopped does not",
        until(lambda: list(failed_now()) == ["docker/mt-chore"], 20),
        failed_now(),
    )
    lines = [e["app"] for e in me.get("/api/history")[1]["entries"] if e["what"] == "job"]
    check("and it is in the history once", lines == ["docker/mt-chore"], lines)
    docker("rm", "mt-byhand")
    check("a job that is not there is refused", typed("again add mt-nothing").returncode != 0)
    check(
        "a container that does its work and ends can be set up",
        meadow("again", "add", "mt-chore", "Nightly backup").returncode == 0,
    )
    seen = lambda: me.get("/api/door")[1]["again"]["job/mt-chore"]
    check(
        "its last run did not work",
        until(lambda: seen()["state"] == "failed", 15) and seen()["title"] == "Nightly backup",
        seen(),
    )
    status, answer = me.act("job/mt-chore", "again")
    check("Run again starts it", status == 202 and seen()["state"] == "running", (status, answer, seen()))
    check("and nobody starts it twice", me.act("job/mt-chore", "again")[0] == 409)
    check("this time it works", until(lambda: seen()["state"] == "ok", 20), seen())
    check("another container cannot be started this way", me.act("job/mt-db", "again")[0] in (400, 403, 404, 409))
    check(
        "the history has it",
        me.get("/api/history")[1]["entries"][0]["name"] == "Nightly backup",
        me.get("/api/history")[1]["entries"][:2],
    )
    check("and it can be taken off", typed("again remove mt-chore").returncode == 0 and me.get("/api/door")[1]["again"] == {})

    # A mistake in the settings file
    volume = docker("volume", "inspect", "-f", "{{.Mountpoint}}", "meadow_settings")
    file = Path(volume, "settings.json")
    good = file.read_text()
    file.write_text(good.replace("[", "{", 1))
    seen = me.get("/api/status")[1]
    check(
        "a broken settings file: the map stays, the page says so",
        "jellyfin" in seen["apps"] and "settings file" in json.dumps(seen["problems"]),
        seen["problems"],
    )
    check("and nothing overwrites it", me.post("/api/picks", {"drop": "docker/mt-db"})[0] == 400)
    file.write_text(good)
    check("mended, it is fine again", me.get("/api/status")[1]["problems"] == [])
    status, settings = me.post("/api/picks", {"drop": "docker/mt-db"})
    check("a creature can be taken off the map", status == 200 and "notes-store" not in [a["id"] for a in settings["apps"]])

    # The settings file
    with tempfile.TemporaryDirectory() as folder:
        conf = Path(folder, "settings.conf")
        conf.write_text("[buttons]\nrestart = off\nlogs = off\n[app mt-dbb]\ncreature = Hoardle\n")
        bad = meadow("apply", str(conf))
        check(
            "a mistake in the settings file changes nothing and says its line",
            bad.returncode != 0
            and "Line 4" in bad.stderr
            and "Did you mean mt-db?" in bad.stderr
            and me.get("/api/door")[1]["apps"]["restart"],
            bad,
        )
        conf.write_text(
            "[map]\nbuilding names = on\n[run again]\nmt-chore = From the file\n[app mt-db]\ncreature = Hoardle\nname = The store\nplace = rose garden\n"
        )
        done = meadow("apply", str(conf))
        seen = me.get("/api/settings")[1]
        check(
            "the settings file puts an app on the map",
            done.returncode == 0
            and seen["look"]["labels"] is True
            and any(a["name"] == "The store" and a["creature"] == "hoardle" and a["habitat"] == "daily" for a in seen["apps"]),
            (done, seen),
        )
        me.post("/api/picks", {"drop": "docker/mt-db"})

    docker("rm", "-f", "mt-evil")
    docker("create", "--name", "mt-off", "python:3.13-alpine")
    until(lambda: "docker/mt-off" in [f["source"] for f in me.get("/api/found")[1]["found"]], 10)
    status, settings = me.post("/api/picks", {"pick": {"source": "docker/mt-off", "creature": "orchestrich"}})
    check(
        "one that is off when it is picked may sleep",
        settings["apps"][-1].get("sleeps") is True and not any(a.get("sleeps") for a in settings["apps"][:-1]),
        settings,
    )
    docker("rm", "mt-off")
    check(
        "one that is not there any more is gone, not down",
        until(lambda: (a := me.get("/api/status")[1]["apps"]["mt-off"]).get("gone") and a["up"] is None, 10),
    )

    # Passwords
    check("a short new password is refused", meadow("password", text="short\n").returncode != 0)
    meadow("password", text=PASSWORD + "x\n")
    check("a new password ends every login", me.get("/api/status")[0] == 401)
    check("the old one is over", me.login(PASSWORD)[0] == 401)
    meadow("password", text=PASSWORD + "\n")
    tries = [Visitor(PORT).login(f"wrong wrong {n}")[0] for n in range(6)]
    check("after five wrong ones even the right one waits", tries[-1] == 429 and me.login(PASSWORD)[0] == 429, tries)
    docker("restart", "-t", "5", "meadow-helper-1")
    logs = sh("docker", "logs", "meadow-helper-1")
    check("no password in the log", PASSWORD not in logs.stdout + logs.stderr)

    # What the two parts may do
    web, helper = (json.loads(docker("inspect", f"meadow-{part}-1"))[0] for part in ("web", "helper"))
    check(
        "only the helper has the Docker socket",
        "docker.sock" not in json.dumps(web["Mounts"]) and "docker.sock" in json.dumps(helper["Mounts"]),
    )
    check(
        "the helper has no network, the web part no rights",
        helper["HostConfig"]["NetworkMode"] == "none"
        and web["Config"]["User"] == "8090"
        and all(c["HostConfig"]["CapDrop"] == ["ALL"] and c["HostConfig"]["ReadonlyRootfs"] for c in (web, helper)),
    )
finally:
    sh("docker", "rm", "-f", "-v", *re.findall(r"mt-\S+", docker("ps", "-a", "--format", "{{.Names}}")))
    sh("docker", "network", "rm", "mt-net")
    sh("docker", "image", "rm", "mt-before", f"{STORE}/jellyfin/jellyfin:latest")
print(f"\n{len(failed)} failed" if failed else "\nall good")
sys.exit(bool(failed))
