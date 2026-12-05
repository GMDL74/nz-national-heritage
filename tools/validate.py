"""Validate the public export, not the private evidence library."""
import csv, json, re, sys
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
ROOT=Path(__file__).resolve().parents[1]
def read(p): return json.loads((ROOT/p).read_text(encoding='utf-8'))
def require(condition, message):
    if not condition: raise ValueError(message)
rows=read('data/records.json')
cols=read('data/collections.json')
scope=read('data/verification-scope.json')
ids={r['id'] for r in rows}
require(len(ids)==len(rows), 'duplicate record ID')
require(set(scope)==ids and all(scope.values()), 'verification scope mismatch')
allowed={'attribution','collection','date','date_type','id','metadata','record_type','reuse_notice','sources','status','summary','title'}
for r in rows:
    require(set(r)==allowed, 'unexpected record field: '+r['id'])
    require(r['collection'] in {c['id'] for c in cols}, 'unknown collection')
    require(r['status']=='Reviewed factual summary', 'unapproved record status')
    require(bool(r['sources']) and all(s.get('locator') and s.get('url','').startswith('https://') for s in r['sources']), 'missing source locator')
with (ROOT/'data/records.csv').open(encoding='utf-8',newline='') as f:
    csvrows=list(csv.DictReader(f))
require(len(csvrows)==len(rows) and {r['id'] for r in csvrows}==ids, 'CSV IDs differ')
for r in csvrows:
    original=next(x for x in rows if x['id']==r['id'])
    for key in allowed-{'metadata','sources'}:
        require(r[key]==original[key], 'CSV content mismatch '+r['id']+' '+key)
    require(json.loads(r['metadata'])==original['metadata'] and json.loads(r['sources'])==original['sources'], 'CSV nested content mismatch')
    require(r['verification_scope']==scope[r['id']], 'CSV scope mismatch')
manifest=read('data/search-index.json')
seen=set()
for shard in manifest['shards']:
    data=read('data/search/'+shard['file'])
    require(len(data)==shard['count'], 'shard count mismatch')
    for a in data:
        require(len(a)==(13 if manifest['format']==2 else 10) and a[0] not in seen, 'bad/duplicate search row')
        seen.add(a[0])
        original=next(x for x in rows if x['id']==a[0])
        require(shard['collection']==original['collection'] and a[1:4]==[original['title'],original['summary'],original['status']], 'index content mismatch')
        require(a[7]==original['date'], 'index date mismatch')
        if manifest['format']==2:
            require(a[10:]==[original['record_type'],original['date_type'],' · '.join(s['title'] for s in original['sources'])], 'index extended metadata mismatch')
        require(re.fullmatch('[a-f0-9]{24}',a[4]) and (ROOT/'records'/ (a[4]+'.html')).is_file(), 'missing stable record page')
require(seen==ids and manifest['total']==len(rows), 'search coverage mismatch')
class Links(HTMLParser):
    def __init__(self): super().__init__(); self.links=[]
    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if k in ('href','src','action') and v: self.links.append(v)
for p in ROOT.rglob('*.html'):
    parser=Links();parser.feed(p.read_text(encoding='utf-8'))
    for url in parser.links:
        u=urlsplit(url)
        if u.scheme or u.netloc or not u.path: continue
        urlpath=unquote(u.path)
        if urlpath.startswith('/nz-national-heritage/'):
            target=(ROOT/urlpath.removeprefix('/nz-national-heritage/')).resolve()
        else:
            target=(p.parent/urlpath).resolve()
        require(target.is_relative_to(ROOT), f'path escapes root: {p.relative_to(ROOT)}: {url}')
        require(target.exists(), f'Broken link {p.relative_to(ROOT)}: {url}')
for p in ROOT.rglob('*'):
    if '.git' in p.parts: continue
    require(p.suffix.lower() not in {'.sqlite','.sqlite3','.db','.pem','.key'} and p.name!='.env', 'private file type: '+p.name)
print(f'PASS: {len(rows)} records, {len(cols)} collections, {len(seen)} indexed records; internal file links and export consistency checked.')
