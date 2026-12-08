import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from build_nominal_personnel import *
class NominalTests(unittest.TestCase):
    def test_field_selection(self):
        self.assertTrue(name_ok("Māori"));self.assertFalse(name_ok("=formula"))
        self.assertEqual(opt("12/34",32,r"[A-Za-z0-9 /.-]+"),"12/34")
        self.assertEqual(opt("=formula",32,r"[A-Za-z0-9 /.-]+"),"")
    def test_shard(self):
        self.assertEqual(shard_key([1,1,2,"Māori","A","","",""]),"m")
        self.assertEqual(shard_key([1,1,2,"O’Example","A","","",""]),"o")
    def test_source_pin(self):
        self.assertRaises(ValueError,project,b"synthetic")
    def test_private_output(self):
        self.assertRaises(ValueError,write_candidate,[],ROOT/"invalid")
