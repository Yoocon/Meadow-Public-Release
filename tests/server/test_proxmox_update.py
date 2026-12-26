"""The part that updates on Proxmox: when a backup may take its container's place by itself."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "proxmox"))
from update import stays


class Stays(unittest.TestCase):
    def test_disks_on_two_storages_are_not_put_back_on_one(self):
        ct = {"rootfs": "local-lvm:vm-105-disk-0,size=4G", "mp1": "/srv/shared,mp=/mnt/shared", "snapshots": []}
        self.assertIsNone(stays(ct))
        self.assertIsNone(stays({**ct, "mp0": "local-lvm:vm-105-disk-1,mp=/data,backup=1,size=1G"}))
        self.assertIn("more than one storage", stays({**ct, "mp0": "tank:subvol-105-disk-0,mp=/data,backup=1,size=1G"}))


if __name__ == "__main__":
    unittest.main()
