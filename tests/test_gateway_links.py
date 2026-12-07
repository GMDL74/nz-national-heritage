import importlib.util, pathlib, unittest
path=pathlib.Path(__file__).resolve().parents[1]/'tools/audit_gateway_links.py'
spec=importlib.util.spec_from_file_location('audit',path)
audit=importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)
class AuditTests(unittest.TestCase):
    def test_status(self):
        for code,status in [(200,'responded'),(301,'redirect_needs_review'),(403,'restricted_or_head_unsupported'),(404,'possible_missing'),(429,'temporary_or_rate_limited')]:
            self.assertEqual(audit.classify(code),status)
    def test_hosts(self):
        self.assertTrue(audit.valid('https://digitalnz.org/'))
        for url in ['http://digitalnz.org/','https://localhost/','https://127.0.0.1/','https://digitalnz.org@localhost/','https://digitalnz.org:8080/']:
            self.assertFalse(audit.valid(url))
    def test_catalogue(self):
        parser=audit.Directory()
        parser.feed((audit.ROOT/'research-directory.html').read_text(encoding='utf-8'))
        self.assertGreaterEqual(len(parser.links),127)
        self.assertEqual(len(parser.links),len(set(parser.links)))
        self.assertTrue(all(map(audit.valid,parser.links)))
