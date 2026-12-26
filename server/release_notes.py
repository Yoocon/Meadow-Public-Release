"""Patch notes: what the makers of an app wrote about its newer versions, fetched from their release page and shortened.

This is the only part of the hub that asks somebody outside, and only after "meadow allow notes": GitHub or Codeberg, about
the app whose notes somebody opens. They see the address of your network and which project was asked for, nothing else.

The short version comes from fixed rules: it can only repeat lines that the makers wrote, never add one. The texts are
written by strangers. They are cut to a safe length, stripped of invisible characters and links, and only ever shown as
plain text."""

import json
import re
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime
from urllib.parse import urlsplit

LONGEST, MOST = 12000, 20  # characters of one release, releases of one app
SHOWN = {"careful": 6, "security": 3, "new": 5, "fixed": 3}
FRESH, AGAIN = 3 * 3600, 600  # seconds an answer is good for, and a failure
SITES = {
    "github.com": "https://api.github.com/repos/{}/releases?per_page=30",
    "codeberg.org": "https://codeberg.org/api/v1/repos/{}/releases?limit=30",
}

HIDDEN = re.compile(r"[\x00-\x08\x0b-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]")
WORDS = {  # checked in this order
    "careful": r"breaking|\bmust (now|be|update|change|run|set)\b|action required|manual (step|action|change|migration)"
    r"|before (you )?(updat|upgrad)|upgrade (note|step)|no longer (support|work|available|include|compatible)"
    r"|(dropp|remov)\w* support|not compatible|incompatible|requires? (at least|a newer|version|php|postgres|node|java|docker)",
    "security": r"CVE-\d|GHSA-|vulnerab|\bsecurity\b",
    "skip": r"contributor|dependenc|\bdeps\b|\bchores?\b|translat|i18n|weblate|documentation|\bdocs\b|full changelog|checksum|sha-?256"
    r"|\bci\b|internal|sponsor|thank|\bdonat|download|\basset|\brefactor|\btests?\b|maintenance",
    "fixed": r"\bfix|\bbugs?\b|resolved|\bissues?\b",
    "new": r"\bnew\b|\badd|feature|highlight|improv|enhanc|introduc|support|\bchang(e|ed|es)\b|\bupdated?\b",
}
WORDS = {kind: re.compile(words, re.I) for kind, words in WORDS.items()}
# Said in every release, so it says nothing about this one
ALWAYS = re.compile(
    r"newsletter|donat|sponsor|\bPGP\b|signature|(install\w*|upgrade) instructions|follow this link|was created on"
    r"|\bthank|sha-?256|^[\w.-]+: \S+$|^security (fixes|updates?)$",
    re.I,
)
COMMIT = {"feat": "new", "fix": "fixed", "perf": "new", "security": "security"}
COMMITTED = re.compile(r"(feat|fix|perf|security|chore|ci|docs|build|refactor|test|style|revert)(?:\([^)]*\))?(!)?:\s+(.*)", re.I)


# ── Versions and projects ────────────────────────────────────────────────────
def num(version):
    """'v7.1.2.11103' is (7, 1, 2, 11103), and () when there is no number like 1.2 in it."""
    found = re.search(r"\d+(?:\.\d+)+", str(version or ""))
    return tuple(int(n) for n in found[0].split(".")[:6]) if found else ()


def newer(a, b):
    longest = max(len(a), len(b))
    return a + (0,) * (longest - len(a)) > b + (0,) * (longest - len(b))


def track(tag):
    """An image called "postgres:16-alpine" only ever gets 16.x: (16,). One without a number gets everything."""
    found = re.match(r"v?(\d+(?:\.\d+)*)", tag or "")
    return tuple(int(n) for n in found[1].split(".")) if found else ()


def project(link):
    """ "github.com/owner/name" from the link in an image, or None."""
    found = re.match(
        r"(?:https?|git)://(?:www\.)?(github\.com|codeberg\.org)/([\w.-]{1,100})/([\w.-]{1,100}?)(?:\.git)?(?:[/#?].*)?$",
        link or "",
    )
    return "/".join(found.groups()) if found and ".." not in found[0] else None


# ── Asking ───────────────────────────────────────────────────────────────────
class SameHost(urllib.request.HTTPRedirectHandler):
    """A project that moved is found again, but nobody is sent somewhere else."""

    def redirect_request(self, request, reply, code, text, headers, url):
        same = urlsplit(url)[:2] == urlsplit(request.full_url)[:2]
        return super().redirect_request(request, reply, code, text, headers, url) if same else None


class Trouble(Exception):
    """A sentence for the person who asked."""


def fetch(about):
    """[{"version", "time", "text"}], newest first, without drafts and trial versions."""
    site, _, name = about.partition("/")
    ask = urllib.request.Request(SITES[site].format(name), headers={"User-Agent": "meadow", "Accept": "application/json"})
    try:
        with urllib.request.build_opener(SameHost).open(ask, timeout=12) as answer:
            found = json.loads(answer.read(8_000_000))
    except urllib.error.HTTPError as e:
        if e.code in (403, 429):
            raise Trouble(f"{site} takes no more questions from your network right now. Try again in an hour.") from e
        if e.code == 404:
            return []
        raise Trouble(f"{site} did not answer. Try again later.") from e
    except (OSError, ValueError) as e:
        raise Trouble(f"{site} did not answer. Try again later.") from e
    out = []
    for r in found if isinstance(found, list) else []:
        if r.get("draft") or r.get("prerelease") or not num(r.get("tag_name")):
            continue
        try:
            at = int(datetime.fromisoformat(str(r["published_at"]).replace("Z", "+00:00")).timestamp())
        except (KeyError, ValueError):
            at = 0
        version = re.sub(r"^(release-|v)", "", str(r["tag_name"]))[:40]
        out.append({"version": version, "time": at, "text": HIDDEN.sub("", str(r.get("body") or ""))[:LONGEST].strip()})
    return sorted(out, key=lambda r: num(r["version"]), reverse=True)


