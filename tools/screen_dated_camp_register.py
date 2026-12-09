"""Screen unresolved camp labels against a dated single-source institutional register.
A hit is a research lead, not corroborated locality or verified individual location.
Private cases remain local; stdout is aggregate only.
"""
import argparse, collections, hashlib, json, os
from audit_military_service_camps import ROOT
from research_staging import private_path
from match_camp_reference_candidates import match, code_key

def screen(queue, baseline, register):
    if register.get('classification')!='Single-source dated register screening candidates only' or register.get('version')!='1.0.0':
        raise ValueError('invalid reference register')
    entries=register['entries']
    if len(entries)!=21 or len({e['id'] for e in entries})!=21:
        raise ValueError('unexpected reference count')
    index=collections.defaultdict(set)
    for e in entries:
        for alias in e['candidate_codes']:
            index[code_key(alias)].add(e['id'])
    cases={c['case_id']:c for c in queue['cases'] if c['kind']=='captivity-camp'}
    matched,_,_=match(queue,baseline)
    pending=[]
    counts=collections.Counter()
    rows=collections.Counter()
    for m in matched:
        if m['classification']!='not_in_pilot_reference_catalogue':
            continue
        c=cases[m['case_id']]
        ids=set()
        for label in c['source_label_variants']:
            ids.update(index.get(code_key(label),set()))
        status='single_source_lead' if len(ids)==1 else 'multiple_single_source_leads' if ids else 'still_unmatched'
        counts[status]+=1
        rows[status]+=c['occurrences']
        pending.append({'case_id':m['case_id'],'occurrences':c['occurrences'],'source_label_variants':c['source_label_variants'],'screen_status':status,'candidate_reference_ids':sorted(ids),'review_decision':None})
    if sum(counts.values())!=26 or sum(rows.values())!=1543:
        raise ValueError('baseline unmatched coverage changed')
    pending.sort(key=lambda c:(c['screen_status']=='still_unmatched',-c['occurrences'],c['case_id']))
    return pending, {'group_counts':dict(counts),'row_counts':dict(rows),'single_source_register_entries':len(entries),'baseline_candidate_rows':4741,'private_labels_printed':False,'individual_locations_verified':0,'coordinates_published':0}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--queue',required=True)
    p.add_argument('--private-output',required=True)
    a=p.parse_args()
    q=private_path(a.queue)
    out=private_path(a.private_output)
    if q.stat().st_size>10000000:raise ValueError('queue size')
    base=(ROOT/'docs/camp-reference-pilot-v1.3.json').read_bytes()
    ref=(ROOT/'docs/camp-dated-register-screen-v1.json').read_bytes()
    pending,stats=screen(json.loads(q.read_bytes()),json.loads(base),json.loads(ref))
    os.umask(0o077)
    with out.open('x',encoding='utf-8') as f:
        json.dump({'classification':'Private single-source screening; not approved for publication','baseline_sha256':hashlib.sha256(base).hexdigest(),'reference_sha256':hashlib.sha256(ref).hexdigest(),'cases':pending},f,ensure_ascii=False,indent=2)
    print(json.dumps(stats,sort_keys=True))

if __name__=='__main__':main()
