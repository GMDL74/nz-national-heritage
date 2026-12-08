import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from audit_public_name_overlap import compare_initials
class InitialsTests(unittest.TestCase):
    def test_categories(self):
        a=[["C1",2,"Māori","J. A."],["C2",3,"Example","J"],["C3",4,"Example","J"],["C4",5,"Example","J"],["C5",6,"Example","J"],["C6",7,"Example","J"],["C7",8,"Example","J"]]
        b=[["C1",2,"Maori","John Andrew"],["C2",3,"Example","John Andrew"],["C3",4,"Different","John"],["C4",5,"Example","Peter"],["C5",6,"Example","John"],["C5",7,"Different","John"],["C6",8,"Example","J"],["C8",9,"Example","John"]]
        result=compare_initials(a,b)
        self.assertEqual(result["shared_exact_identifiers"],6)
        self.assertEqual(result["categories"],{"exact_given_text":1,"initials_exact":1,"initials_prefix":1,"surname_only":1,"different_surname":1,"ambiguous":1})
    def test_duplicate_rows_count_by_identifier(self):
        self.assertEqual(compare_initials([["C1",2,"Example","J"],["C1",3,"Example","J"]],[["C1",2,"Example","John"]])["categories"]["initials_exact"],1)
