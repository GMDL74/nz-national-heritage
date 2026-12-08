import json,pathlib,sys,unittest
from urllib.parse import urlsplit,parse_qs
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from digitalnz_research import *
class DigitalNZTests(unittest.TestCase):
    def test_query_encoded(self):
        u=urlsplit(search_url("Māori & heritage"))
        self.assertEqual(u.hostname,"api.digitalnz.org")
        self.assertEqual(parse_qs(u.query)["text"],["Māori & heritage"])
        self.assertEqual(parse_qs(u.query)["per_page"],["10"])
    def test_metadata_not_assertion(self):
        raw=json.dumps({"search":{"results":[{"id":123,"title":"Example","content_partner":["Example archive"],"source_url":"https://example.org/item","date":["1900"],"rights":"Unknown","description":"Excluded"}]}}).encode()
        r=parse_response(raw)[0]
        self.assertEqual(r["catalogue_date_unverified"],["1900"])
        self.assertNotIn("description",r)
        self.assertIn("Unreviewed",r["classification"])
    def test_reject_unsafe_url(self):
        self.assertIsNone(safe_url("javascript:alert(1)"))
        self.assertIsNone(safe_url("https://name:secret@example.org"))
    def test_limits(self):
        self.assertRaises(ValueError,validate_query,"abc\n")
        self.assertRaises(ValueError,parse_response,b"x"*(MAX_BYTES+1))
        self.assertRaises(ValueError,parse_response,json.dumps({"search":{"results":[{}]*11}}).encode())
