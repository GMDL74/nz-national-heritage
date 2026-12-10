"""Read-only preflight for a website-normalised public increment from a private workspace.

No Google Drive credentials, SQLite access, evidence approval, merge or upload.
Reports IDs and counts only; run outside public CI on actual private inputs.
"""
import argparse
import csv
import io
import json
import re
import sys
from pathlib import Path

from audit_handoff import ROOT, decode, digest, load_directory, require, validate


def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True,
                      separators=(',', ':')).encode('utf-8')


def inspect_increment(baseline, raw):
    old, old_scopes, old_paths, release = validate(baseline)
    packet = decode(raw)
    require(isinstance(packet, dict) and set(packet) == {'records', 'scopes', 'paths'},
            'Unexpected increment fields')
    rows, scopes, paths = (packet[k] for k in ('records', 'scopes', 'paths'))
    require(isinstance(rows, list) and rows and
            all(isinstance(r, dict) and isinstance(r.get('id'), str) for r in rows),
            'Missing increment records')
    ids = [r['id'] for r in rows]
    require(len(ids) == len(set(ids)), 'Duplicate increment ID')
    require(isinstance(scopes, dict) and isinstance(paths, dict) and
            set(scopes) == set(ids) == set(paths), 'Increment scope/path mismatch')

    # Reuse the existing full public projection validator. No data is written.
    candidate = dict(baseline)
    candidate['records.json'] = encode(rows)
    candidate['verification-scope.json'] = encode(scopes)
    candidate['record-paths.json'] = encode(paths)
    fields = list(csv.DictReader(io.StringIO(baseline['records.csv'].decode('utf-8'))).fieldnames)
    out = io.StringIO(newline='')
    writer = csv.DictWriter(out, fieldnames=fields)
    writer.writeheader()
    for row in rows:
        require(set(row) == set(fields) - {'verification_scope'}, 'Unexpected record fields')
        writer.writerow({**row, 'metadata': encode(row['metadata']).decode(),
                         'sources': encode(row['sources']).decode(),
                         'verification_scope': scopes[row['id']]})
    candidate['records.csv'] = out.getvalue().encode('utf-8')
    new, new_scopes, new_paths, _ = validate(candidate)
    by_path = {p: i for i, p in old_paths.items()}
    exact, added, changed, collisions = [], [], [], []
    for i in sorted(new):
        if new_paths[i] in by_path and by_path[new_paths[i]] != i:
            collisions.append(i)
        elif i in old:
            if [new[i], new_scopes[i], new_paths[i]] == [old[i], old_scopes[i], old_paths[i]]:
                exact.append(i)
            else:
                changed.append(i)
        else:
            added.append(i)
    status = ('HOLD_CONFLICT' if changed or collisions else
              'NEW_REQUIRES_CANONICAL_REVIEW' if added else 'ALREADY_PRESENT')
    return {'format': 'heritage-increment-preflight-v1',
            'status': status, 'dataset_version': release['dataset_version'],
            'baseline_record_count': len(old), 'increment_sha256': digest(raw),
            'increment_record_count': len(ids), 'exact_match_ids': exact,
            'new_ids': added, 'changed_ids': changed, 'path_collision_ids': collisions,
            'publication_authorized': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--increment', type=Path, required=True)
    parser.add_argument('--baseline', type=Path, default=ROOT/'data')
    args = parser.parse_args()
    try:
        report = inspect_increment(load_directory(args.baseline), args.increment.read_bytes())
    except (ValueError, OSError, TypeError, KeyError):
        # Do not echo a malformed payload or private field values to logs.
        print('Increment rejected: invalid or unreadable public projection.', file=sys.stderr)
        return 2
    print(json.dumps(report, indent=2, sort_keys=True))
    return 0 if report['status'] == 'ALREADY_PRESENT' else 1


if __name__ == '__main__':
    sys.exit(main())
