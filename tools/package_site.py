"""Build a deterministic, allowlisted static website candidate; never deploy."""
import argparse, csv, hashlib, json, re, subprocess, sys, zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit, unquote
from html.parser import HTMLParser
from xml.etree import ElementTree
from audit_handoff import safe_url
from html_references import html_references
ROOT=Path(__file__).resolve().parents[1]
def read(p): return json.loads((ROOT/p).read_text(encoding='utf-8'))
def require(ok,message):
    if not ok: raise ValueError(message)
GUIDE_FIELDS=['id','title','date','date_type','summary','source_id','url','locator','verification_scope','attribution','reuse_notice','review_date','review_type']
GUIDE_EDITIONS=(('lv01-source-guide-v1','1.0.0'),('lv01-source-guide-v1.1.0','1.1.0'),('lv01-source-guide-v1.2.0','1.2.0'))
def validate_educational_guide(guide,csv_stream,expected_version):
    require(expected_version in {v for _,v in GUIDE_EDITIONS},'Unapproved guide edition')
    require(isinstance(guide,dict) and set(guide)=={'classification','version','entries'},'Unexpected guide metadata')
    require(guide['classification']=='Educational source guide, separate from reviewed historical record dataset','Guide classification mismatch')
    require(guide['version']==expected_version,'Review source guide version before packaging')
    entries=guide['entries']
    require(isinstance(entries,list) and len(entries)>0,'Empty educational source guide')
    require(all(isinstance(e,dict) and set(e)==set(GUIDE_FIELDS) and all(isinstance(e[k],str) and (k=='date' or e[k].strip()) for k in GUIDE_FIELDS) for e in entries),'Unexpected guide fields')
    require(all(e['date'].strip() or (e['date']=='' and e['date_type']=='Catalogue/context entry, not a dated event') for e in entries),'Undated guide entry lacks explicit catalogue context')
    require(len({e['id'] for e in entries})==len(entries),'Duplicate guide identifiers')
    require(all(safe_url(e['url']) for e in entries),'Invalid guide source URL')
    reader=csv.DictReader(csv_stream)
    require(reader.fieldnames==GUIDE_FIELDS and list(reader)==entries,'Lost Voices CSV/JSON mismatch')
    return entries
def checked_public_path(root,name):
    require(isinstance(name,str) and bool(name) and not any(c.isspace() or ord(c)<32 or ord(c)==127 for c in name) and '\\' not in name,'Unsafe public path')
    posix=PurePosixPath(name)
    require(not posix.is_absolute() and posix.as_posix()==name and all(p not in ('.','..') for p in posix.parts),'Unsafe public path: '+name)
    target=root/name
    require(target.is_file() and target.resolve().is_relative_to(root.resolve()) and not any((root.joinpath(*posix.parts[:i])).is_symlink() for i in range(1,len(posix.parts)+1)),'Missing/unsafe public file '+name)
    return target
