import gzip, io, json, sys, tarfile, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from probe_papers_past import inspect
def fixture(name='VT/1841/18410915.json.gz',rows=None):
    b=io.BytesIO()
    with tarfile.open(fileobj=b,mode='w') as t:
        data=gzip.compress(json.dumps(rows if rows is not None else [{'LE':'document'},{'LE':'article','txIN':'SYNTHETIC'}]).encode())
        m=tarfile.TarInfo(name);m.size=len(data);t.addfile(m,io.BytesIO(data))
    return b.getvalue()
class Probe(unittest.TestCase):
    def test_valid(self):
        report=inspect(fixture());self.assertEqual(report['sections'],2);self.assertFalse(report['public_export']);self.assertNotIn('SYNTHETIC',json.dumps(report))
    def test_traversal(self):
        with self.assertRaises(ValueError):inspect(fixture('../outside'))
    def test_unknown_shape(self):
        with self.assertRaises(ValueError):inspect(fixture(rows={'LE':'article'}))
    def test_oversize(self):
        with self.assertRaises(ValueError):inspect(b'x'*65537)
    def test_untrusted_level(self):
        self.assertEqual(inspect(fixture(rows=[{'LE':'DO NOT LOG ME'}]))['level_counts'],{'unknown':1})

    def test_dot_prefix(self):
        self.assertEqual(inspect(fixture('./VT/1841/18410915.json.gz'))['issues'],1)
    def test_title_relative(self):
        self.assertEqual(inspect(fixture('1841/18410915.json.gz'))['issues'],1)
