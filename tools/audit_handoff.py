"""Offline comparison of an already approved, website-normalised public projection.

This is NOT the canonical private SQLite exporter or an approval tool.
The exact private review and evidence fingerprint must be checked upstream.
No network, database reads, source mutation, or publication. Report contains
IDs, file digests and counts only; keep it in a private workspace.
"""
import argparse, csv, hashlib, io, json, re, sys
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit, parse_qsl

ROOT=Path(__file__).resolve().parents[1]
FILES=('records.json','records.csv','verification-scope.json','record-paths.json','collections.json','release.json')
FIELDS={'attribution','collection','date','date_type','id','metadata','record_type','reuse_notice','sources','status','summary','title'}
META={'author_display','conflict','locality'}
SOURCE={'source_id','title','url','locator'}
SENSITIVE_QUERY={'token','access_token','api_key','apikey','password','secret','signature','sig','credential','authorization','auth','x-amz-signature','x-amz-credential','x-amz-security-token'}
def require(ok,msg):
    if not ok: raise ValueError(msg)
def unique_pairs(items):
    result={}
    for k,v in items:
        require(k not in result,'Duplicate JSON key')
        result[k]=v
    return result
def decode(b):
    return json.loads(b.decode('utf-8'),object_pairs_hook=unique_pairs,parse_constant=lambda x: (_ for _ in ()).throw(ValueError('Non-finite JSON value')))
def digest(b): return hashlib.sha256(b).hexdigest()
def text(v): return isinstance(v,str) and bool(v.strip()) and '\x00' not in v
def safe_url(v):
    # urlsplit strips some raw control characters, so reject them first.
    if not text(v) or any(ch.isspace() or ord(ch)<32 or ord(ch)==127 for ch in v) or '\\' in v: return False
    try:
        u=urlsplit(v)
        # None distinguishes absent userinfo from an explicitly empty username.
        # Parse both locations as parameters: fragments may contain credentials
        # after other fields, with mixed case or percent-encoded parameter names.
        return u.scheme=='https' and bool(u.hostname) and u.username is None and u.password is None and not any(k.lower() in SENSITIVE_QUERY or k.lower().startswith('x-amz-') for part in (u.query,u.fragment) for k,_ in parse_qsl(part,keep_blank_values=True))
    except ValueError: return False
def valid_date(v):
    if not isinstance(v,str): return False
    if re.fullmatch(r'[0-9]{4}',v): return 1<=int(v)<=9999
    if re.fullmatch(r'[0-9]{4}–[0-9]{4}',v): return 1<=int(v[:4])<=int(v[-4:])<=9999
    if not re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}',v): return False
    try: date.fromisoformat(v);return True
    except ValueError: return False
def load_directory(folder):
    folder=folder.resolve()
    result={}
    for n in FILES:
        p=folder/n
        require(p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(folder),'Missing/unsafe handoff member: '+n)
        result[n]=p.read_bytes()
    return result
def validate(files):
    require(set(files)==set(FILES),'Unexpected handoff members')
    rows=decode(files['records.json'])
    scopes=decode(files['verification-scope.json'])
    paths=decode(files['record-paths.json'])
    cols=decode(files['collections.json'])
    rel=decode(files['release.json'])
    require(isinstance(rows,list) and rows,'Empty or invalid record set')
    require(isinstance(cols,list) and cols,'Invalid collection set')
    require(isinstance(rel,dict) and set(rel)=={'dataset_version','site_identity','site_url'},'Unexpected release fields')
    require(rel['site_identity']=='New Zealand National Heritage' and rel['site_url']=='https://gmdl74.github.io/nz-national-heritage/' and isinstance(rel['dataset_version'],str) and re.fullmatch(r'\d+\.\d+\.\d+',rel['dataset_version']),'Invalid release metadata')
    colids=set()
    for col in cols:
        require(isinstance(col,dict) and set(col)=={'id','title','scope'},'Unexpected collection fields')
        require(all(text(v) for v in col.values()) and re.fullmatch('[a-z0-9-]+',col['id']) and col['id'] not in colids,'Invalid or duplicate collection')
        colids.add(col['id'])
    by_id={}
    for r in rows:
        require(isinstance(r,dict) and set(r)==FIELDS,'Unexpected record fields')
        require(all(text(r[k]) for k in FIELDS-{'metadata','sources'}),'Missing public record field')
        rid=r['id']
        require(re.fullmatch(r'[A-Z0-9-]+',rid) and rid not in by_id,'Invalid or duplicate public ID')
        require(r['collection'] in colids and r['status']=='Reviewed factual summary' and valid_date(r['date']),'Invalid collection/status/date: '+rid)
        require(isinstance(r['metadata'],dict) and set(r['metadata'])<=META and all(text(v) for v in r['metadata'].values()),'Unexpected metadata: '+rid)
        require(isinstance(r['sources'],list) and r['sources'],'Missing sources: '+rid)
        for s in r['sources']:
            require(isinstance(s,dict) and set(s)==SOURCE and all(text(v) for v in s.values()) and safe_url(s['url']),'Invalid public source: '+rid)
        by_id[rid]=r
    ids=set(by_id)
    require(isinstance(scopes,dict) and set(scopes)==ids and all(text(v) for v in scopes.values()),'Verification scope mismatch')
    require(isinstance(paths,dict) and set(paths)==ids and all(isinstance(v,str) and re.fullmatch('[a-f0-9]{24}',v) for v in paths.values()) and len(set(paths.values()))==len(ids),'Stable path mismatch')
    reader=csv.DictReader(io.StringIO(files['records.csv'].decode('utf-8'),newline=''))
    require(reader.fieldnames and len(reader.fieldnames)==len(set(reader.fieldnames)) and set(reader.fieldnames)==FIELDS|{'verification_scope'},'Unexpected CSV fields')
    seen=set()
    for r in reader:
        rid=r['id']
        require(None not in r and rid in by_id and rid not in seen,'Invalid CSV row identity')
        require(all(r[k]==by_id[rid][k] for k in FIELDS-{'metadata','sources'}),'CSV record mismatch: '+rid)
        require(decode(r['metadata'].encode())==by_id[rid]['metadata'] and decode(r['sources'].encode())==by_id[rid]['sources'] and r['verification_scope']==scopes[rid],'CSV evidence mismatch: '+rid)
        seen.add(rid)
    require(seen==ids,'CSV coverage mismatch')
    return by_id,scopes,paths,rel
