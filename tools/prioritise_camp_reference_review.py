"""Rank unresolved captivity codes locally; no labels or case IDs in stdout.
Output is private and exclusively created outside the repository.
"""
import argparse, collections, hashlib, json, os
from audit_military_service_camps import ROOT
from research_staging import private_path
from match_camp_reference_candidates import match

def prioritise(queue, catalogue):
    matches, counts, row_counts = match(queue, catalogue)
    cases = {c['case_id']: c for c in queue['cases'] if c['kind']=='captivity-camp'}
    if len(cases)!=41 or len(matches)!=41 or {m['case_id'] for m in matches}!=set(cases):
        raise ValueError('unexpected queue identity coverage')
    pending=[]
    for m in matches:
        if m['classification']=='one_reference_candidate':
            continue
        c=cases[m['case_id']]
        pending.append({'case_id':c['case_id'],'status':m['classification'],
                        'occurrences':c['occurrences'],
                        'source_label_variants':c['source_label_variants'],
                        'candidate_reference_ids':m['candidate_reference_ids'],
                        'review_decision':None})
    pending.sort(key=lambda c:(c['status']!='not_in_pilot_reference_catalogue',-c['occurrences'],c['case_id']))
    unmatched=[c['occurrences'] for c in pending if c['status']=='not_in_pilot_reference_catalogue']
    if sum(unmatched)!=row_counts.get('not_in_pilot_reference_catalogue',0):
        raise ValueError('unmatched coverage mismatch')
    return pending, {'unmatched_groups':len(unmatched),'unmatched_rows':sum(unmatched),
                     'top_3_unmatched_row_capacity':sum(unmatched[:3]),
                     'top_5_unmatched_row_capacity':sum(unmatched[:5]),
                     'top_10_unmatched_row_capacity':sum(unmatched[:10]),
                     'ambiguous_groups':counts.get('multiple_reference_candidates',0),
                     'ambiguous_rows':row_counts.get('multiple_reference_candidates',0),
                     'private_labels_printed':False,'individual_locations_verified':0}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--queue',required=True)
    p.add_argument('--private-output',required=True)
    a=p.parse_args()
    q=private_path(a.queue)
    out=private_path(a.private_output)
    if q.stat().st_size>10000000:raise ValueError('queue size')
    raw=(ROOT/'docs/camp-reference-pilot-v1.3.json').read_bytes()
    pending, stats=prioritise(json.loads(q.read_bytes()),json.loads(raw))
    os.umask(0o077)
    with out.open('x',encoding='utf-8') as f:
        json.dump({'classification':'Private frequency-ranked captivity research priorities; not approved for publication','catalogue_sha256':hashlib.sha256(raw).hexdigest(),'cases':pending},f,ensure_ascii=False,indent=2)
    print(json.dumps(stats,sort_keys=True))

if __name__=='__main__':main()
