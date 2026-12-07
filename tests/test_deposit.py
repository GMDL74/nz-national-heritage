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
        from package_site import validate_educational_guide, ROOT, GUIDE_EDITIONS
        self.validate=validate_educational_guide
        self.editions=[]
        for stem,version in GUIDE_EDITIONS:
            guide=json.loads((ROOT/('data/'+stem+'.json')).read_text(encoding='utf-8'))
            with (ROOT/('data/'+stem+'.csv')).open(encoding='utf-8',newline='') as f:
                self.editions.append((version,guide,f.read()))
        self.version,self.guide,self.csv=self.editions[-1]
        self.stream=lambda:io.StringIO(self.csv,newline='')
    def check(self):
        return self.validate(self.guide,self.stream(),self.version)
    def test_actual_all_editions(self):
        import io
        for version,guide,raw in self.editions:
            with self.subTest(version=version):
                self.assertEqual(self.validate(guide,io.StringIO(raw,newline=''),version),guide['entries'])
                self.assertEqual(len({e['id'] for e in guide['entries']}),len(guide['entries']))
        self.assertEqual([len(g['entries']) for _,g,_ in self.editions],[9,11,13])
    def test_unexpected_metadata(self):
        self.guide['synthetic_private_field']='test only'
        with self.assertRaisesRegex(ValueError,'Unexpected guide metadata'):self.check()
    def test_wrong_classification(self):
        self.guide['classification']='synthetic'
        with self.assertRaisesRegex(ValueError,'classification mismatch'):self.check()
    def test_unreviewed_or_mismatched_version(self):
        self.guide['version']='99.0.0'
        with self.assertRaisesRegex(ValueError,'Review source guide version'):self.check()
        with self.assertRaisesRegex(ValueError,'Unapproved guide edition'):self.validate(self.guide,self.stream(),'99.0.0')
    def test_duplicate_id(self):
        self.guide['entries'].append(dict(self.guide['entries'][0]))
        with self.assertRaisesRegex(ValueError,'Duplicate guide identifiers'):self.check()
    def test_unexpected_field(self):
        self.guide['entries'][0]['synthetic_extra']='test only'
        with self.assertRaisesRegex(ValueError,'Unexpected guide fields'):self.check()
    def test_blank_locator(self):
        self.guide['entries'][0]['locator']=' '
        with self.assertRaisesRegex(ValueError,'Unexpected guide fields'):self.check()
    def test_undated_catalogue_context_preserved(self):
        undated=[e for e in self.guide['entries'] if not e['date']]
        self.assertEqual(len(undated),1)
        self.assertEqual(undated[0]['date_type'],'Catalogue/context entry, not a dated event')
        self.assertEqual(self.check(),self.guide['entries'])
        undated[0]['date_type']='Synthetic event date'
        with self.assertRaisesRegex(ValueError,'Undated guide entry'):self.check()
    def test_unsafe_urls(self):
        for url in ['http://example.invalid/','https://user@example.invalid/','https://:pass@example.invalid/','https://','https://exa mple.invalid/','https://[invalid']:
            with self.subTest(url=url):
                self.guide['entries'][0]['url']=url
                with self.assertRaisesRegex(ValueError,'Invalid guide source URL'):self.check()
    def test_mismatched_csv(self):
        import io
        with self.assertRaisesRegex(ValueError,'CSV/JSON mismatch'):self.validate(self.guide,io.StringIO('id,title\nTEST,Synthetic\n'),self.version)
    def test_duplicate_header(self):
        import io
        raw=self.csv.replace('id,title,','id,id,',1)
        with self.assertRaisesRegex(ValueError,'CSV/JSON mismatch'):self.validate(self.guide,io.StringIO(raw,newline=''),self.version)
if __name__=='__main__':unittest.main()