def compare(baseline,incoming,receipt):
    old,old_scope,old_paths,old_rel=validate(baseline)
    new,scope,paths,rel=validate(incoming)
    require(isinstance(receipt,dict) and set(receipt)=={'format','canonical_review_reference','approved_file_sha256','withdrawal_ids'},'Invalid private handoff receipt structure')
    require(receipt['format']=='heritage-site-handoff-review-v1' and text(receipt['canonical_review_reference']),'Missing canonical review reference')
    hashes={n:digest(b) for n,b in sorted(incoming.items())}
    require(receipt['approved_file_sha256']==hashes,'Exact reviewed file digest mismatch')
    added=sorted(set(new)-set(old));removed=sorted(set(old)-set(new))
    changed=sorted(i for i in set(old)&set(new) if old[i]!=new[i] or old_scope[i]!=scope[i])
    require(isinstance(receipt['withdrawal_ids'],list) and all(isinstance(x,str) for x in receipt['withdrawal_ids']) and sorted(receipt['withdrawal_ids'])==removed,'Removal requires exact canonical withdrawal review')
    require(all(old_paths[i]==paths[i] for i in set(old)&set(new)),'Existing public URL changed')
    require(not (set(old_paths.values())&{paths[i] for i in added}),'Retired or existing URL reused')
    old_version=tuple(map(int,old_rel['dataset_version'].split('.')))
    new_version=tuple(map(int,rel['dataset_version'].split('.')))
    # Even a metadata-only handoff must not move the public dataset version backwards.
    require(new_version>=old_version,'Dataset version rollback is not a normal handoff')
    if added or removed or changed or baseline['collections.json']!=incoming['collections.json']:
        require(new_version>old_version,'Changed dataset needs increased version')
    return {'status':'STRUCTURAL PASS — NOT PUBLICATION APPROVAL','dataset_version':rel['dataset_version'],'record_count':len(new),'added_ids':added,'changed_ids':changed,'withdrawn_ids':removed,'unchanged_count':len(new)-len(added)-len(changed),'approved_file_sha256':hashes,'withdrawal_redirect_review_required':bool(removed),'limitations':['Receipt digests check exact bytes only; canonical review validity and current evidence fingerprint must be verified privately.','No rights, historical truth, personal privacy, cultural authority or publication approval is independently established.','Do not upload the receipt or audit report to public Git.']}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--incoming',required=True,type=Path);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--report',required=True,type=Path)
    a=p.parse_args()
    for path in (a.incoming,a.receipt,a.report):
        require(not path.resolve().is_relative_to(ROOT),'Private handoff inputs and report must be outside repository')
    require(not a.report.exists(),'Refusing to overwrite report')
    report=compare(load_directory(ROOT/'data'),load_directory(a.incoming),decode(a.receipt.read_bytes()))
    a.report.parent.mkdir(parents=True,exist_ok=True)
    with a.report.open('x',encoding='utf-8') as out: json.dump(report,out,ensure_ascii=False,indent=2);out.write('\n')
    print('STRUCTURAL PASS: '+str(report['record_count'])+' records; '+str(len(report['added_ids']))+' added; '+str(len(report['changed_ids']))+' changed; '+str(len(report['withdrawn_ids']))+' withdrawn. Private review remains mandatory.')
if __name__=='__main__':
    try: main()
    except (ValueError,OSError,TypeError,KeyError) as e: print('HANDOFF BLOCKED: '+str(e),file=sys.stderr);sys.exit(1)
