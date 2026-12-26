"""What an update keeps and warns about, on a pretend Docker"""

import unittest

import docker_source


class Shelf(docker_source.Docker):
    """Containers by name, images by tag. Only what these tests need."""

    def __init__(self, changes=()):
        self.changes, self.said = list(changes), []
        self.shelf = {"app": "new", "app" + docker_source.KEPT: "old"}
        self.tags = {"app": "sha-old"}

    def call(self, method, path, body=None, wait=30, raw=False):
        self.said.append((method, path))
        if path.endswith("/changes"):
            return self.changes
        if path.startswith("/containers/json"):
            return [
                {"Id": i, "Names": [f"/{n}"], "State": "exited", "ImageID": f"sha-{i}", "Labels": {}}
                for n, i in self.shelf.items()
            ]
        where, _, name = path.partition("/rename?name=")
        number = where.split("/")[2]
        if method == "GET":
            return {"State": {"Running": True}, "Config": {"StopTimeout": 90}}
        if name:
            self.shelf = {name if i == number else n: i for n, i in self.shelf.items()}
        elif method == "DELETE" and path.startswith("/containers/"):
            self.shelf = {n: i for n, i in self.shelf.items() if i != number.split("?")[0]}
        elif method == "DELETE" and self.tags.pop(path.rpartition(":")[2], None) is None:
            raise docker_source.DockerError("no such image")
        return None

    def tag(self, build, repo, tag):
        self.tags[tag] = build


class Updates(unittest.TestCase):
    def test_files_that_would_stay_behind_are_named(self):
        def left(*files, mounts=("/config",)):
            docker = Shelf([{"Path": p, "Kind": k} for p, k in files])
            return docker.left_behind({"Id": "x", "Mounts": [{"Destination": m} for m in mounts]})

        self.assertEqual(left(), [])
        noise = ("/tmp/x", "/var/log/app.log", "/run/app.pid", "/app/__pycache__/a.pyc", "/etc/hosts", "/config")
        self.assertEqual(left(*((p, 1) for p in noise)), [])
        self.assertEqual(left(("/app", 0), ("/app/data", 1), ("/app/gone", 2)), left(("/app/data", 1)))
        [warning] = left(("/app", 0), ("/app/data", 1), ("/app/data/app.db", 1))
        self.assertIn("without them: /app/data/app.db.", warning)

    def test_the_older_one_makes_room_and_comes_back(self):
        docker = Shelf()
        docker.move_kept("app", "", docker_source.OLDER)
        self.assertEqual(docker.shelf, {"app": "new", "app.older-before-update": "old"})
        self.assertEqual(docker.tags, {"app.older": "sha-old"})
        docker.move_kept("app", docker_source.OLDER, "")
        self.assertEqual(docker.shelf, {"app": "new", "app-before-update": "old"})
        self.assertEqual(docker.tags, {"app": "sha-old"})
        docker.drop_kept("app")
        self.assertEqual((docker.shelf, docker.tags), ({"app": "new"}, {}))
        docker.move_kept("app", "", docker_source.OLDER)  # nothing there is no error

    def test_an_app_gets_time_to_stop(self):
        docker = Shelf()
        docker.halt("new")
        self.assertEqual(docker.said[-1], ("POST", "/containers/new/stop?t=90"))
