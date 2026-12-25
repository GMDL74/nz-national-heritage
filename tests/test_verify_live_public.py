"""Offline synthetic tests of the representative public parity checker."""
import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("parity", Path(__file__).resolve().parents[1] / "tools/verify_live_public.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class LiveParityTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        for name in m.PATHS:
            path = self.root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(name.encode())
        self.calls = []
        self.lines = []

    def retrieve(self, url):
        self.calls.append(url)
        self.assertTrue(url.startswith(m.BASE))
        return (url.removeprefix(m.BASE) or "index.html").encode()

    def test_exact_match(self):
        m.verify(self.root, self.retrieve, self.lines.append)
        self.assertEqual(len(self.calls), len(m.PATHS))
        self.assertIn(m.BASE + "data/release.json", self.calls)
        self.assertIn(m.BASE + "records/a03d2744d340a3aa6ad0f48d.html", self.calls)
        self.assertIn(m.BASE + "assets/media/upham-auchinleck-1941.jpg", self.calls)
        self.assertIn(m.BASE + "assets/media/upham-platoon-1941.jpg", self.calls)
        self.assertIn(m.BASE + "assets/weathers-vc-p05212-003.webp", self.calls)
        self.assertIn(m.BASE + "assets/research-gateway.css", self.calls)
        self.assertEqual(self.calls[0], m.BASE)

    def test_stale_file_blocks_but_checks_remaining(self):
        def stale(url):
            return b"old" if url.endswith("data/release.json") else self.retrieve(url)
        with self.assertRaisesRegex(ValueError, "1 of"):
            m.verify(self.root, stale, self.lines.append)
        self.assertTrue(any(line.startswith("FAIL data/release.json") for line in self.lines))
        self.assertIn(m.BASE + "assets/site.css", self.calls)

    def test_missing_local_file_not_fetched(self):
        (self.root / "data/release.json").unlink()
        with self.assertRaises(ValueError):
            m.verify(self.root, self.retrieve, self.lines.append)
        self.assertNotIn(m.BASE + "data/release.json", self.calls)

    def test_fetch_rejects_redirect(self):
        with patch.object(m, "urlopen") as open_url:
            response = open_url.return_value.__enter__.return_value
            response.geturl.return_value = "https://example.org/"
            response.status = 200
            with self.assertRaises(ValueError):
                m.fetch(m.BASE)

    def test_fetch_rejects_oversize(self):
        with patch.object(m, "urlopen") as open_url, patch.object(m, "LIMIT", 2):
            response = open_url.return_value.__enter__.return_value
            response.geturl.return_value = m.BASE
            response.status = 200
            response.read.return_value = b"abc"
            with self.assertRaises(ValueError):
                m.fetch(m.BASE)

    def test_redirect_handler_blocks_before_following(self):
        from urllib.request import Request
        handler = m.RejectRedirect()
        for status in (301, 302, 303, 307, 308):
            with self.subTest(status=status):
                with self.assertRaisesRegex(ValueError, "Unexpected redirect"):
                    handler.redirect_request(Request(m.BASE), None, status,
                                             "Redirect", {}, "https://example.org/")

    def test_fetch_installs_rejecting_handler(self):
        with patch.object(m, "build_opener") as builder:
            m.urlopen(m.Request(m.BASE), timeout=20)
            self.assertIsInstance(builder.call_args.args[0], m.RejectRedirect)
            builder.return_value.open.assert_called_once()
