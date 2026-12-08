import unittest
from build_geography_review_queue import place,group_labels
from audit_military_service_camps import camp
class GeographyTests(unittest.TestCase):
    def test_place_format(self):
        self.assertEqual(place('Wellington'),('bounded_place_label_candidate','Wellington'))
        for v in ['12 Example Street','Possible Road','Unknown','<tag>','Example (possibly)','Example\nPlace']:
            self.assertIsNone(place(v)[1])
    def test_grouping(self):
        rows=[(2,['Example']),(3,['EXAMPLE']),(4,['Other']),(5,['12 Example Road'])]
        cases,counts=group_labels(rows,0,'birthplace',place,'a'*64,'https://example.invalid')
        self.assertEqual(len(cases),2)
        self.assertEqual(cases[0]['occurrences'],2)
        self.assertEqual(cases[0]['source_row_ordinals'],[2,3])
        self.assertIsNone(cases[0]['reviewed_coordinates'])
        self.assertIsNone(cases[0]['review_decision'])
        self.assertEqual(counts['number_or_address_review'],1)
    def test_camp_codes(self):
        self.assertEqual(camp('344'),('numeric_code','344'))
        self.assertIsNone(camp('unresolved description')[1])
if __name__=='__main__':unittest.main()
