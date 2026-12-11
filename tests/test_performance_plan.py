"""Keep the original audit coverage and require all expanded research pages."""
import subprocess
import sys
import unittest
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]

class PerformancePlanTests(unittest.TestCase):
    def test_complete_representative_matrix(self):
        result=subprocess.check_output([sys.executable,str(ROOT/'tests/performance.py'),'--plan'],cwd=ROOT,text=True)
        entries=[line.split('\t') for line in result.splitlines()]
        self.assertEqual(len(entries),42)
        self.assertEqual(len({row[3] for row in entries}),42)
        self.assertEqual(len({row[0] for row in entries}),19)
        original=['index.html','search.html','collections.html','exhibitions.html','people.html','timelines.html','maps.html','visual-archive.html','publications.html','learning.html','teaching-gallantry.html']
        added=["collections/forgotten-conflicts.html","guides/lost-voices-south-african-war.html","guides/family-research.html","guides/oral-history-care.html","collections/document-recovery.html","collections/service-memory.html","collections/record-restoration.html"]
        records={row[0] for row in entries if row[0].startswith('records/')}
        self.assertEqual(len(records),1)
        self.assertEqual({row[0] for row in entries},set(original+added)|records)
        for page in set(original+added)|records:
            self.assertEqual({row[2] for row in entries if row[:2]==[page,'desktop']},{'1'})
            self.assertEqual({row[2] for row in entries if row[:2]==[page,'mobile']},{'1','2','3'} if page in ('index.html','search.html') else {'1'})
            self.assertTrue((ROOT/page).is_file(),page)

if __name__=='__main__':
    unittest.main()
