import pathlib,sys,sqlite3,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from research_staging import *
def record(origin,day,name="Example Person",ids=None,kind="birth"):
    return {"source":"https://example.org/"+origin,"locator":"synthetic 1","origin":origin,"name":name,"identifiers":{"cenotaph":"C123"} if ids is None else ids,"dates":{kind:day}}
class ResearchTests(unittest.TestCase):
    def test_idempotent(self):
        db=sqlite3.connect(":memory:");r=record("a","1900");ingest(db,[r,r]);ingest(db,[r]);self.assertEqual(db.execute("select count(*) from staging_evidence").fetchone()[0],1)
    def test_precision(self):
        c,l=analyse([record("a","1900"),record("b","1900-03-01")]);self.assertEqual(c["disjoint_date_candidate_groups"],0)
    def test_conflict(self):
        c,l=analyse([record("a","1900-03-01"),record("b","1901")]);self.assertEqual(c["disjoint_date_candidate_groups"],1);self.assertTrue(all(x["status"]=="unreviewed lead" for x in l))
    def test_same_origin(self):
        c,l=analyse([record("a","1900"),record("a","1901")]);self.assertEqual(c["disjoint_date_candidate_groups"],0)
    def test_date_type(self):
        c,l=analyse([record("a","1900",kind="award"),record("b","1901",kind="announcement")]);self.assertEqual(c["disjoint_date_candidate_groups"],0)
    def test_name_only(self):
        c,l=analyse([record("a","1900",ids={}),record("b","1901",ids={})]);self.assertEqual(c["identifier_candidate_groups"],0);self.assertEqual(c["disjoint_date_candidate_groups"],0)
    def test_reject_unexpected_fields(self):
        r=record("a","1900");r["notes"]="private";self.assertRaises(ValueError,validate,r)
    def test_invalid_date(self):self.assertRaises(ValueError,validate,record("a","1900-02-30"))
    def test_private_path(self):self.assertRaises(ValueError,private_path,ROOT/"staging.db")
    def test_oversize_group(self):
        c,l=analyse([record(str(i),"1900") for i in range(51)]);self.assertEqual(c["oversize_groups"],2)
    def test_refuse_unrecognised_database(self):
        import tempfile
        with tempfile.TemporaryDirectory() as directory:
            path=pathlib.Path(directory)/"master.sqlite"
            db=sqlite3.connect(path);db.execute("create table original(x)");db.commit();db.close()
            self.assertRaises(ValueError,open_staging,path)
            with closing(sqlite3.connect(path)) as db:self.assertEqual(db.execute("PRAGMA application_id").fetchone()[0],0)
    def test_staging_reopen(self):
        import tempfile
        with tempfile.TemporaryDirectory() as directory:
            path=pathlib.Path(directory)/"staging.sqlite"
            db=open_staging(path);ingest(db,[record("a","1900")]);db.close()
            db=open_staging(path);self.assertEqual(db.execute("select count(*) from staging_evidence").fetchone()[0],1);db.close()
    def test_main_closes_staging_on_failure(self):
        from unittest.mock import patch
        import tempfile
        with tempfile.TemporaryDirectory() as directory:
            base=pathlib.Path(directory);source=base/"input.json";source.write_text("[]",encoding="utf-8")
            db=sqlite3.connect(":memory:")
            with patch.object(sys,"argv",["research_staging","--db",str(base/"staging.sqlite"),"--input",str(source)]),patch("research_staging.open_staging",return_value=db),patch("research_staging.ingest",side_effect=ValueError("synthetic failure")):
                self.assertRaisesRegex(ValueError,"synthetic failure",main)
            with self.assertRaises(sqlite3.ProgrammingError):db.execute("select 1")
