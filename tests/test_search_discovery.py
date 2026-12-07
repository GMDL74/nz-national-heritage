"""Regression checks for public HTML discovery."""
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("discovery", Path(__file__).resolve().parents[1] / "tools/search_discovery.py")
d = importlib.util.module_from_spec(spec)
spec.loader.exec_module(d)

class DiscoveryTests(unittest.TestCase):
    def test_reachability(self):
        b = d.BASE
        graph = {b: ["collections/a.html#intro", "https://example.org/"], b+"collections/a.html": ["../records/a.html?x=1", "../index.html"], b+"records/a.html": [], b+"orphan.html": []}
        self.assertEqual(d.reachable_pages(graph), {b,b+"collections/a.html",b+"records/a.html"})
    def test_links_only(self):
        h = d.Head()
        h.feed('<a href="a.html">A</a><a rel="nofollow" href="b.html">B</a><link href="c.html"><form action="d.html"></form>')
        self.assertEqual(h.links, ["a.html"])
    def test_sitemap_rejects_external_and_private_paths(self):
        for url in ("https://example.org/a.html", d.BASE+"tools/a.html", d.BASE+"index.html"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                d.sitemap_urls(f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{url}</loc></url></urlset>')

if __name__ == "__main__":
    unittest.main()
