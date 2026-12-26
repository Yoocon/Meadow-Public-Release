"""The machine that this runs on: how busy, how full, how warm. Read from /proc and /sys, which a container sees too."""

import os
import re
import time
from pathlib import Path

CHIPS = ("coretemp", "k10temp", "zenpower", "cpu_thermal", "acpitz")  # the ones that measure the processor, best first


def cpu_times(text):
    """(busy, all) from the first line of /proc/stat."""
    numbers = [int(n) for n in text.splitlines()[0].split()[1:9]]
    return sum(numbers) - numbers[3] - numbers[4], sum(numbers)


class Box:
    def __init__(self, disk, root="/"):
        self.disk, self.root, self.before = disk, Path(root), None

    def read(self, path):
        return (self.root / path).read_text()

    def cpu(self):
        now = cpu_times(self.read("proc/stat"))
        before, self.before = self.before, now
        if before is None:  # the first time there is nothing to compare with
            time.sleep(0.2)
            return self.cpu()
        return (now[0] - before[0]) / (now[1] - before[1]) if now[1] > before[1] else None

    def heat(self):
        """The warmest sensor of the processor in degrees Celsius, or None. `limit` is where its maker says too hot."""
        found = {}
        for chip in (self.root / "sys/class/hwmon").glob("hwmon*"):
            try:
                name = (chip / "name").read_text().strip()
                degrees = [int(f.read_text()) / 1000 for f in chip.glob("temp*_input")]
                limits = [int(f.read_text()) / 1000 for f in chip.glob("temp*_crit")]
            except (OSError, ValueError):
                continue
            if name in CHIPS and degrees:
                found[name] = (max(degrees), next((x for x in sorted(limits) if 60 <= x <= 125), None))
        return next((found[name] for name in CHIPS if name in found), (None, None))

    def numbers(self):
        memory = {k: int(v) for k, v in re.findall(r"^(\w+):\s+(\d+)", self.read("proc/meminfo"), re.M)}
        space = os.statvfs(self.disk)
        used = space.f_blocks - space.f_bfree
        return {
            "cpu": self.cpu(),
            "mem": 1 - memory["MemAvailable"] / memory["MemTotal"],
            "disk": used / (used + space.f_bavail),
            "uptime": float(self.read("proc/uptime").split()[0]),
        }
