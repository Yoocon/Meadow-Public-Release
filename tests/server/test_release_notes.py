"""Patch notes: which project, which versions, the short version, and what happens when nobody answers."""

import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest import mock

import release_notes
from release_notes import Notes, Trouble, fetch, project, read, track


def release(version, text):
    return {"version": version, "time": 1, "text": text}


class ReleaseNotes(unittest.TestCase):
    def test_the_project_comes_from_the_link_in_the_image(self):
        for link, about in [
            ("https://github.com/jellyfin/jellyfin", "github.com/jellyfin/jellyfin"),
            ("https://github.com/owner/app.git", "github.com/owner/app"),
            ("https://codeberg.org/forgejo/forgejo/src/branch/main", "codeberg.org/forgejo/forgejo"),
            ("https://example.com/owner/app", None),
            ("https://github.com.evil.example/owner/app", None),
            ("https://github.com/../app", None),
            ("https://github.com/owner/app@evil", None),
            ("", None),
            (None, None),
        ]:
            self.assertEqual(project(link), about, link)

    def test_only_newer_versions_of_the_same_line(self):
        found = [release(v, f"- New thing number {v} for you") for v in ("17.0", "16.3", "16.2", "16.1")]
        self.assertEqual([r["version"] for r in read(found, "github.com/a/b", "16.1", "16-alpine")["releases"]], ["16.3", "16.2"])
        self.assertEqual(
            [r["version"] for r in read(found, "github.com/a/b", "16.1", "latest")["releases"]], ["17.0", "16.3", "16.2"]
        )
        self.assertEqual(track("v2"), (2,))
        self.assertTrue(read(found, "github.com/a/b", "15.0", "latest")["partly"])

    def test_the_short_version_sorts_and_leaves_out(self):
        text = """## Breaking changes
- The setting `OLD_NAME` is called NEW_NAME now by @someone in https://github.com/a/b/pull/1
## What's new
- feat: a calendar for the garden (#12)
- chore: bump something nobody sees
## Fixes
* Fixed a crash when the list is empty
<script>alert(1)</script>
Thank you to all sponsors of this release"""
        notes = read([release("2.0", text), release("1.0", "- Old thing that was new once")], "github.com/a/b", "1.0")
        self.assertEqual(notes["careful"], ["The setting OLD_NAME is called NEW_NAME now"])
        self.assertEqual(notes["new"], ["A calendar for the garden"])
        self.assertEqual(notes["fixed"], ["Fixed a crash when the list is empty"])
        self.assertEqual([r["version"] for r in notes["releases"]], ["2.0"])

    def test_it_asks_once_and_remembers_a_failure_for_a_while(self):
        asked = []
        notes = Notes(lambda about: asked.append(about) or [release("2.0", "- New: everything is better now")])
        for _ in range(3):
            self.assertEqual(notes.of("github.com/a/b", "1.0", "")["new"], ["New: everything is better now"])
        self.assertEqual(len(asked), 1)

        def away(about):
            asked.append(about)
            raise Trouble("away")

        notes = Notes(away)
        for _ in range(3):
            with self.assertRaises(Trouble):
                notes.of("github.com/a/c", "1.0", "")
        self.assertEqual(len(asked), 2)

    def test_what_a_site_can_answer(self):
        class Site(BaseHTTPRequestHandler):
            def do_GET(self):
                name = self.path.strip("/")
                if name == "moved/away":
                    self.send_response(302)
                    self.send_header("Location", "http://127.0.0.2:1/elsewhere")
                    self.end_headers()
                    return
                code = {"busy/site": 403, "no/such": 404, "broken/site": 500}.get(name, 200)
                rows = [
                    {"tag_name": "v1.2.0", "published_at": "2026-12-01T10:00:00Z", "body": "- New\u202e and shiny \x07thing"},
                    {"tag_name": "v1.3.0-rc1", "prerelease": True},
                    {"tag_name": "nightly", "body": "x"},
                ]
                self.send_response(code)
                self.end_headers()
                self.wfile.write(json.dumps(rows).encode() if name != "odd/site" else b"<html>")

            def log_message(self, *_):
                pass

        server = HTTPServer(("127.0.0.1", 0), Site)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with mock.patch.dict(release_notes.SITES, {"github.com": f"http://127.0.0.1:{server.server_port}/{{}}"}):
            found = fetch("github.com/a/b")
            self.assertEqual([(r["version"], r["text"]) for r in found], [("1.2.0", "- New and shiny thing")])
            self.assertEqual(fetch("github.com/no/such"), [])
            for name, words in [
                ("busy/site", "in an hour"),
                ("broken/site", "did not answer"),
                ("odd/site", "did not answer"),
                ("moved/away", "did not answer"),
            ]:
                with self.assertRaisesRegex(Trouble, words):
                    fetch(f"github.com/{name}")
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    unittest.main()
