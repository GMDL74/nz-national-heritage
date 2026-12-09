"""Compare private captivity code groups with reviewed institutional reference leads.
Never assign locations, dates, or identities; output private candidates only.
"""
import argparse,collections,hashlib,json,os,re
from audit_military_service_camps import ROOT
from research_staging import private_path
def code_key(v):
    if not isinstance(v,str) or not re.fullmatch(r'[A-Za-z0-9 -]{1,16}',v):raise ValueError('unsupported code')
    return re.sub(r'[ -]','',v.upper())
def match(queue,catalogue):
    if queue.get('classification')!='Private unreviewed geography labels; not approved for publication':raise ValueError('invalid queue')
    if catalogue.get('classification')!='Institutional camp reference leads, not verified individual captivity locations':raise ValueError('invalid catalogue')
    index=collections.defaultdict(set)
    entries={e['id']:e for e in catalogue['entries']}
    expected={'1.0.0':5,'1.1.0':6,'1.2.0':12,'1.3.0':18}
    if catalogue.get('version') not in expected or len(entries)!=expected[catalogue['version']] or len(catalogue['entries'])!=len(entries):raise ValueError('reference count or version changed')
    for e in entries.values():
        for v in e['candidate_codes']:index[code_key(v)].add(e['id'])
    counts=collections.Counter();source_counts=collections.Counter();out=[]
    for c in queue['cases']:
        if c['kind']!='captivity-camp':continue
        matches=set()
        for v in c['source_label_variants']:matches.update(index.get(code_key(v),set()))
        status='one_reference_candidate' if len(matches)==1 else 'multiple_reference_candidates' if matches else 'not_in_pilot_reference_catalogue'
        counts[status]+=1;source_counts[status]+=c['occurrences']
        out.append({'case_id':c['case_id'],'classification':status,'candidate_reference_ids':sorted(matches),'review_decision':None,'historical_location_verified':None,'reviewed_coordinates':None})
    if sum(counts.values())!=41 or sum(source_counts.values())!=6284:raise ValueError('unexpected queue coverage')
    return out,dict(counts),dict(source_counts)
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--queue',required=True);p.add_argument('--private-output',required=True);g=p.add_mutually_exclusive_group();g.add_argument('--expanded',action='store_true');g.add_argument('--v12',action='store_true');g.add_argument('--v13',action='store_true');a=p.parse_args()
    q=private_path(a.queue);out=private_path(a.private_output)
    if q.stat().st_size>10000000:raise ValueError('queue size')
    raw=(ROOT/('docs/camp-reference-pilot-v1.3.json' if a.v13 else 'docs/camp-reference-pilot-v1.2.json' if a.v12 else 'docs/camp-reference-pilot-v1.1.json' if a.expanded else 'docs/camp-reference-pilot-v1.json')).read_bytes();r=json.loads(raw)
    rows,counts,source_counts=match(json.loads(q.read_bytes()),r)
    os.umask(0o077)
    with out.open('x',encoding='utf-8') as f:json.dump({'classification':'Private institutional captivity reference candidates only','reference_sha256':hashlib.sha256(raw).hexdigest(),'cases':rows},f,indent=2)
    print(json.dumps({'reference_entries':len(r['entries']),'candidate_group_counts':counts,'source_row_counts':source_counts,'historical_locations_verified':0,'coordinates_published':0,'private_cases_exported_to_stdout':False},sort_keys=True))
if __name__=='__main__':main()
