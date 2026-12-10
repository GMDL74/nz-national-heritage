"""Synthetic tests only; no live Drive packets or private data in public CI."""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
from audit_handoff import ROOT, load_directory
from audit_public_increment import inspect_increment, encode


class Increment(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = load_directory(ROOT/'data')

    def packet(self):
        rows = json.loads(self.base['records.json'])[:2]
        ids = [r['id'] for r in rows]
        return {'records': rows,
                'scopes': {i: json.loads(self.base['verification-scope.json'])[i] for i in ids},
                'paths': {i: json.loads(self.base['record-paths.json'])[i] for i in ids}}

    def run_packet(self, packet):
        return inspect_increment(self.base, encode(packet))

    def test_exact(self):
        p = self.packet()
        r = self.run_packet(p)
        self.assertEqual(r['status'], 'ALREADY_PRESENT')
        self.assertEqual(r['exact_match_ids'], sorted(p['paths']))
        self.assertFalse(r['publication_authorized'])

    def test_changed_scope(self):
        p = self.packet()
        i = p['records'][0]['id']
        p['scopes'][i] += ' SYNTHETIC'
        r = self.run_packet(p)
        self.assertEqual(r['status'], 'HOLD_CONFLICT')
        self.assertEqual(r['changed_ids'], [i])

    def test_new_and_collision(self):
        p = self.packet()
        row = p['records'][0]
        i = row['id']
        row['id'] = 'SYNTHETIC-NEW-001'
        p['paths'][row['id']] = p['paths'].pop(i)
        p['scopes'][row['id']] = p['scopes'].pop(i)
        self.assertEqual(self.run_packet(p)['path_collision_ids'], [row['id']])
        taken = set(json.loads(self.base['record-paths.json']).values())
        p['paths'][row['id']] = next(f'{n:024x}' for n in range(10000) if f'{n:024x}' not in taken)
        r = self.run_packet(p)
        self.assertEqual(r['status'], 'NEW_REQUIRES_CANONICAL_REVIEW')
        self.assertEqual(r['new_ids'], [row['id']])
        self.assertFalse(r['publication_authorized'])

    def test_private_field_and_duplicate(self):
        p = self.packet()
        p['records'][0]['private_note'] = 'SYNTHETIC'
        with self.assertRaises(ValueError):
            self.run_packet(p)
        p = self.packet()
        p['records'].append(p['records'][0])
        with self.assertRaises(ValueError):
            self.run_packet(p)

    def test_unexpected_envelope(self):
        p = self.packet()
        p['private_review'] = 'SYNTHETIC'
        with self.assertRaises(ValueError):
            self.run_packet(p)


if __name__ == '__main__':
    unittest.main()
