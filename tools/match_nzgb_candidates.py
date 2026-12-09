"""Local candidate comparison with public LINZ NZGB place names. Never verifies historical geography."""
import argparse,collections,hashlib,json,os,re,time,unicodedata
from urllib.parse import urlencode
from urllib.request import Request,build_opener,HTTPRedirectHandler
from research_staging import private_path
BASE='https://services.arcgis.com/xdsHIIxuCWByZiCB/ArcGIS/rest/services/LINZ_NZ_Place_Names/FeatureServer/0'
SOURCE='https://data.linz.govt.nz/layer/51681-nz-place-names-nzgb/'
FIELDS=['OBJECTID','name_id','name','status','feat_type','land_district','region']
WHERE="feat_type IN ('City','Town','Village','Locality','Suburb','Settlement','Area','Island')"
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None
def get(params):
    # Only fixed public geography queries. Private labels never enter request parameters.
    url=BASE+'/query?'+urlencode(params)
    with build_opener(NoRedirect()).open(Request(url,headers={'User-Agent':'NZ-Heritage-Gazetteer-Research/1.0'}),timeout=40) as r:
        if r.status!=200 or r.url!=url:raise ValueError('unexpected provider response')
        b=r.read(6000001)
    if len(b)>6000000:raise ValueError('provider response limit')
    d=json.loads(b)
    if 'error' in d:raise ValueError('provider query error')
    return d
def fetch_snapshot():
    q={'where':WHERE,'f':'json'}
    n=get({**q,'returnCountOnly':'true'})['count']
    if type(n)!=int or not 1<=n<=30000:raise ValueError('public dataset count outside bounds')
    rows=[]
    for offset in range(0,n,1000):
        page=get({**q,'outFields':','.join(FIELDS),'returnGeometry':'false','orderByFields':'OBJECTID ASC','resultOffset':offset,'resultRecordCount':1000})
        features=page['features']
        if len(features)!=min(1000,n-offset):raise ValueError('incomplete snapshot page')
        rows.extend(f['attributes'] for f in features)
        time.sleep(0.35)
    if len(rows)!=n or len({r['OBJECTID'] for r in rows})!=n or get({**q,'returnCountOnly':'true'})['count']!=n:raise ValueError('snapshot pagination changed')
    return {'source':SOURCE,'endpoint':BASE,'scope':WHERE,'rows':rows}
def key(v):return unicodedata.normalize('NFC',v).casefold().strip()
def folded(v):return ''.join(c for c in unicodedata.normalize('NFD',key(v)) if not unicodedata.combining(c))
def compare(queue,snapshot):
    if queue.get('classification')!='Private unreviewed geography labels; not approved for publication':raise ValueError('not a geography queue')
    exact=collections.defaultdict(list);accent=collections.defaultdict(list)
    for r in snapshot['rows']:
        if not isinstance(r.get('name'),str) or type(r.get('name_id'))!=int or r['name_id']<=0:continue
        if len(r['name'])>200:continue
        candidate={'gazetteer_name_id':r['name_id'],'name':r['name'],'status':r.get('status'),'feature_type':r.get('feat_type'),'land_district':r.get('land_district'),'region':r.get('region'),'provider_url':'https://gazetteer.linz.govt.nz/place/'+str(r['name_id'])}
        exact[key(r['name'])].append(candidate);accent[folded(r['name'])].append(candidate)
    results=[];counts=collections.Counter();occurrences=collections.Counter()
    for case in queue['cases']:
        if case['kind']!='birthplace':continue
        variants=list(case['source_label_variants'])
        # Do not strip region qualifiers or resolve historical naming differences.
        ex={r['gazetteer_name_id']:r for v in variants for r in exact.get(key(v),[])}
        alt={r['gazetteer_name_id']:r for v in variants for r in accent.get(folded(v),[])}
        if len(ex)==1 and len(alt)==1:category='single_exact_label_candidate';matches=ex
        elif ex:category='multiple_or_accent_ambiguous_candidates';matches={**alt,**ex}
        elif alt:category='accent_folded_candidates_only';matches=alt
        else:category='no_match_in_selected_nz_feature_types';matches={}
        counts[category]+=1;occurrences[category]+=case['occurrences']
        results.append({'case_id':case['case_id'],'classification':category,'candidate_count':len(matches),'candidates':[matches[k] for k in sorted(matches)],'status':'unreviewed','reviewed_coordinates':None,'review_decision':None})
    if sum(counts.values())!=724 or sum(occurrences.values())!=3939:raise ValueError('birthplace queue coverage changed')
    return results,dict(counts),dict(occurrences)
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--queue',required=True);p.add_argument('--private-output',required=True);p.add_argument('--snapshot',required=True);p.add_argument('--download-public-gazetteer',action='store_true');a=p.parse_args()
    q=private_path(a.queue);out=private_path(a.private_output);snap=private_path(a.snapshot)
    if q.stat().st_size>10000000:raise ValueError('queue size limit')
    os.umask(0o077)
    if a.download_public_gazetteer:
        snapshot=fetch_snapshot()
        with snap.open('x',encoding='utf-8') as f:json.dump(snapshot,f,ensure_ascii=False,separators=(',',':'))
    if snap.stat().st_size>30000000:raise ValueError('snapshot size limit')
    raw=snap.read_bytes();snapshot=json.loads(raw)
    if snapshot.get('source')!=SOURCE or snapshot.get('endpoint')!=BASE or snapshot.get('scope')!=WHERE or not 1<=len(snapshot['rows'])<=30000:raise ValueError('snapshot provenance mismatch')
    results,counts,occ=compare(json.loads(q.read_bytes()),snapshot)
    digest=hashlib.sha256(raw).hexdigest()
    with out.open('x',encoding='utf-8') as f:json.dump({'classification':'Private modern gazetteer candidates only; historical place identity and reuse rights require review','source':SOURCE,'snapshot_sha256':digest,'results':results},f,ensure_ascii=False,indent=2)
    print(json.dumps({'public_gazetteer_rows':len(snapshot['rows']),'snapshot_sha256':digest,'label_groups':724,'source_rows':3939,'candidate_counts':counts,'source_row_counts':occ,'historical_locations_verified':0,'coordinates_published':0,'private_labels_sent_to_provider':False},sort_keys=True))
if __name__=='__main__':main()
