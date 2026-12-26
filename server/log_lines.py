"""What's wrong: the last few log lines of one app, with everything secret taken out.

Taking secrets out is a filter, and no filter is perfect. So it rather hides too much: a line that talks about a
password keeps only its beginning, and long random looking words go wherever they stand.
"""

import re

READ, SHOWN, LONGEST = 200, 12, 220  # lines read, lines shown, characters of a line
TOO_LONG = 2000  # a longer line is not shown at all: the patterns would take seconds, and cutting it first could split a secret
GONE = "[hidden]"

TROUBLE = re.compile(
    r"\b(error|err|fail\w*|fatal|panic|exception|traceback|critical|crit|denied|refused|timed? ?out|unreachable|unhealthy|"
    r"corrupt\w*|no space|out of memory|oom|killed|cannot|can't|could not|unable)\b",
    re.I,
)

HIDE = [
    (re.compile(pattern, re.I), put)
    for pattern, put in [
        (r"\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07]*\x07", ""),  # colours
        (r"[\x00-\x08\x0b-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]", " "),  # invisible characters
        (
            r"([a-z][a-z0-9+.-]*://)[^\s/@]*@",
            rf"\1{GONE}@",
        ),  # user:password@host. First, as the next one stops at a password like "mypass1"
        (
            r"((?:pass(?:word|wd|phrase|code)?|pwd|secret|credentials?|private.?key|seed|otp|one.time.\w+|2fa)s?\b).*",
            rf"\1 {GONE}",
        ),
        (r"\b((?:proxy-)?authorization|cookie|set-cookie)\b.*", rf"\1 {GONE}"),
        (r"\b(bearer|basic|digest)\s+\S+", rf"\1 {GONE}"),
        (
            r"((?:api|access|auth|client|session|refresh|encryption|x)?[-_. ]?(?:key|token|sid|session|signature|jwt|hash|salt|nonce|pin|code))"
            r"(['\"]?\s*[:=]\s*)['\"]?[^\s'\",;&}]+",
            rf"\1\2{GONE}",
        ),
        (r"([a-z][a-z0-9+.-]*://[^\s?#]*)[?#]\S*", rf"\1?{GONE}"),  # everything after ? in an address
        (r"([?&][\w.-]+)=[^\s&]+", rf"\1={GONE}"),
        (
            r"\b(key|token|jwt|signature|sid|bearer)(\s+(?:is|was)\s+|\s+(?=\S*\d)(?=\S{6}))\S+",
            rf"\1\2{GONE}",
        ),  # "token is abc", "token abc123"
        (r"\b(?:sk|pk|rk|ghp|gho|ghs|glpat|xox[a-z]|tskey|akia|eyj)[-_]?[\w.-]{8,}", GONE),  # well known kinds of keys
        (r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", "[address]"),
        (r"\b\d{1,3}(?:\.\d{1,3}){3}\b", "[address]"),
        (
            r"(?<![\w:])(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})?::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})?|(?:[0-9a-f]{2}:){5}[0-9a-f]{2})(?:%\w+)?(?![\w:])",
            "[address]",
        ),  # IPv6, and the address of a network card
        (r"(?<![\w/.-])(?=[\w+=-]*\d)(?=[\w+=-]*[a-z])[\w+=-]{20,}", GONE),  # long and random looking
        (r"[0-9a-f]{16,}", GONE),
        (r"[A-Za-z0-9+/]{40,}={0,2}", GONE),
    ]
]


def clean(line):
    if len(line) > TOO_LONG:
        return "[long line]"
    for pattern, put in HIDE:
        line = pattern.sub(put, line)
    line = re.sub(r"\s+", " ", line).strip()
    return line if len(line) <= LONGEST else line[:LONGEST].rstrip() + "…"


def pick(text):
    """The newest lines that mention trouble, or simply the newest ones. Cleaned as a whole line, and only then cut."""
    lines = [line for line in map(clean, text.splitlines()) if line]
    bad = [line for line in lines if TROUBLE.search(line)]
    return {"trouble": bool(bad), "lines": (bad or lines)[-SHOWN:]}
