"""Bounded diagnostic for official Victoria Times open-data archive. No content output."""
import collections, gzip, hashlib, io, json, re, sys, tarfile
from pathlib import Path

def inspect(raw):
    if not 0<len(raw)<=65536: raise ValueError('archive size outside pilot bound')
    seen=set(); issues=0; sections=0; total=0; levels=collections.Counter()
    with tarfile.open(fileobj=io.BytesIO(raw),mode='r:*') as tar:
        for member in tar:
            name=member.name.rstrip('/')
            if name=='.' and member.isdir(): continue
            if name.startswith('./'): name=name[2:]
            if name in seen or len(seen)>=64: raise ValueError('duplicate or excessive members')
            seen.add(name)
            if member.isdir() and name in ('VT','VT/1841'): continue
            if not member.isfile() or member.issparse() or not re.fullmatch(r'(?:VT/)?(?:1841/)?18410915\.json\.gz',name) or not 0<member.size<=65536:
                raise ValueError('unexpected archive member')
            with tar.extractfile(member) as f: compressed=f.read(65537)
            if len(compressed)!=member.size: raise ValueError('truncated archive')
            with gzip.GzipFile(fileobj=io.BytesIO(compressed)) as g: payload=g.read(1048577)
            total+=len(payload)
            if total>1048576: raise ValueError('expanded size exceeds bound')
            data=json.loads(payload)
            if not isinstance(data,list) or not data or len(data)>1000: raise ValueError('unexpected issue structure')
            for row in data:
                if not isinstance(row,dict) or not isinstance(row.get('LE'),str): raise ValueError('unexpected section structure')
                # Never print untrusted level strings: report known forms or unknown.
                level=row['LE'].lower()
                levels[level if level in ('document','page','article','doc','d','p','a') else 'unknown']+=1
                sections+=1
            issues+=1
    if issues!=1: raise ValueError('expected exactly one issue')
    return {'archive_bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'issues':issues,'sections':sections,'level_counts':dict(levels),'expanded_bytes':total,'public_export':False}

if __name__=='__main__':
    try:
        with open(sys.argv[1],'rb') as f: raw=f.read(65537)
        print(json.dumps(inspect(raw),sort_keys=True))
    except Exception as error:
        # Only report fixed error categories and sizes; never print names, text or values.
        allowed=('archive size outside pilot bound','duplicate or excessive members','unexpected archive member','truncated archive','expanded size exceeds bound','unexpected issue structure','unexpected section structure','expected exactly one issue')
        reason=str(error) if type(error) is ValueError and str(error) in allowed else type(error).__name__
        report={'status':'incompatible','reason':reason,'public_export':False}
        if 'raw' in locals():
            report['archive_bytes']=len(raw)
            report['sha256']=hashlib.sha256(raw).hexdigest()
            try:
                with tarfile.open(fileobj=io.BytesIO(raw),mode='r:*') as t:
                    member_types=collections.Counter()
                    for i,m in enumerate(t):
                        if i>=64: break
                        member_types['directory' if m.isdir() else 'regular_gzip' if m.isfile() and m.name.endswith('.json.gz') else 'other']+=1
                    report['member_types']=dict(member_types)
            except Exception: report['tar_readable']=False
        print(json.dumps(report,sort_keys=True))
        sys.exit(1)
