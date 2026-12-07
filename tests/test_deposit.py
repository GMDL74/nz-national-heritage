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
    def rebuild_with_manifest(self,payload):
        payload['SHA256SUMS']=''.join(hashlib.sha256(b).hexdigest()+'  '+k+'\n' for k,b in sorted(payload.items()) if k!='SHA256SUMS').encode()
        self.build(payload)
    def test_trusted_archive_digest(self):
        self.build(self.payload)
        digest=hashlib.sha256(self.zip.read_bytes()).hexdigest()
        self.assertTrue(verify(self.zip,digest)['trusted_digest_matched'])
        self.assertFalse(verify(self.zip)['trusted_digest_matched'])
        with self.assertRaisesRegex(ValueError,'Trusted archive SHA-256 mismatch'):verify(self.zip,'0'*64)
        with self.assertRaisesRegex(ValueError,'Invalid expected archive SHA-256'):verify(self.zip,'not-a-digest')
    def test_coverage_mismatch_with_recomputed_manifest(self):
        payload=dict(self.payload)
        coverage=json.loads(payload['data/public-coverage.json'])
        coverage['collections'][0]['count']+=1
        payload['data/public-coverage.json']=json.dumps(coverage).encode()
        self.rebuild_with_manifest(payload)
        with self.assertRaisesRegex(ValueError,'Public coverage mismatch'):verify(self.zip)
    def test_unexpected_deposit_fields_with_recomputed_manifest(self):
        payload=dict(self.payload)
        meta=json.loads(payload['deposit-draft.json']);meta['synthetic_private_field']='test only'
        payload['deposit-draft.json']=json.dumps(meta).encode()
        self.rebuild_with_manifest(payload)
        with self.assertRaisesRegex(ValueError,'Unexpected deposit metadata fields'):verify(self.zip)
    def test_unapproved_draft_statement_with_recomputed_manifest(self):
        payload=dict(self.payload)
        meta=json.loads(payload['deposit-draft.json']);meta['status']='Synthetic approved claim'
        payload['deposit-draft.json']=json.dumps(meta).encode()
        self.rebuild_with_manifest(payload)
        with self.assertRaisesRegex(ValueError,'Unexpected deposit draft statements'):verify(self.zip)
    def test_duplicate_deposit_key_with_recomputed_manifest(self):
        payload=dict(self.payload)
        payload['deposit-draft.json']=payload['deposit-draft.json'].replace(b'{',b'{"doi":null,',1)
        self.rebuild_with_manifest(payload)
        with self.assertRaisesRegex(ValueError,'Duplicate JSON key'):verify(self.zip)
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
class PublicPaths(unittest.TestCase):
    def test_canonical_relative_path(self):
        from package_site import checked_public_path
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            (root/'assets').mkdir()
            (root/'assets'/'test.txt').write_text('synthetic',encoding='utf-8')
            self.assertEqual(checked_public_path(root,'assets/test.txt'),root/'assets/test.txt')
            for name in ('../test.txt','assets/../assets/test.txt','assets//test.txt','./assets/test.txt','/assets/test.txt','assets\\test.txt','assets/test.txt\n'):
                with self.subTest(name=name),self.assertRaisesRegex(ValueError,'Unsafe public path'):
                    checked_public_path(root,name)
            (root/'alias').symlink_to(root/'assets',target_is_directory=True)
            with self.assertRaisesRegex(ValueError,'Missing/unsafe public file'):
                checked_public_path(root,'alias/test.txt')
            (root/'assets'/'alias.txt').symlink_to(root/'assets'/'test.txt')
            with self.assertRaisesRegex(ValueError,'Missing/unsafe public file'):
                checked_public_path(root,'assets/alias.txt')
class ResponsiveReferences(unittest.TestCase):
    def test_local_candidates_and_descriptors(self):
        from html_references import image_candidates,html_references
        self.assertEqual(image_candidates('assets/small.webp'),['assets/small.webp'])
        self.assertEqual(image_candidates('../assets/small.webp 320w, ../assets/large.jpg 960w'),['../assets/small.webp','../assets/large.jpg'])
        self.assertEqual(image_candidates('a.webp, b.webp 2x'),['a.webp','b.webp'])
        self.assertEqual(list(html_references([('src','a.jpg'),('srcset','b.webp 1x, c.webp 2x'),('alt','text')])),['a.jpg','b.webp','c.webp'])
    def test_ambiguous_or_nonlocal_candidates_blocked(self):
        from html_references import image_candidates
        for value in ('','a.webp,','a.webp 0w','a.webp 0x','a.webp 1x,b.webp 1.0x','a.webp 320w,b.webp 2x','a.webp 1x 2x','a.webp 1x,a.webp 2x','https://example.invalid/a.webp','//example.invalid/a.webp','data:image/png;base64,AAAA','a.webp?token=x','a.webp#fragment','a%2fb.webp','a\\b.webp','a.webp 1q','a.txt'):
            with self.subTest(value=value),self.assertRaises(ValueError):
                image_candidates(value)
if __name__=='__main__':unittest.main()