class Notes:
    """Asks for each project at most every few hours, however many people look."""

    def __init__(self, fetch=fetch):
        self.fetch, self.lock, self.kept = fetch, threading.Lock(), {}

    def of(self, about, version, tag):
        """What the page shows: `about` = "github.com/owner/name", `version` = the one that runs, `tag` = of its image."""
        with self.lock:
            until, found = self.kept.get(about, (0, None))
            if time.monotonic() >= until:
                try:
                    found, long = self.fetch(about), FRESH
                except Trouble as e:
                    found, long = e, AGAIN
                self.kept[about] = (time.monotonic() + long, found)
        if isinstance(found, Trouble):
            raise found
        return read(found, about, version, tag)


# ── The short version ────────────────────────────────────────────────────────
def clean(line):
    """One line without markup, links, names of helpers and issue numbers."""
    line = re.sub(r"<!--.*?-->|</?[a-zA-Z][^>]*>|!\[[^\]]*\]\([^)]*\)", "", line)
    line = re.sub(r"\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])", r"\1", line)
    line = re.sub(r"\s+by @[\w\[\]-]+.*$|\(?\bhttps?://\S+|@[\w-]+", "", line)
    line = re.sub(
        r"\s*[(\[]?(?:(?:close[sd]?|fix(?:es|ed)?|see|issue|PR)\s+)?(?:[\w-]+/[\w-]+)?#\d+[)\]]?[,;]?", "", line, flags=re.I
    )
    line = re.sub(r"^(?:Issue|PR|Discussion) \d+ \((.*)\)(?: reported.*)?$", r"\1", line.strip(" \t-+*#>•"))
    line = re.sub(r",? (?:found|reported|contributed|suggested)(?: by .*)?$", "", line)
    line = re.sub(r"^\(?[0-9a-f]{7,40}\)?:?\s+|\s*\([0-9a-f]{7,40}\)", "", line)
    return re.sub(r"\s+", " ", re.sub(r"[`*]|__", "", line)).strip(" \t-+#>•:,")


def plain(text):
    """A whole text for reading: headings, bold and links become ordinary words."""
    text = re.sub(r"<!--.*?-->|!\[[^\]]*\]\([^)]*\)", "", text, flags=re.S)
    text = re.sub(r"\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])", r"\1", text)
    text = re.sub(r"^#{1,6}\s+|\*\*|__|`", "", text, flags=re.M)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def kind_of(text):
    return next((kind for kind, words in WORDS.items() if words.search(text)), None)


def points(text):
    """(kind, line) for every line that says something about this version.

    A list item counts by its own words or by the heading above it. Running text only counts when it warns about
    something itself, because the rest of it is mostly greetings."""
    under, fence = None, None
    for raw in text.splitlines():
        line, says = raw.strip(), clean(raw)
        mark = re.match(r"(`{3,})[^`]*$|(~{3,})", line)  # not ```a word```, which opens nothing
        if fence:  # only the same sign closes it, at least as long and alone on its line
            if mark and line.startswith(fence) and not line.strip(fence[0]):
                fence = None
        elif mark:
            fence = mark[1] or mark[2]
        elif re.match(r"#{1,6}\s", line) or re.fullmatch(r"(\*\*|__).{1,60}(\*\*|__):?", line):
            under = kind_of(says)
        elif len(says) >= 12 and not ALWAYS.search(says):
            commit = COMMITTED.fullmatch(says)
            says = commit[3] if commit else says
            own = "careful" if commit and commit[2] else COMMIT.get(commit[1].lower(), "skip") if commit else None
            warns = next((k for k in ("careful", "security") if WORDS[k].search(says)), None)
            listed = re.match(r"[-*+•]\s|\d+[.)]\s", line)
            kind = warns or own or ((under or kind_of(says)) if listed or under == "careful" else None)
            if says and kind and kind != "skip":
                yield kind, says[0].upper() + says[1:]


def shorten(line, most=180):
    if len(line) <= most:
        return line
    end = line.rfind(". ", 60, most)
    return line[: end + 1] if end > 0 else line[:most].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def read(found, about, version, tag=""):
    """The marked lines of all versions after `version`, then the full texts."""
    line = track(tag)
    fits = [r for r in found if num(r["version"])[: len(line)] == line] if line else found
    ahead = [r for r in fits if newer(num(r["version"]), num(version))]
    short, more = {kind: [] for kind in SHOWN}, set()
    for release in ahead[:MOST]:
        for kind, says in points(release["text"]):
            says = shorten(says)
            if says in short[kind]:
                continue
            if len(short[kind]) < SHOWN[kind]:
                short[kind].append(says)
            elif kind == "careful":
                more.add(says)
    return {
        "from": version,
        "page": f"https://{about}/releases",
        "partly": len(ahead) > MOST
        or bool(ahead)
        and len(ahead) == len(found),  # the list does not reach back to the one that runs
        "more": len(more),
        **short,
        "releases": [{**r, "text": plain(r["text"])} for r in ahead[:MOST] if r["text"]],
    }
