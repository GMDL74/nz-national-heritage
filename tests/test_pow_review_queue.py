import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from build_pow_review_queue import queue,projection,ROOT,SOURCES,PINS
class QueueTests(unittest.TestCase):
    def test_private_case_generation(self):
        a=[["C1",2,"Example","J"],["C2",3,"Example","J"],["C3",4,"Example","J"]]
        b=[["C1",2,"Example","John"],["C2",3,"Different","John"],["C3",4,"Example","John Andrew"]]
        cases=queue(a,b,PINS)
        self.assertEqual([c["reason"] for c in cases],["different_surname","initials_prefix"])
        self.assertEqual(len(cases[0]["evidence"]),2)
        self.assertTrue(all(c["verified_identity"] is None and c["status"]=="unreviewed" for c in cases))
        self.assertEqual(cases,queue(a,b,PINS))
    def test_pinned_sources(self):
        a,pa=projection(ROOT/SOURCES["pow"],"pow");b,pb=projection(ROOT/SOURCES["german-pow"],"german-pow")
        cases=queue(a,b,{"pow":pa,"german-pow":pb})
        self.assertEqual(len(cases),19)
        from collections import Counter
        self.assertEqual(Counter(c["reason"] for c in cases),{"initials_prefix":14,"different_surname":4,"ambiguous":1})
