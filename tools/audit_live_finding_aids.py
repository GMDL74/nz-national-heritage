"""Audit published Pages bytes against the checked-out public source files.
Read-only; no provider person pages, private data, or raw source downloads.
"""
import hashlib,json,pathlib,sys,time
from urllib.request import Request,urlopen
from urllib.parse import quote
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE='https://gmdl74.github.io/nz-national-heritage/'
FILES=['research-directory.html','search.html','index.html','collections.html','collections/service-memory.html','collections/war-dead.html','collections/military-families.html','data/records.json','data/search-index.json','data/archival-discovery-v1.json']
m=json.loads((ROOT/'data/archival-discovery-v1.json').read_text())
for e in m['entries']:
    FILES.extend([e['file'],e['file'].removesuffix('.json')+'.csv'])
def get(path):
    req=Request(BASE+quote(path,safe='/')+'?heritage_audit='+hashlib.sha256((ROOT/path).read_bytes()).hexdigest()[:16],headers={'User-Agent':'NZ-National-Heritage-Public-Integrity-Audit/1.0','Cache-Control':'no-cache'})
    with urlopen(req,timeout=20) as r:
        if r.status!=200 or not r.url.startswith(BASE):raise ValueError('Unexpected response')
        return r.read(5000000)
FILES.extend(['data/rnzaf-name-index-v1.json','data/rnzaf-name-index-v1.csv','assets/rnzaf-name-search.js'])
FILES.extend(['data/ww1-name-index-v1.json','data/ww1-name-index-v1.csv','assets/ww1-name-search.js'])
FILES.extend(['data/pow-name-index-v1.json','data/pow-name-index-v1.csv','assets/pow-name-search.js'])
FILES.extend(['data/german-pow-name-index-v1.json','data/german-pow-name-index-v1.csv','assets/german-pow-name-search.js'])
FILES.extend(['assets/unified-discovery.js','assets/source-evidence-explorer.js','assets/nominal-personnel-search.js','assets/nominal-personnel-evidence.js'])
nominal=json.loads((ROOT/'data/nominal-personnel-v1/manifest.json').read_text())
FILES.extend(['data/nominal-personnel-v1/'+f for f in ['manifest.json',nominal['army_number_index']['file'],*(s['file'] for s in nominal['shards'])]])
FILES.append('data/nominal-personnel-v1/unit-directory.json')
FILES.extend(['timelines.html','assets/rnzaf-source-days.js','data/rnzaf-source-days-v1.json','data/rnzaf-source-days-v1.csv'])
FILES.extend(['public-benefit.html','data/research-progress-v1.json'])
failed=[]
for p in FILES:
    try:
        local=(ROOT/p).read_bytes();remote=get(p)
        if local!=remote:raise ValueError('Published bytes differ')
        print(json.dumps({'file':p,'status':'match','sha256':hashlib.sha256(remote).hexdigest()}))
    except Exception as e:
        failed.append(p);print(json.dumps({'file':p,'status':'not confirmed','reason':type(e).__name__}))
print(json.dumps({'expected_files':len(FILES),'matched':len(FILES)-len(failed),'failed':failed,'source_coverage':sum(e['covered_rows'] for e in m['entries'])}))
sys.exit(bool(failed))
