#!/usr/bin/env python3
"""Update, undo, a broken version, removal, and "docker compose up -d" alone: test_docker_life.py <folder of the package> <port>
Run it on a machine with Docker and without the hub."""

import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from visitor import Visitor, check, failed, until

PACKAGE, PORT, PASSWORD = Path(sys.argv[1]).resolve(), int(sys.argv[2]), "correct horse 2"
NOW, NEXT = (PACKAGE / "VERSION").read_text().strip(), "9.9.9"


def sh(*words, **more):
    return subprocess.run(words, capture_output=True, text=True, **more)


def version(number, spoil=False):
    folder = Path(tempfile.mkdtemp(), "hub")
    shutil.copytree(PACKAGE, folder)
    (folder / "VERSION").write_text(f"{number}\n")
    if spoil:
        (folder / "server/web.py").write_text("raise SystemExit(1)\n")
        tool = folder / "meadow"
        tool.write_text(tool.read_text().replace("{1..60}", "{1..5}"))
    return folder


def install(folder, *more, password=""):
    return sh(
        str(folder / "install.sh"),
        "--port",
        str(PORT),
        *more,
        env={
            "PATH": "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
            "HOME": "/root",
            "MEADOW_PASSWORD": password,
        },
        stdin=subprocess.DEVNULL,
    )


def things():
    return {
        kind: [x for x in sh("docker", kind, "ls", *more, "--format", form).stdout.split() if not x.startswith("mt-")]
        for kind, more, form in (
            ("container", ["-a"], "{{.Names}}"),
            ("volume", [], "{{.Name}}"),
            ("network", [], "{{.Name}}"),
            ("image", [], "{{.Repository}}:{{.Tag}}"),
        )
    }


before = things()
me = Visitor(PORT)
try:
    done = install(PACKAGE, password="short")
    check(
        "a short password is refused before anything is made",
        done.returncode != 0
        and {k: sorted(v) for k, v in things().items()} == {k: sorted(v) for k, v in before.items()}
        and not Path("/opt/meadow").exists(),
        (done, things()),
    )
    done = install(PACKAGE)
    made_up = re.search(r"Your password: (\S+)", done.stdout)
    check(
        "without a password it makes one up and shows it once",
        done.returncode == 0 and bool(made_up) and me.login(made_up[1])[0] == 200,
        done.stdout + done.stderr,
    )
    sh("meadow", "password", input=PASSWORD + "\n")
    me.login(PASSWORD)
    me.post("/api/picks", {"pick": {"source": "node/this", "creature": "rackox"}})
    sh("meadow", "allow", "restart")
    done = install(version(NEXT))
    check(
        "an update keeps password, choices and switches",
        done.returncode == 0
        and NEXT in sh("meadow", "status").stdout
        and me.login(PASSWORD)[0] == 200
        and len(me.get("/api/settings")[1]["apps"]) == 1
        and "restart" not in me.get("/api/door")[1]["off"],
        done.stdout + done.stderr,
    )
    done = install(version("1.0.2", spoil=True))
    check(
        "a version that does not start is taken back",
        done.returncode != 0 and f"yes (version {NEXT}" in sh("meadow", "status").stdout and me.login(PASSWORD)[0] == 200,
        done.stdout + done.stderr,
    )
    done = sh("meadow", "undo")
    check(
        "meadow undo goes to the version before",
        done.returncode == 0 and f"yes (version {NOW}" in sh("meadow", "status").stdout and me.login(PASSWORD)[0] == 200,
        done.stdout + done.stderr,
    )
    check("the terminal is not for root", sh("meadow", "terminal", "on", "--user", "root").returncode != 0)
    done = sh("meadow", "remove", input="no\n")
    check("remove asks first", done.returncode != 0 and me.get("/health")[0] == 200)
    done = sh("meadow", "remove", input="yes\n")
    left = {k: sorted(set(v) - set(before[k])) for k, v in things().items()}
    check(
        "removing leaves nothing behind",
        done.returncode == 0
        and not any(left.values())
        and not any(Path(p).exists() for p in ("/opt/meadow", "/etc/meadow", "/usr/local/bin/meadow")),
        (left, done.stderr),
    )

    alone = ["docker", "compose", "--project-directory", str(PACKAGE), "-f", str(PACKAGE / "compose.yaml")]
    done = sh(*alone, "up", "-d", "--build", env={"PATH": "/usr/bin:/bin", "HOME": "/root", "MEADOW_PORT": str(PORT)})
    said = until(lambda: re.search(r"password for the hub is:\s+(\S+)", sh(*alone, "logs", "helper").stdout), 30)
    check(
        "docker compose up alone works, the password is in the log once",
        done.returncode == 0 and bool(said) and until(lambda: me.get("/health")[0] == 200, 20) and me.login(said[1])[0] == 200,
        done.stderr[-500:],
    )
    sh(*alone, "down", "--volumes", "--rmi", "all")
finally:
    if Path("/usr/local/bin/meadow").exists():
        sh("meadow", "remove", "--yes")
print(f"\n{len(failed)} failed" if failed else "\nall good")
sys.exit(bool(failed))
