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
if __name__=='__main__':unittest.main()
