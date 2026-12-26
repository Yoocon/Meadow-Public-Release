"""Jobs that ended with an error: noticed once, over when the next run works, and nobody hears of what somebody stopped"""

import json
import tempfile
import time
import unittest

from docker_source import Docker
from failures import NEWS, Failures
from proxmox_source import Proxmox


class Noticed(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path, self.now = f"{folder.name}/failed.json", 1_000_000
        self.jobs = Failures(self.path, lambda: self.now)

    def failed(self, at):
        return {"docker/copy": {"name": "copy", "at": at}}

    def test_once_until_a_run_works(self):
        line = self.jobs.look(self.failed(self.now - 60))
        self.assertEqual([(e["app"], e["what"], e["ok"]) for e in line], [("docker/copy", "job", False)])
        self.assertEqual(self.jobs.look(self.failed(self.now - 60)), [])
        self.assertEqual(Failures(self.path, lambda: self.now).look(self.failed(self.now - 60)), [])  # after a restart
        self.assertEqual(self.jobs.look({}, ["docker/copy"]), [])
        self.assertIn("docker/copy", self.jobs.open())  # it runs, so nobody knows yet
        self.jobs.look({})
        self.assertEqual(self.jobs.open(), {})

    def test_old_news_and_what_somebody_stopped_are_left_out(self):
        self.assertEqual(self.jobs.look(self.failed(self.now - NEWS - 1)), [])
        self.assertEqual(self.jobs.look(self.failed(self.now - 5), (), lambda key: True), [])
        self.assertEqual(self.jobs.open(), {})
        self.jobs.look(self.failed(self.now - 5))
        self.assertEqual(self.jobs.open(), {})  # asked only once

    def test_one_that_fails_every_minute_does_not_fill_the_history(self):
        lines = []
        for _ in range(60):
            self.now += 60
            lines += self.jobs.look(self.failed(self.now))
        self.assertEqual(len(lines), 1)


class Containers(Docker):
    """name: (exit code, restart policy, was it stopped)"""

    def __init__(self, **them):
        super().__init__("nowhere")
        self.them = them

    def rows(self):
        return [
            {"Id": n, "Names": [f"/{n}"], "State": "exited" if code is not None else "running", "Status": f"Exited ({code}) x"}
            for n, (code, *_) in self.them.items()
        ]

    def call(self, method, path, body=None, wait=30, raw=False):
        if path.startswith("/events"):
            return b'{"Action":"kill"}' if any(stopped and n in path for n, (_, _, stopped) in self.them.items()) else b""
        code, policy, _ = self.them[path.split("/")[2]]
        ended = time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime())
        return {
            "Id": path.split("/")[2],
            "Config": {},
            "HostConfig": {"RestartPolicy": {"Name": policy}},
            "State": {"ExitCode": code, "FinishedAt": ended},
        }


class Sources(unittest.TestCase):
    def test_docker_only_names_jobs(self):
        docker = Containers(
            copy=(3, "no", False),
            byhand=(1, "no", True),
            app=(1, "unless-stopped", False),
            fine=(0, "no", False),
            works=(None, "no", 0),
            term=(143, "", 1),
        )
        failed, running = docker.failed()
        self.assertEqual((sorted(failed), running), (["docker/byhand", "docker/copy"], ["docker/works"]))
        self.assertEqual([docker.was_stopped(f"docker/{n}") for n in ("copy", "byhand")], [False, True])

    def test_two_backup_jobs_of_proxmox_are_told_apart(self):
        tasks = [
            ("a1", 10, 20, "job errors"),
            ("b1", 30, 40, "OK"),
            ("c1", 50, 60, "interrupted by signal"),
            ("d1", 70, 80, "WARNINGS: 2"),
        ]

        class Tasks(Proxmox):
            def rows(self):
                return [{"id": "node/pve", "type": "node", "node": "pve", "status": "online"}]

            def call(self, method, path, wait=10):
                if "/log" in path:
                    return [{"t": f"INFO: starting new backup job: vzdump --storage {path.split('/')[4][0]}"}]
                return [
                    {"upid": u, "node": "pve", "id": "", "starttime": s, **({"endtime": e, "status": how} if e else {})}
                    for u, s, e, how in tasks
                ]

        proxmox = Tasks("https://127.0.0.1:1", "nowhere")
        failed, running = proxmox.failed_backups()
        self.assertEqual([(j["name"], j["at"]) for j in failed.values()], [("Backup", 20)])
        self.assertNotIn("storage", json.dumps(failed))
        tasks.append(("a2", 90, None, None))
        self.assertEqual(proxmox.failed_backups(), ({}, list(failed)))
        tasks[-1] = ("a2", 90, 95, "OK")
        self.assertEqual(proxmox.failed_backups(), ({}, []))

    def test_a_backup_that_failed_before_it_said_which_is_over_when_one_to_that_storage_works(self):
        logs = {"a1": "TASK ERROR: could not activate storage 'nas': it is not online"}
        tasks = [("a1", 10, 20, "could not activate storage 'nas': it is not online")]

        class Tasks(Proxmox):
            def rows(self):
                return [{"id": "node/pve", "type": "node", "node": "pve", "status": "online"}]

            def call(self, method, path, wait=10):
                if "/log" in path:
                    return [{"t": logs[path.split("/")[4]]}]
                return [
                    {"upid": u, "node": "pve", "id": "", "starttime": s, "endtime": e, "status": how} for u, s, e, how in tasks
                ]

        proxmox = Tasks("https://127.0.0.1:1", "nowhere")
        self.assertEqual([j["at"] for j in proxmox.failed_backups()[0].values()], [20])
        logs["b1"] = "INFO: starting new backup job: vzdump --all 1 --storage local"
        tasks.append(("b1", 30, 40, "OK"))
        self.assertEqual(len(proxmox.failed_backups()[0]), 1)  # another job, to another storage
        logs["a2"] = "INFO: starting new backup job: vzdump --all 1 --storage nas --quiet 1"
        tasks.append(("a2", 50, 60, "OK"))
        self.assertEqual(proxmox.failed_backups(), ({}, []))
