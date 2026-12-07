"""Verify an offline dataset preservation ZIP without extracting it.

A passing verification establishes fixity and internal consistency only.
It does not establish historical truth, depositor authority, rights or approval.
"""
import argparse, hashlib, io, json, re, stat, sys, zipfile
from collections import Counter
from pathlib import Path
from audit_handoff import FILES as HANDOFF_FILES, validate, decode
from package_release import FILES

EXPECTED=set(FILES)|{'README.txt','rights-register.json','deposit-draft.json','SHA256SUMS'}
LIMIT=128*1024*1024
def require(ok,msg):
    if not ok: raise ValueError(msg)
def digest(b): return hashlib.sha256(b).hexdigest()
def verify(archive,expected_sha256=None):
    require(archive.is_file() and archive.stat().st_size<=LIMIT,'Missing or oversized archive')
    # Hash and inspect the same bounded byte snapshot, not two separate reads.
    with archive.open('rb') as source:
        raw=source.read(LIMIT+1)
    require(len(raw)<=LIMIT,'Oversized archive')
    archive_sha256=digest(raw)
    if expected_sha256 is not None:
        require(isinstance(expected_sha256,str) and bool(re.fullmatch(r'[a-fA-F0-9]{64}',expected_sha256)),'Invalid expected archive SHA-256')
        require(archive_sha256==expected_sha256.lower(),'Trusted archive SHA-256 mismatch')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        infos=z.infolist()
        names=[i.filename for i in infos]
        require(len(names)==len(set(names)) and set(names)==EXPECTED,'Unexpected, duplicate or missing archive member')
        require(sum(i.file_size for i in infos)<=LIMIT,'Uncompressed limit exceeded')
        for i in infos:
            mode=i.external_attr>>16
            require(not i.is_dir() and stat.S_IFMT(mode) in (0,stat.S_IFREG) and not i.flag_bits&1,'Unsafe or encrypted member')
        payload={i.filename:z.read(i) for i in infos}
        require(z.testzip() is None,'ZIP integrity failure')
    hashes={}
    for line in payload['SHA256SUMS'].decode('utf-8').splitlines():
        require(bool(re.fullmatch('[a-f0-9]{64}  .+',line)),'Malformed manifest')
        sha,p=line.split('  ',1)
        require(p not in hashes and p in EXPECTED-{'SHA256SUMS'},'Unexpected or duplicate checksum entry')
        hashes[p]=sha
    require(set(hashes)==EXPECTED-{'SHA256SUMS'},'Incomplete checksum manifest')
    require(all(digest(payload[p])==sha for p,sha in hashes.items()),'SHA-256 mismatch')
    rows,scope,paths,release=validate({p:payload['data/'+p] for p in HANDOFF_FILES})
    rights=decode(payload['rights-register.json'])
    expected_rights=[{'id':r['id'],'attribution':r['attribution'],'reuse_notice':r['reuse_notice'],'sources':[{'source_id':s['source_id'],'url':s['url']} for s in r['sources']]} for r in rows.values()]
    require(rights==expected_rights,'Rights register inconsistent with records')
    # Coverage is a derived public summary: independently recompute from the
    # embedded validated records and collection register, including zero counts.
    coverage=decode(payload['data/public-coverage.json'])
    counts=Counter(r['collection'] for r in rows.values())
    expected_coverage={'dataset_version':release['dataset_version'],'total':len(rows),'collections':[{'id':c['id'],'count':counts[c['id']]} for c in decode(payload['data/collections.json'])]}
    require(isinstance(coverage,dict) and coverage==expected_coverage and type(coverage['total']) is int and all(type(c['count']) is int for c in coverage['collections']),'Public coverage mismatch')
    meta=decode(payload['deposit-draft.json'])
    require(isinstance(meta,dict) and set(meta)=={'title','version','resource_type','description','record_count','project_url','doi','licence','status'},'Unexpected deposit metadata fields')
    require(meta['version']==release['dataset_version'] and type(meta['record_count']) is int and meta['record_count']==len(rows) and meta['project_url']==release['site_url'] and meta['resource_type']=='dataset','Deposit metadata mismatch')
    require(meta['doi'] is None and meta['licence'] is None,'Unexpected preassigned DOI or licence')
    require(meta['title']=='New Zealand National Heritage: reviewed historical record summaries' and meta['description']=='Reviewed factual summaries with source references and verification limits.' and meta['status']=='Candidate: contributor, rights and publication approval required.','Unexpected deposit draft statements')
    return {'status':'FIXITY PASS — NOT DEPOSIT APPROVAL','archive_sha256':archive_sha256,'trusted_digest_matched':expected_sha256 is not None,'dataset_version':release['dataset_version'],'record_count':len(rows),'members':len(payload),'file_sha256':hashes,'draft_metadata':meta}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('archive',type=Path)
    p.add_argument('--report',type=Path)
    p.add_argument('--expected-sha256',help='Previously verified archive digest from independent trusted storage')
    a=p.parse_args()
    result=verify(a.archive,a.expected_sha256)
    if a.report:
        with a.report.open('x',encoding='utf-8') as f:json.dump(result,f,indent=2,ensure_ascii=False);f.write('\n')
    print('PASS: independent archive verification, '+str(result['members'])+' members, '+str(result['record_count'])+' reviewed records; SHA-256 '+result['archive_sha256'])
if __name__=='__main__':
    try:main()
    except (OSError,ValueError,TypeError,KeyError,zipfile.BadZipFile,RuntimeError) as e:print('VERIFY BLOCKED: '+str(e),file=sys.stderr);sys.exit(1)
