"""Verify an offline dataset preservation ZIP without extracting it.

A passing verification establishes fixity and internal consistency only.
It does not establish historical truth, depositor authority, rights or approval.
"""
import argparse, hashlib, json, re, stat, sys, zipfile
from pathlib import Path
from audit_handoff import FILES as HANDOFF_FILES, validate
from package_release import FILES

EXPECTED=set(FILES)|{'README.txt','rights-register.json','deposit-draft.json','SHA256SUMS'}
LIMIT=128*1024*1024
def require(ok,msg):
    if not ok: raise ValueError(msg)
def digest(b): return hashlib.sha256(b).hexdigest()
def verify(archive):
    require(archive.is_file() and archive.stat().st_size<=LIMIT,'Missing or oversized archive')
    with zipfile.ZipFile(archive) as z:
        infos=z.infolist()
        names=[i.filename for i in infos]
        require(len(names)==len(set(names)) and set(names)==EXPECTED,'Unexpected, duplicate or missing archive member')
        require(sum(i.file_size for i in infos)<=LIMIT,'Uncompressed limit exceeded')
        for i in infos:
            mode=i.external_attr>>16
            require(not i.is_dir() and not stat.S_ISLNK(mode) and not i.flag_bits&1,'Unsafe or encrypted member')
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
    rights=json.loads(payload['rights-register.json'])
    expected_rights=[{'id':r['id'],'attribution':r['attribution'],'reuse_notice':r['reuse_notice'],'sources':[{'source_id':s['source_id'],'url':s['url']} for s in r['sources']]} for r in rows.values()]
    require(rights==expected_rights,'Rights register inconsistent with records')
    meta=json.loads(payload['deposit-draft.json'])
    require(meta['version']==release['dataset_version'] and meta['record_count']==len(rows) and meta['project_url']==release['site_url'] and meta['resource_type']=='dataset','Deposit metadata mismatch')
    require(meta['doi'] is None and meta['licence'] is None,'Unexpected preassigned DOI or licence')
    return {'status':'FIXITY PASS — NOT DEPOSIT APPROVAL','archive_sha256':digest(archive.read_bytes()),'dataset_version':release['dataset_version'],'record_count':len(rows),'members':len(payload),'file_sha256':hashes,'draft_metadata':meta}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('archive',type=Path)
    p.add_argument('--report',type=Path)
    a=p.parse_args()
    result=verify(a.archive)
    if a.report:
        with a.report.open('x',encoding='utf-8') as f:json.dump(result,f,indent=2,ensure_ascii=False);f.write('\n')
    print('PASS: independent archive verification, '+str(result['members'])+' members, '+str(result['record_count'])+' reviewed records; SHA-256 '+result['archive_sha256'])
if __name__=='__main__':
    try:main()
    except (OSError,ValueError,TypeError,KeyError,zipfile.BadZipFile,RuntimeError) as e:print('VERIFY BLOCKED: '+str(e),file=sys.stderr);sys.exit(1)
