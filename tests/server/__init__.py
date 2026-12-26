"""Tests of the server's parts, without a server: python3 -m unittest discover tests"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "server"))
