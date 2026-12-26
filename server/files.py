"""Small files, written whole or not at all."""

import json
import os
import tempfile


def read_json(path, empty):
    """What the file holds. `empty` when there is none. A broken file raises ValueError."""
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return empty


def write_whole(path, data):
    """Only this program's own user can read the file."""
    handle, draft = tempfile.mkstemp(dir=os.path.dirname(path), prefix=".new-")
    try:
        with os.fdopen(handle, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.replace(draft, path)
    except BaseException:
        os.unlink(draft)
        raise


def write_json(path, value):
    write_whole(path, json.dumps(value, indent=2, ensure_ascii=False).encode() + b"\n")