def files():
    release=read('data/release.json')
    sitemap=ElementTree.parse(ROOT/'sitemap.xml')
    base=release['site_url']
    names=set()
    for loc in sitemap.findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc'):
        require(loc.text.startswith(base),'Unexpected sitemap URL')
        p=loc.text[len(base):] or 'index.html'
        require(p.endswith('.html') and not p.startswith('/') and '..' not in PurePosixPath(p).parts and '\\' not in p,'Unsafe sitemap path')
        names.add(p)
    names.update(['404.html','.nojekyll','robots.txt','sitemap.xml','assets/site.css','assets/search.css','assets/home.css','assets/share.css','assets/share.js','assets/learning.css','assets/publications.css','data/publication-projects.json','assets/records.css','assets/typography.css','assets/fonts/SourceSerif4-Regular.woff2','assets/fonts/LICENSE-SourceSerif4.txt','assets/people.css','assets/exhibitions.css','assets/chronology.css','assets/chronology.js','assets/heritage-icon.svg','assets/search.js','assets/citation.js','assets/discovery-filter.js','assets/browse.js','assets/menu.js','assets/gary-mitchell.webp','data/records.json','data/records.csv','data/collections.json','data/release.json','data/record-paths.json','data/verification-scope.json','data/public-coverage.json','data/search-index.json','data/media.json','data/photograph-gallery.json','data/editorial-visuals.json','data/responsive-visuals.json','data/places.json','data/places.geojson','data/source-catalogue.json','data/public-benefit.json','data/teaching-resources.json','data/institutional-candidates.json','data/relationships.json','data/lv01-source-guide-v1.json','data/lv01-source-guide-v1.csv','docs/data-dictionary.md','docs/preservation.md'])
    for stem,version in GUIDE_EDITIONS:
        guide=read('data/'+stem+'.json')
        with (ROOT/('data/'+stem+'.csv')).open(encoding='utf-8',newline='') as f:
            validate_educational_guide(guide,f,version)
        names.update(['data/'+stem+'.json','data/'+stem+'.csv'])
    # Owner-authorised educational previews; not part of the historical record dataset.
    names.update(["education/EDU_Biography_Teacher.css","education/EDU_Biography_Teacher.html","education/EDU_Biography_Teacher.pdf","education/EDU_Biography_Workbook.css","education/EDU_Biography_Workbook.html","education/EDU_Biography_Workbook.pdf","education/EDU_Maps_Chronology_Teacher.css","education/EDU_Maps_Chronology_Teacher.html","education/EDU_Maps_Chronology_Teacher.pdf","education/EDU_Maps_Chronology_Workbook.css","education/EDU_Maps_Chronology_Workbook.html","education/EDU_Maps_Chronology_Workbook.pdf","education/EDU_Research_Skills_Teacher.css","education/EDU_Research_Skills_Teacher.html","education/EDU_Research_Skills_Teacher.pdf","education/EDU_Research_Skills_Workbook.css","education/EDU_Research_Skills_Workbook.html","education/EDU_Research_Skills_Workbook.pdf","education/index.css","education/index.html"])
    # Include the intentionally public IndexNow ownership token, not credentials.
    key='a7f3c291b6e8490f8c27d15e4b63a902'
    require((ROOT/(key+'.txt')).read_text(encoding='utf-8').strip()==key,'Invalid public IndexNow token')
    names.add(key+'.txt')
    for shard in read('data/search-index.json')['shards']:
        require(re.fullmatch(r'[a-z0-9-]+-[0-9]{5}\.json',shard['file']),'Unsafe search shard path')
        names.add('data/search/'+shard['file'])
    # Preserve search-engine ownership tokens without indexing them as archival pages.
    for p in ROOT.glob('google*.html'):
        if re.fullmatch(r'google[a-f0-9]+\.html',p.name) and p.read_text(encoding='utf-8').strip()=='google-site-verification: '+p.name: names.add(p.name)
    for register,folder in [('media','media'),('photograph-gallery','photos'),('editorial-visuals','editorial'),('responsive-visuals','responsive')]:
        for item in read('data/'+register+'.json'):
            name=item['file']
            require(isinstance(name,str) and re.fullmatch(r'assets/'+folder+r'/[a-z0-9][a-z0-9-]*\.(?:jpg|jpeg|png|webp)',name),'Unexpected registered media path')
            names.add(name)
    names.update(['assets/research-gateway.js','assets/research-gateway.css'])
    payload={}
    for p in sorted(names):
        payload[p]=checked_public_path(ROOT,p).read_bytes()
    class Links(HTMLParser):
        def __init__(self): super().__init__();self.urls=[]
        def handle_starttag(self,tag,attrs):
            self.urls.extend(html_references(attrs))
    for p,b in payload.items():
        if not p.endswith('.html'): continue
        h=Links();h.feed(b.decode('utf-8'))
        for url in h.urls:
            u=urlsplit(url)
            if u.scheme or u.netloc: continue
            part=unquote(u.path)
            if not part: continue
            if part.startswith('/nz-national-heritage/'):
                target=ROOT/part.removeprefix('/nz-national-heritage/')
            else: target=ROOT/Path(p).parent/part
            target=target.resolve()
            require(target.is_relative_to(ROOT),'Link escapes candidate root')
            rel=target.relative_to(ROOT).as_posix()
            if target.is_dir(): rel=(Path(rel)/'index.html').as_posix()
            require(rel in payload,'Candidate omits linked public file: '+p+' -> '+url)
    return release,payload
def zip_bytes(target,payload):
    with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for p,b in sorted(payload.items()):
            info=zipfile.ZipInfo(p,date_time=(1980,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
            z.writestr(info,b,compresslevel=9)
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',type=Path,required=True)
    output=parser.parse_args().output.resolve()
    require(not output.is_relative_to(ROOT),'Use an output directory outside the public repository')
    subprocess.run([sys.executable,str(ROOT/'tools/validate.py')],check=True)
    subprocess.run(['node',str(ROOT/'tools/generate.cjs'),'--check'],check=True)
    release,site=files()
    payload={'site/'+p:b for p,b in site.items()}
    payload['CANDIDATE.txt']=('Static website candidate; NOT approved for deployment.\nDataset version: '+release['dataset_version']+'\nNo private evidence library or test fixtures included.\nExtract site/ into a separate preview directory. Verify SHA256SUMS. Obtain owner release approval before hosting.\n').encode()
    payload['SHA256SUMS']=''.join(hashlib.sha256(b).hexdigest()+'  '+p+'\n' for p,b in sorted(payload.items())).encode()
    output.mkdir(parents=True,exist_ok=True)
    target=output/('heritage-static-v'+release['dataset_version']+'-candidate.zip')
    zip_bytes(target,payload)
    with zipfile.ZipFile(target) as z:
        require(z.testzip() is None and set(z.namelist())==set(payload),'Archive failed readback')
        require(all(z.read(p)==b for p,b in payload.items()),'Archive content mismatch')
        for line in z.read('SHA256SUMS').decode().splitlines():
            sha,p=line.split('  ',1);require(hashlib.sha256(z.read(p)).hexdigest()==sha,'Archive checksum mismatch '+p)
    second=output/(target.name+'.repeat')
    try:
        zip_bytes(second,payload);require(second.read_bytes()==target.read_bytes(),'Non-reproducible archive')
    finally: second.unlink(missing_ok=True)
    print('PASS: static website candidate, '+str(len(site))+' site files, SHA-256 '+hashlib.sha256(target.read_bytes()).hexdigest())
if __name__=='__main__':main()
