"""Tests use synthetic mutations in memory; nothing is approved or published."""
import csv, io, json, sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from audit_handoff import load_directory, compare, digest, validate, ROOT, safe_url
def enc(v): return (json.dumps(v,ensure_ascii=False,indent=2)+'\n').encode()
def receipt(files,withdrawals=None):
    return {'format':'heritage-site-handoff-review-v1','canonical_review_reference':'SYNTHETIC TEST ONLY','approved_file_sha256':{k:digest(v) for k,v in files.items()},'withdrawal_ids':withdrawals or []}
def rewrite_csv(files):
    rows=json.loads(files['records.json']);scopes=json.loads(files['verification-scope.json'])
    keys=sorted(rows[0])+['verification_scope'];out=io.StringIO(newline='')
    writer=csv.DictWriter(out,fieldnames=keys);writer.writeheader()
    for r in rows:
        writer.writerow({**r,'metadata':json.dumps(r['metadata'],ensure_ascii=False),'sources':json.dumps(r['sources'],ensure_ascii=False),'verification_scope':scopes[r['id']]})
    files['records.csv']=out.getvalue().encode()
class Handoff(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.base=load_directory(ROOT/'data')
    def test_exact_public_projection(self):
        r=compare(self.base,self.base,receipt(self.base))
        self.assertEqual(r['unchanged_count'],r['record_count'])
        self.assertFalse(r['withdrawal_redirect_review_required'])
    def test_digest_mismatch(self):
        changed={**self.base,'records.json':self.base['records.json']+b'\n'}
        with self.assertRaisesRegex(ValueError,'digest mismatch'): compare(self.base,changed,receipt(self.base))
    def test_private_field_blocked(self):
        changed=dict(self.base);rows=json.loads(changed['records.json']);rows[0]['private_note']='SYNTHETIC';changed['records.json']=enc(rows)
        with self.assertRaisesRegex(ValueError,'Unexpected record fields'): validate(changed)
    def test_csv_mismatch(self):
        changed=dict(self.base);rows=json.loads(changed['records.json']);rows[0]['summary']='SYNTHETIC CHANGE';changed['records.json']=enc(rows)
        with self.assertRaisesRegex(ValueError,'CSV record mismatch'): validate(changed)
    def test_changed_record_version(self):
        changed=dict(self.base);rows=json.loads(changed['records.json']);rows[0]['summary']='SYNTHETIC CHANGE';changed['records.json']=enc(rows);rewrite_csv(changed)
        with self.assertRaisesRegex(ValueError,'increased version'): compare(self.base,changed,receipt(changed))
        rel=json.loads(changed['release.json']);rel['dataset_version']='9999.0.0';changed['release.json']=enc(rel)
        self.assertEqual(compare(self.base,changed,receipt(changed))['changed_ids'],[rows[0]['id']])
    def test_unchanged_projection_cannot_roll_back_version(self):
        old=dict(self.base);incoming=dict(self.base)
        rel=json.loads(old['release.json']);rel['dataset_version']='1.10.0';old['release.json']=enc(rel)
        rel['dataset_version']='1.9.9';incoming['release.json']=enc(rel)
        with self.assertRaisesRegex(ValueError,'version rollback'):
            compare(old,incoming,receipt(incoming))
    def test_unchanged_projection_can_keep_or_advance_version(self):
        old=dict(self.base);incoming=dict(self.base)
        rel=json.loads(old['release.json']);rel['dataset_version']='1.9.9';old['release.json']=enc(rel)
        self.assertEqual(compare(old,old,receipt(old))['dataset_version'],'1.9.9')
        rel['dataset_version']='1.10.0';incoming['release.json']=enc(rel)
        report=compare(old,incoming,receipt(incoming))
        self.assertEqual(report['dataset_version'],'1.10.0')
        self.assertEqual(report['unchanged_count'],report['record_count'])
    def test_stable_path(self):
        changed=dict(self.base);paths=json.loads(changed['record-paths.json']);paths[next(iter(paths))]='a'*24;changed['record-paths.json']=enc(paths)
        with self.assertRaisesRegex(ValueError,'public URL changed'): compare(self.base,changed,receipt(changed))
    def test_withdrawal_requires_review(self):
        changed=dict(self.base);rows=json.loads(changed['records.json']);rid=rows.pop()['id'];changed['records.json']=enc(rows)
        for n in ('verification-scope.json','record-paths.json'):
            v=json.loads(changed[n]);del v[rid];changed[n]=enc(v)
        rewrite_csv(changed)
        rel=json.loads(changed['release.json']);rel['dataset_version']='9999.0.0';changed['release.json']=enc(rel)
        with self.assertRaisesRegex(ValueError,'withdrawal review'): compare(self.base,changed,receipt(changed))
        self.assertTrue(compare(self.base,changed,receipt(changed,[rid]))['withdrawal_redirect_review_required'])
    def test_credential_urls(self):
        for url in ('https://user:pass@example.org/','https://example.org/?access_token=abc','https://example.org/?X-Amz-Credential=abc','http://example.org/'):
            self.assertFalse(safe_url(url))
        self.assertTrue(safe_url('https://example.org/catalogue?id=123'))
    def test_empty_userinfo_and_fragment_credentials(self):
        for url in (
            'https://@example.org/source',
            'https://:@example.org/source',
            'https://example.org/#token=SYNTHETIC',
            'https://example.org/#section=one&access_token=SYNTHETIC',
            'https://example.org/#API_KEY=SYNTHETIC',
            'https://example.org/#ACCESS_TOKEN=',
            'https://example.org/#section=one&%61pi_key=SYNTHETIC',
            'https://example.org/?%61pi_key=SYNTHETIC',
            'https://example.org/#X-Amz-Credential=SYNTHETIC',
        ):
            with self.subTest(url=url):self.assertFalse(safe_url(url))
    def test_raw_url_controls_rejected_before_parsing(self):
        for code in (*range(32),127):
            with self.subTest(code=code):self.assertFalse(safe_url('https://example.org/a'+chr(code)+'b'))
    def test_ordinary_archive_fragments_preserved(self):
        for url in (
            'https://example.org/catalogue?id=123#section-1',
            'https://example.org/document.pdf#page=3',
            'https://example.org/#section=one&view=full',
            'https://example.org/search?query=M%C4%81ori#results',
        ):
            with self.subTest(url=url):self.assertTrue(safe_url(url))
if __name__=='__main__':unittest.main()
