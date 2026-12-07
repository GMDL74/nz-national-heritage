"""Independent restore tests; synthetic corrupted files stay in temporary storage."""
import hashlib,json,sys,tempfile,unittest,zipfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from package_release import make,write_zip
from verify_deposit import verify
class Deposit(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.zip=Path(self.tmp.name)/'candidate.zip'
        _,self.payload=make()
    def build(self,payload):write_zip(self.zip,payload)
    def test_actual_public_candidate(self):
        self.build(self.payload)
        self.assertEqual(verify(self.zip)['members'],len(self.payload))
    def test_corrupt_payload(self):
        self.build({**self.payload,'README.txt':b'changed'})
        with self.assertRaisesRegex(ValueError,'SHA-256 mismatch'):verify(self.zip)
    def test_unexpected_path(self):
        self.build({**self.payload,'../synthetic.txt':b'test'})
        with self.assertRaisesRegex(ValueError,'Unexpected'):verify(self.zip)
    def test_missing_manifest_member(self):
        p=dict(self.payload);p['SHA256SUMS']=b'\n'.join(p['SHA256SUMS'].splitlines()[1:])+b'\n';self.build(p)
        with self.assertRaisesRegex(ValueError,'Incomplete'):verify(self.zip)
    def test_changed_rights_with_forged_checksum(self):
        p=dict(self.payload);p['rights-register.json']=b'[]\n'
        p['SHA256SUMS']=''.join(hashlib.sha256(b).hexdigest()+'  '+k+'\n' for k,b in sorted(p.items()) if k!='SHA256SUMS').encode()
        self.build(p)
        with self.assertRaisesRegex(ValueError,'Rights register inconsistent'):verify(self.zip)
class EducationalGuide(unittest.TestCase):
    def setUp(self):
        import io
        from package_site import validate_educational_guide, ROOT
        self.validate=validate_educational_guide
        self.guide=json.loads((ROOT/'data/lv01-source-guide-v1.json').read_text(encoding='utf-8'))
        self.csv=(ROOT/'data/lv01-source-guide-v1.csv').read_text(encoding='utf-8')
        self.stream=lambda:io.StringIO(self.csv)
    def test_actual_guide(self):
        self.assertEqual(self.validate(self.guide,self.stream()),self.guide['entries'])
    def test_unexpected_metadata(self):
        self.guide['synthetic_private_field']='test only'
        with self.assertRaisesRegex(ValueError,'Unexpected guide metadata'):self.validate(self.guide,self.stream())
    def test_wrong_classification(self):
        self.guide['classification']='synthetic'
        with self.assertRaisesRegex(ValueError,'classification mismatch'):self.validate(self.guide,self.stream())
    def test_unreviewed_version(self):
        self.guide['version']='99.0.0'
        with self.assertRaisesRegex(ValueError,'Review source guide version'):self.validate(self.guide,self.stream())
    def test_duplicate_id(self):
        self.guide['entries'].append(dict(self.guide['entries'][0]))
        with self.assertRaisesRegex(ValueError,'Duplicate guide identifiers'):self.validate(self.guide,self.stream())
    def test_unexpected_field(self):
        self.guide['entries'][0]['synthetic_extra']='test only'
        with self.assertRaisesRegex(ValueError,'Unexpected guide fields'):self.validate(self.guide,self.stream())
    def test_non_https_url(self):
        self.guide['entries'][0]['url']='http://example.invalid/'
        with self.assertRaisesRegex(ValueError,'Invalid guide source URL'):self.validate(self.guide,self.stream())
    def test_mismatched_csv(self):
        import io
        with self.assertRaisesRegex(ValueError,'CSV/JSON mismatch'):self.validate(self.guide,io.StringIO('id,title\nTEST,Synthetic\n'))
if __name__=='__main__':unittest.main()
