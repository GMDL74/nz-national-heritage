import unittest
from build_service_number_review_queue import relationship,make_queue,summary
class QueueTests(unittest.TestCase):
    def test_formats(self):
        for a,b,k in [('12/34','1234','punctuation_variant'),('0012','12','leading_zero_variant'),('1234','1235','single_digit_difference'),('1234','1324','adjacent_digit_swap'),('1234','5678','other_difference')]:
            self.assertEqual(relationship(a,b),k)
    def test_private_leads(self):
        g=['']*12;g[6]='1234';g[8]='C1'
        w=['']*14;w[2]='1324';w[11]='C1'
        p=['C1',2,'Example','A']
        n={'1234':[[1,1,100,'Example','Arthur','1234','Pte','Unit']]}
        rows=make_queue([(2,g)],[(2,w)],{('C1',2):p},{('C1',2):p},n)
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]['format_relationship'],'adjacent_digit_swap')
        self.assertIsNone(rows[0]['verified_identity'])
        self.assertIsNone(rows[0]['verified_historical_discrepancy'])
        self.assertEqual(len(rows[0]['nominal_candidates']),1)
        self.assertEqual(summary(rows)['verified_discrepancies'],0)
    def test_conflict(self):
        w=['']*14;w[2]='1234';w[3]='1235';w[11]='C2'
        rows=make_queue([],[(3,w)],{},{('C2',3):['C2',3,'Example','A']},{})
        self.assertEqual(rows[0]['reason'],'conflicting_pow_original_updated')
        self.assertEqual(len(rows[0]['evidence'][0]['source_numbers']),2)
if __name__=='__main__':unittest.main()
