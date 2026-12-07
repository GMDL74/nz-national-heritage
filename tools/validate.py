"""Validate the public export, not the private evidence library."""
import json, re
import xml.etree.ElementTree as ET
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
from html_references import html_references
ROOT=Path(__file__).resolve().parents[1]
def read(p): return json.loads((ROOT/p).read_text(encoding='utf-8'))
def require(condition, message):
    if not condition: raise ValueError(message)
# Reuse the same strict structural gate as handoff and independent deposit verification.
from audit_handoff import load_directory, validate as validate_projection
by_id,scope,read_paths,release=validate_projection(load_directory(ROOT/'data'))
rows=list(by_id.values())
cols=read('data/collections.json')
ids=set(by_id)
manifest=read('data/search-index.json')
seen=set()
for shard in manifest['shards']:
    data=read('data/search/'+shard['file'])
    require(len(data)==shard['count'], 'shard count mismatch')
    for a in data:
        require(len(a)==(13 if manifest['format']==2 else 10) and a[0] not in seen, 'bad/duplicate search row')
        seen.add(a[0])
        original=by_id[a[0]]
        require(shard['collection']==original['collection'] and a[1:4]==[original['title'],original['summary'],original['status']], 'index content mismatch')
        require(a[7]==original['date'], 'index date mismatch')
        require(a[5:7]==[original['metadata'].get('author_display',''),original['metadata'].get('conflict','')] and a[8]==original['metadata'].get('locality',''), 'index author/conflict/locality mismatch')
        require(a[4]==read_paths[a[0]], 'search stable path mismatch')
        require(a[9]==[v for s in original['sources'] for v in (s['source_id'],s['locator'])], 'search source mismatch')
        if manifest['format']==2:
            require(a[10:]==[original['record_type'],original['date_type'],' · '.join(s['title'] for s in original['sources'])], 'index extended metadata mismatch')
        require(re.fullmatch('[a-f0-9]{24}',a[4]) and (ROOT/'records'/ (a[4]+'.html')).is_file(), 'missing stable record page')
require(seen==ids and manifest['total']==len(rows), 'search coverage mismatch')
paths=read_paths
require(set(paths)==ids and len(set(paths.values()))==len(ids), 'stable record path mismatch')
require(all(re.fullmatch('[a-f0-9]{24}',s) for s in paths.values()), 'invalid stable path')
class Links(HTMLParser):
    def __init__(self):
        super().__init__(); self.links=[]; self.ids=set()
        self.language=[]; self.viewport=[]; self.headings=[]; self.main=[]; self.images=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='html': self.language.append(a.get('lang'))
        if tag=='meta' and a.get('name')=='viewport': self.viewport.append(a.get('content',''))
        if re.fullmatch(r'h[1-6]',tag): self.headings.append(int(tag[1]))
        if tag=='main': self.main.append(a.get('id'))
        if tag=='img': self.images.append(a)
        self.links.extend(html_references(attrs))
        for k,v in attrs:
            if k=='id' and v:
                require(v not in self.ids, 'duplicate HTML ID: '+v)
                self.ids.add(v)
html_pages={}
for p in ROOT.rglob('*.html'):
    parser=Links();parser.feed(p.read_text(encoding='utf-8'));html_pages[p.resolve()]=parser
# Search-engine verification tokens and separate printable educational files are
# not part of the ordinary navigable archive. Audit exactly the sitemap and 404.
base=read('data/release.json')['site_url']
ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
locations=[x.text for x in ET.parse(ROOT/'sitemap.xml').findall('s:url/s:loc',ns)]
audit_pages=[]
for url in locations:
    require(url and url.startswith(base), 'Sitemap URL outside archive')
    audit_pages.append((ROOT/(url[len(base):] or 'index.html')).resolve())
audit_pages.append((ROOT/'404.html').resolve())
for p in audit_pages:
    require(p in html_pages, 'Missing audited HTML: '+str(p))
    h=html_pages[p]; label=str(p.relative_to(ROOT))
    require(h.language==['en-NZ'], 'Document language: '+label)
    require(len(h.viewport)==1 and 'width=device-width' in h.viewport[0] and 'initial-scale=1' in h.viewport[0] and 'user-scalable=no' not in h.viewport[0], 'Responsive viewport: '+label)
    require(h.headings.count(1)==1, 'Single main heading: '+label)
    require(h.main==['main'], 'Single main landmark: '+label)
    require(all(b<=a+1 for a,b in zip([0]+h.headings,h.headings)), 'Skipped heading level: '+label)
    for image in h.images:
        require('alt' in image, 'Missing image alternative: '+label)
        require(all(re.fullmatch(r'[1-9][0-9]*',image.get(k) or '') for k in ['width','height']), 'Missing intrinsic image dimensions: '+label)
print(f'PASS: semantic HTML, language, viewport, heading order and image attributes on {len(audit_pages)} public pages.')
for p,parser in html_pages.items():
    for url in parser.links:
        u=urlsplit(url)
        if u.scheme or u.netloc: continue
        urlpath=unquote(u.path)
        if urlpath.startswith('/nz-national-heritage/'):
            target=(ROOT/urlpath.removeprefix('/nz-national-heritage/')).resolve()
        else:
            target=(p.parent/urlpath).resolve() if urlpath else p
        require(target.is_relative_to(ROOT), f'path escapes root: {p.relative_to(ROOT)}: {url}')
        require(target.exists(), f'Broken link {p.relative_to(ROOT)}: {url}')
        if target.is_dir(): target=target/'index.html'
        if u.fragment and target in html_pages:
            # Only the explicit, generated exhibition-to-chronology collection route
            # is a recognised virtual fragment. All ordinary anchors remain strict.
            match=re.fullmatch(r'chronology\?collection=([a-z0-9-]+)',u.fragment)
            if p==(ROOT/'exhibitions.html').resolve() and target==(ROOT/'timelines.html').resolve() and not u.query and match:
                collection=match.group(1)
                require(collection in {r['collection'] for r in rows},f'Unknown chronology collection: {url}')
                require('timeline-collection' in html_pages[target].ids and any(r['collection']==collection and 'timeline-'+paths[r['id']] in html_pages[target].ids for r in rows),f'Missing chronology destination: {url}')
            else:
                require(unquote(u.fragment) in html_pages[target].ids, f'Broken anchor {p.relative_to(ROOT)}: {url}')
for p in ROOT.rglob('*'):
    if '.git' in p.parts: continue
    require(p.suffix.lower() not in {'.sqlite','.sqlite3','.db','.pem','.key'} and p.name!='.env', 'private file type: '+p.name)
print(f'PASS: {len(rows)} records, {len(cols)} collections, {len(seen)} indexed records; internal file links and export consistency checked.')
