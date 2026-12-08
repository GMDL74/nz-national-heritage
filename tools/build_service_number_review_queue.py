"""Private review queue for service-number differences. No automatic identity decisions.
Requires exact licensed institutional source files locally; never downloads or publishes.
"""
import argparse,collections,hashlib,json,os,re
from audit_military_service_camps import ROOT,PINS,check_source,german,pow_rows,nominal_groups,number,compatibility
from build_pow_review_queue import projection,PROVIDERS
from audit_public_name_overlap import SOURCES
from research_staging import private_path
NOMINAL_PIN='c34ed776e9b8b681c3b53a34ee05e91352636b40f0185daba0677b05dae4da93'
def relationship(a,b):
    if a==b:return 'equal_normalized'
    if re.sub(r'[/.-]','',a)==re.sub(r'[/.-]','',b):return 'punctuation_variant'
    if a.isdigit() and b.isdigit() and a.lstrip('0')==b.lstrip('0'):return 'leading_zero_variant'
    if a.isdigit() and b.isdigit() and len(a)==len(b):
        dif=[i for i in range(len(a)) if a[i]!=b[i]]
        if len(dif)==1:return 'single_digit_difference'
        if len(dif)==2 and dif[1]==dif[0]+1 and a[dif[0]]==b[dif[1]] and a[dif[1]]==b[dif[0]]:return 'adjacent_digit_swap'
    return 'other_difference'
def row_evidence(stem,ordinal,identifier,person,raw):
    # Only fields already covered by licensed name projection or the bounded service-number review.
    return {'source':stem,'provider':PROVIDERS[stem],'source_sha256':PINS[stem],'source_row':ordinal,'identifier':identifier,'surname':person[2],'initials' if stem=='pow' else 'given_names':person[3],'source_numbers':{k:v.strip() for k,v in raw.items() if number(v)}}
def candidate_rows(evidence,nom):
    seen={}
    for e in evidence:
        for raw in e['source_numbers'].values():
            n=number(raw)
            for r in nom.get(n,[]):
                key=r[2]
                if key not in seen:
                    seen[key]={'volume':r[0],'page':r[1],'logical_csv_ordinal':r[2],'surname':r[3],'given_names':r[4],'army_number':r[5],'rank':r[6],'unit':r[7],'projection_sha256':NOMINAL_PIN,'provider':'https://zenodo.org/records/3530901','comparisons':[]}
                comparison={'source':e['source'],'source_row':e['source_row'],'name_compatibility':compatibility(e['surname'],e.get('initials',e.get('given_names','')),[r],e['source']=='pow')}
                if comparison not in seen[key]['comparisons']:seen[key]['comparisons'].append(comparison)
    return [seen[k] for k in sorted(seen)]
def make_queue(g,w,gn,wn,nom):
    gg=collections.defaultdict(list);ww=collections.defaultdict(list);conflicts=[]
    for i,r in g:
        key=(r[8].strip(),i);n=number(r[6])
        if n and key in gn:gg[key[0]].append((n,row_evidence('german-pow',i,key[0],gn[key],{'army_no':r[6]})))
    for i,r in w:
        key=(r[11].strip(),i);a,b=number(r[2]),number(r[3])
        if a and b and a!=b:
            if key not in wn:raise ValueError('conflicting source numbers lack eligible name locator; review required')
            conflicts.append((key[0],row_evidence('pow',i,key[0],wn[key],{'original':r[2],'updated':r[3]}),a,b));continue
        if (a or b) and key in wn:ww[key[0]].append((b or a,row_evidence('pow',i,key[0],wn[key],{'original':r[2],'updated':r[3]})))
    cases=[]
    def add(identifier,reason,pattern,evidence,suffix=''):
        cid='service-'+hashlib.sha256(('|'.join([identifier,reason,suffix,PINS['pow'],PINS['german-pow'],NOMINAL_PIN])).encode()).hexdigest()[:24]
        leads=candidate_rows(evidence,nom)
        cases.append({'case_id':cid,'identifier':identifier,'reason':reason,'format_relationship':pattern,'status':'unreviewed','evidence':evidence,'nominal_candidates':leads,'review_tasks':['Inspect exact original source rows and independent archival service records.','Confirm whether both source fields represent the same type of service number; preserve original punctuation and prefixes.','Check whether a number belongs to a different person, reflects a transcription variation, or is an actual correction.','Record source dependence, alternative explanations and human review before any public change.'],'review_decision':None,'verified_identity':None,'verified_historical_discrepancy':None})
    for identifier in sorted(gg.keys()&ww.keys()):
        ga={n for n,e in gg[identifier]};wa={n for n,e in ww[identifier]}
        evidence=[e for _,e in gg[identifier]+ww[identifier]]
        if len(ga)!=1 or len(wa)!=1:add(identifier,'multiple_source_numbers','multiple_values',evidence)
        elif ga!=wa:add(identifier,'different_service_number',relationship(next(iter(ga)),next(iter(wa))),evidence)
    for identifier,e,a,b in conflicts:add(identifier,'conflicting_pow_original_updated',relationship(a,b),[e],str(e['source_row']))
    if len({r['case_id'] for r in cases})!=len(cases):raise ValueError('case collision')
    return sorted(cases,key=lambda r:r['case_id'])
def summary(cases):
    return {'review_cases':len(cases),'reason_counts':dict(collections.Counter(c['reason'] for c in cases)),'format_relationships':dict(collections.Counter(c['format_relationship'] for c in cases)),'cases_with_nominal_candidates':sum(bool(c['nominal_candidates']) for c in cases),'distinct_archival_identifiers':len({c['identifier'] for c in cases}),'verified_identities':0,'verified_discrepancies':0,'person_level_rows_exported_to_stdout':False}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--german',required=True);p.add_argument('--pow',required=True);p.add_argument('--private-output',required=True);a=p.parse_args()
    out=private_path(a.private_output)
    os.umask(0o077)
    g=german(check_source(a.german,'german-pow'));w=pow_rows(check_source(a.pow,'pow'))
    gn_rows,g_pin=projection(ROOT/SOURCES['german-pow'],'german-pow');wn_rows,w_pin=projection(ROOT/SOURCES['pow'],'pow')
    cases=make_queue(g,w,{(r[0],r[1]):r for r in gn_rows},{(r[0],r[1]):r for r in wn_rows},nominal_groups())
    result=summary(cases)
    if result['reason_counts']!={'different_service_number':331,'multiple_source_numbers':5,'conflicting_pow_original_updated':21}:raise ValueError('review counts differ from completed source diagnostic')
    with out.open('x',encoding='utf-8') as f:
        json.dump({'classification':'Private unreviewed research leads, not approved for publication','source_pins':{**PINS,'nominal_projection':NOMINAL_PIN,'german_name_projection':g_pin,'pow_name_projection':w_pin},'cases':cases},f,ensure_ascii=False,indent=2)
    print(json.dumps(result,sort_keys=True))
if __name__=='__main__':main()
