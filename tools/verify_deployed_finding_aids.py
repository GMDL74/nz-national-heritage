"""Compare currently deployed public finding aid files with pinned repository bytes."""
import hashlib,json,pathlib,sys
from urllib.request import Request,urlopen
from urllib.parse import quote
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE='https://gmdl74.github.io/nz-national-heritage/'
stems=['ww1-reference-locators-v1','nominal-roll-finding-aid-v1','rnzaf-reference-locators-v1','pow-reference-locators-v1','german-pow-reference-locators-v1']
files=['research-directory.html','search.html','data/records.json','data/search-index.json']+['data/'+s+ext for s in stems for ext in ('.json','.csv')]
failed=[]
for p in files:
    data=(ROOT/p).read_bytes()
    sha=hashlib.sha256(data).hexdigest()
    try:
        request=Request(BASE+quote(p,safe='/')+'?heritage_audit='+sha[:16],headers={'Cache-Control':'no-cache','User-Agent':'NZ-National-Heritage-Integrity-Audit/1.0'})
        with urlopen(request,timeout=20) as response:
            if response.status!=200 or not response.url.startswith(BASE):raise ValueError('unexpected HTTP response')
            remote=response.read(5000000)
        ok=remote==data
        print(json.dumps({'file':p,'match':ok,'expected_sha256':sha,'actual_sha256':hashlib.sha256(remote).hexdigest()}),flush=True)
        if not ok:failed.append(p)
    except Exception as e:
        failed.append(p);print(json.dumps({'file':p,'match':False,'error':type(e).__name__}),flush=True)
print(json.dumps({'matched':len(files)-len(failed),'total':len(files),'failed':failed,'expected_deployed_commit':'fcd618980575eeb54a0b18f1af58ecf3e41c4fb2'}),flush=True)
sys.exit(bool(failed))
