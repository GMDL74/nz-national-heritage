import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from build_ww1_roll_index import project, HEADERS
def rows():
    yield 1,HEADERS,set()
    for i in range(2,7291):
        yield i,[str(i),'image','1234','12/345','Private','Synthetic','Person','','Test Unit','PRIVATE SENTINEL'],set()
class Projection(unittest.TestCase):
    def test_omits_kin_and_preserves_rows(self):
        result=project(rows());self.assertEqual(result['counts']['included'],7289)
        self.assertEqual(result['counts']['distinct_cenotaph_ids'],1)
        self.assertNotIn('PRIVATE SENTINEL',str(result))
        self.assertEqual(set(result['entries'][0]),{'source_row','cenotaph_id','service_number','last_name','first_name','unit'})
    def test_mapping_drift(self):
        with self.assertRaises(ValueError):project(iter([(1,['unexpected']*10,set())]))
    def test_exclusions(self):
        def changed():
            for i,c,f in rows():
                if i==2:c[2]=''
                if i==3:f={5}
                if i==4:c[5]='<script>'
                yield i,c,f
        r=project(changed());self.assertEqual(r['counts']['included'],7286);self.assertEqual(sum(r['counts']['excluded'].values()),3)
    def test_truncated(self):
        with self.assertRaises(ValueError):project(iter(list(rows())[:10]))

    def test_identifier_shapes(self):
        from build_ww1_roll_index import id_shape
        self.assertEqual(id_shape('P1234'),'P-prefixed')
        self.assertEqual(id_shape('1234.0'),'numeric-decimal')
        self.assertEqual(id_shape(''),'empty')
        self.assertEqual(id_shape('https://www.aucklandmuseum.com/war-memorial/online-cenotaph/record/1234'),'museum-record-url')

    def test_c_prefixed_preserved_and_unknown_rejected(self):
        def changed():
            for i,c,f in rows():
                if i==2:c[2]='C1234'
                if i==3:c[2]='Z1234'
                yield i,c,f
        r=project(changed());self.assertEqual(r['counts']['included'],7288);self.assertEqual(r['entries'][0]['cenotaph_id'],'C1234');self.assertEqual(__import__('build_ww1_roll_index').id_shape('C1234'),'C-prefixed')
