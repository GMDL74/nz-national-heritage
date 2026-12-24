"""Preserve the verified identity, dimensions, and integrity of the Weathers VC illustration."""
import hashlib
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
IMAGE = ROOT / "assets" / "weathers-vc-p05212-003.webp"
SHA256 = "3142006928448fa25c836d0e48fcca8eed87f9281601bf215fb96a95e6a372ba"

class WeathersPortraitTest(unittest.TestCase):
    def test_integrity_and_dimensions(self):
        data = IMAGE.read_bytes()
        self.assertEqual(hashlib.sha256(data).hexdigest(), SHA256)
        self.assertEqual(len(data), 6890)
        self.assertEqual(data[:4], b"RIFF")
        self.assertEqual(data[8:16], b"WEBPVP8 ")
        self.assertEqual(int.from_bytes(data[4:8], "little") + 8, len(data))
        self.assertEqual(data[23:26], b"\x9d\x01\x2a")
        self.assertEqual(int.from_bytes(data[26:28], "little") & 0x3fff, 560)
        self.assertEqual(int.from_bytes(data[28:30], "little") & 0x3fff, 778)

if __name__ == "__main__":
    unittest.main()
