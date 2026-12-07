"""Regression checks for public HTML discovery."""
import importlib.util
from pathlib import Path
import unittest
import hashlib
from unittest.mock import patch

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

    def test_runtime_probes_are_existing_public_files(self):
        runtime=d.runtime_fingerprints()
        self.assertEqual(len(runtime),len(d.RUNTIME_PATHS))
        self.assertIn(d.BASE+"assets/search.js",runtime)
        self.assertIn(d.BASE+"data/release.json",runtime)
        self.assertTrue(all(len(sha)==64 for sha in runtime.values()))
    def test_asset_only_release_still_checks_live_files(self):
        base=d.BASE
        content={base:b"home",base+"search.html":b"search",base+"research-directory.html":b"directory",base+"assets/search.js":b"current runtime"}
        pages={u:hashlib.sha256(raw).hexdigest() for u,raw in content.items() if not u.endswith(".js")}
        runtime={base+"assets/search.js":hashlib.sha256(content[base+"assets/search.js"]).hexdigest()}
        content[base+"sitemap.xml"]=('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+u+'</loc></url>' for u in pages)+'</urlset>').encode()
        content[base+d.KEY+".txt"]=d.KEY.encode()
        with patch.object(d,"fetch",side_effect=content.__getitem__) as fetch,patch.object(d.time,"sleep"):
            d.verify_live(pages,[],runtime)
            self.assertIn(base+"assets/search.js",[c.args[0] for c in fetch.call_args_list])
        content[base+"assets/search.js"]=b"stale runtime"
        with patch.object(d,"fetch",side_effect=content.__getitem__),patch.object(d.time,"sleep"):
            with self.assertRaisesRegex(ValueError,"Live runtime file differs"):
                d.verify_live(pages,[],runtime)
    def test_unchanged_pages_do_not_submit_notification(self):
        import tempfile,json
        with tempfile.TemporaryDirectory() as folder:
            state=Path(folder)/"state.json"
            current={d.BASE:"a"*64}
            state.write_text(json.dumps(current))
            with patch.object(d,"STATE",state),patch.object(d,"runtime_fingerprints",return_value={}),patch.object(d,"verify_live") as verify,patch.object(d,"urlopen") as notify:
                d.submit(current)
                verify.assert_called_once_with(current,[],{})
                notify.assert_not_called()

if __name__ == "__main__":
    unittest.main()
