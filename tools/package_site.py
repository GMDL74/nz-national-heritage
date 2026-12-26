"""Build a deterministic, allowlisted static website candidate; never deploy."""
import argparse, csv, hashlib, json, re, subprocess, sys, zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit, unquote
from html.parser import HTMLParser
from xml.etree import ElementTree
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
    def safe_url(value):
        try:
            u=urlsplit(value)
            return u.scheme=='https' and bool(u.hostname) and u.username is None and u.password is None and not any(c.isspace() or ord(c)<32 or ord(c)==127 for c in value)
        except ValueError:
            return False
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
    names.update(['404.html','.nojekyll','robots.txt','sitemap.xml','assets/site.css','assets/search.css','assets/share.css','assets/share.js','assets/learning.css','assets/publications.css','data/publication-projects.json','assets/records.css','assets/typography.css','assets/fonts/SourceSerif4-Regular.woff2','assets/fonts/LICENSE-SourceSerif4.txt','assets/people.css','assets/exhibitions.css','assets/chronology.css','assets/chronology.js','assets/heritage-icon.svg','assets/search.js','assets/citation.js','assets/discovery-filter.js','assets/browse.js','assets/menu.js','assets/gary-mitchell.webp','data/records.json','data/records.csv','data/collections.json','data/release.json','data/record-paths.json','data/verification-scope.json','data/public-coverage.json','data/search-index.json','data/media.json','data/photograph-gallery.json','data/editorial-visuals.json','data/responsive-visuals.json','data/places.json','data/places.geojson','data/source-catalogue.json','data/public-benefit.json','data/teaching-resources.json','data/institutional-candidates.json','data/relationships.json','data/lv01-source-guide-v1.json','data/lv01-source-guide-v1.csv','docs/data-dictionary.md','docs/preservation.md'])
    # Explicitly cleared AWM research-gateway illustration, separate from record-evidence media.
    names.add('assets/weathers-vc-p05212-003.webp')
    for stem,version in GUIDE_EDITIONS:
        guide=read('data/'+stem+'.json')
        with (ROOT/('data/'+stem+'.csv')).open(encoding='utf-8',newline='') as f:
            validate_educational_guide(guide,f,version)
        names.update(['data/'+stem+'.json','data/'+stem+'.csv'])
    # A reading room is a derivative of these exact current public payloads.
    reader_ids=['PR001-ANT-001','PR001-ANT-002','PR001-ANT-003','PR013-ANT-010']
    public_rows={r['id']:r for r in read('data/records.json')}
    scopes=read('data/verification-scope.json'); paths=read('data/record-paths.json')
    reader=read('data/antarctic-reading-room-v1.json')
    require(reader=={'format':'nznheritage-reading-room-v1','dataset_version':release['dataset_version'],'title':'Science, service and the Antarctic record','canonical_url':base+'guides/antarctic-science.html','records':[{**public_rows[i],'verification_scope':scopes[i],'canonical_url':base+'records/'+paths[i]+'.html'} for i in reader_ids]},'Stale reading-room evidence')
    names.update(['assets/evidence-reader.css','data/antarctic-reading-room-v1.json','data/content-derivations-v1.json'])
    # Military discovery programme definitions only; separate from reviewed records.
    programme_stem='data/military-discovery-programmes'
    programme_data=read(programme_stem+'.json')
    require(set(programme_data)=={'version','scope','programmes'} and programme_data['version']=='0.1.0' and programme_data['scope']=='Programme descriptions only; no historical findings','Invalid military programme metadata')
    programmes=programme_data['programmes']
    require(len(programmes)==7 and {p['id'] for p in programmes}=={'lost-identity','forgotten-witnesses','enemy-archives','last-known-whereabouts','forgotten-gallantry','record-restoration','faces-without-names'},'Unexpected military programmes')
    require(all(set(p)=={'id','title','focus','method','sources','status'} and p['status']=='Research programme in development' and len(p['sources'])==2 and all(set(s)=={'label','url'} and s['url'].startswith('https://') for s in p['sources']) for p in programmes),'Unexpected military programme fields')
    with (ROOT/(programme_stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.DictReader(f)
        fields=['id','title','focus','method','source_1','source_2','status']
        expected=[{**{k:p[k] for k in ('id','title','focus','method','status')},'source_1':p['sources'][0]['url'],'source_2':p['sources'][1]['url']} for p in programmes]
        require(reader.fieldnames==fields and list(reader)==expected,'Military programme CSV/JSON mismatch')
    names.update([programme_stem+'.json',programme_stem+'.csv'])
    # Owner-authorised educational previews; not part of the historical record dataset.
    names.update(["education/EDU_Biography_Teacher.css","education/EDU_Biography_Teacher.html","education/EDU_Biography_Teacher.pdf","education/EDU_Biography_Workbook.css","education/EDU_Biography_Workbook.html","education/EDU_Biography_Workbook.pdf","education/EDU_Maps_Chronology_Teacher.css","education/EDU_Maps_Chronology_Teacher.html","education/EDU_Maps_Chronology_Teacher.pdf","education/EDU_Maps_Chronology_Workbook.css","education/EDU_Maps_Chronology_Workbook.html","education/EDU_Maps_Chronology_Workbook.pdf","education/EDU_Research_Skills_Teacher.css","education/EDU_Research_Skills_Teacher.html","education/EDU_Research_Skills_Teacher.pdf","education/EDU_Research_Skills_Workbook.css","education/EDU_Research_Skills_Workbook.html","education/EDU_Research_Skills_Workbook.pdf","education/index.css","education/index.html"])
    # Explicitly allowlist new review-candidate education pages and header-only offline templates.
    names.update(['education/EDU_Evidence_Care_Workbook.html','education/EDU_Evidence_Care_Teacher.html','education/EDU_Evidence_Care.css'])
    toolkit_fields={
        'search':'search_id,research_question,searched_on,repository,collection,query,filters,scope_inspected,result_or_no_result,access_limitations,next_step',
        'evidence':'claim_id,claim_text,source_id,creator,title,source_date,date_meaning,repository,collection,item_identifier,locator,source_url,accessed_on,material_inspected,observation,source_dependency,contradiction,confidence_reason,unresolved_question',
        'rights':'source_id,custodian,material_type,access_conditions,rights_statement,rights_source_url,intended_use,permission_reference,privacy_review,cultural_guidance,review_date,decision,remaining_conditions',
        'corrections':'change_id,record_id,public_url,previous_version,proposed_version,issue_type,previous_statement,proposed_statement,source_ids,reason,review_status,review_date,publication_status',
    }
    for stem,header in toolkit_fields.items():
        p='data/toolkit-'+stem+'-blank.csv'
        require((ROOT/p).read_bytes()==(header+'\n').encode('utf-8'),'Toolkit must remain header-only: '+p)
        names.add(p)
    # Versioned, generated text-only public research readers; generator --check verifies exact content.
    names.update(["data/research-handbook-v1.txt","data/letters-across-distance-v1.txt","data/care-across-conflicts-v1.txt","data/postwar-overseas-service-v1.txt","data/merchant-navy-service-v1.txt"])
    # Include the intentionally public IndexNow ownership token, not credentials.
    key='a7f3c291b6e8490f8c27d15e4b63a902'
    require((ROOT/(key+'.txt')).read_text(encoding='utf-8').strip()==key,'Invalid public IndexNow token')
    names.add(key+'.txt')
    for shard in read('data/search-index.json')['shards']:
        names.add('data/search/'+shard['file'])
    # Preserve search-engine ownership tokens without indexing them as archival pages.
    for p in ROOT.glob('google*.html'):
        if re.fullmatch(r'google[a-f0-9]+\.html',p.name) and p.read_text(encoding='utf-8').strip()=='google-site-verification: '+p.name: names.add(p.name)
    for item in read('data/media.json')+read('data/photograph-gallery.json')+read('data/editorial-visuals.json')+read('data/responsive-visuals.json'): names.add(item['file'])
    names.update(['assets/research-gateway.js','assets/research-gateway.css'])
    # Separate bibliographic source pilot; no native OCR, personal data or private staging.
    pilot_stem='data/papers-past-source-pilot-v1'
    pilot=read(pilot_stem+'.json')
    pilot_fields=["id","publication","date","title","page","url","attribution","review_scope","review_date"]
    require(set(pilot)=={'classification','version','entries'} and pilot['classification']=='Bibliographic references only; not reviewed historical records' and pilot['version']=='1.0.0','Invalid source pilot header')
    entries=pilot['entries']
    require(isinstance(entries,list) and len(entries)==2,'Review source pilot changes before packaging')
    require(all(set(e)==set(pilot_fields) and all(isinstance(v,str) for v in e.values()) for e in entries),'Unexpected source pilot fields')
    require({(e['id'],e['page']) for e in entries}=={('VT18410915.2.5','2'),('VT18410915.2.6','3')},'Unapproved source references')
    require(all(e['publication']=='Victoria Times' and e['date']=='1841-09-15' and e['title']=='Untitled' and e['url']=='https://paperspast.natlib.govt.nz/newspapers/'+e['id'] and e['attribution']=='National Library of New Zealand — Papers Past' and e['review_scope']=='Bibliographic metadata from provider-indexed catalogue entry; no transcription or historical claim verified' and e['review_date']=='2026-12-08' for e in entries),'Unapproved source pilot values')
    with (ROOT/(pilot_stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.DictReader(f)
        require(reader.fieldnames==pilot_fields and list(reader)==entries,'Source pilot CSV/JSON mismatch')
    names.update([pilot_stem+'.json',pilot_stem+'.csv'])
    # External source catalogue only; never package native source files.
    military_stem='data/military-source-library-v1'
    military=read(military_stem+'.json')
    military_fields=["id","title","doi","source_url","download_url","file","credit","license","rows","note","sha256"]
    require(set(military)=={'classification','version','entries'} and military['classification']=='External institutional source catalogue; not project historical records' and military['version']=='1.0.0','Invalid military source catalogue')
    military_entries=military['entries']
    require(isinstance(military_entries,list) and len(military_entries)==6,'Review military source catalogue changes')
    require(all(isinstance(e,dict) and set(e)==set(military_fields) and all(isinstance(v,str) for v in e.values()) for e in military_entries),'Unexpected source catalogue fields')
    require({e['doi'] for e in military_entries}=={"10.5281/zenodo.4456159","10.5281/zenodo.3975227","10.5281/zenodo.3860962","10.5281/zenodo.3955186","10.5281/zenodo.3530901","10.5281/zenodo.8180504"},'Unapproved source DOI')
    require(len({e['id'] for e in military_entries})==6 and all(e['source_url']=='https://zenodo.org/records/'+e['doi'].split('.')[-1] and e['download_url'].startswith(e['source_url']+'/files/') and e['rows'].isdigit() and (e['sha256']=='' or re.fullmatch(r'[0-9a-f]{64}',e['sha256'])) for e in military_entries),'Invalid source catalogue values')
    with (ROOT/(military_stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.DictReader(f)
        require(reader.fieldnames==military_fields and list(reader)==military_entries,'Military catalogue CSV/JSON mismatch')
    names.update([military_stem+'.json',military_stem+'.csv','assets/military-source-viewer.js'])
    # Separate public archival locators; no personal-field candidate or source workbook.
    stem='data/ww1-reference-locators-v1'
    refs=read(stem+'.json')
    require(set(refs)=={'classification','version','source','counts','pairs_sha256','pairs'} and refs['classification']=='Public institutional archival reference locators only; not project historical records' and refs['version']=='1.0.0','Invalid archival locator metadata')
    require(refs['source']=={"doi":"10.5281/zenodo.4456159","url":"https://zenodo.org/records/4456159","credit":"Victoria Passau; Auckland War Memorial Museum","licence":"CC BY 4.0","licence_url":"https://creativecommons.org/licenses/by/4.0/","source_sha256":"965d6896fb78410429e6ca636051fd6c66192ba20fa6a00bb366c263994173e6","changes":"Only Cenotaph identifier and primary worksheet row from eligible candidate; no personal fields reproduced."} and refs['counts']=={"source_rows":7289,"included":7219,"distinct_identifiers":7201,"excluded":70},'Unapproved reference provenance')
    pairs=refs['pairs']
    require(isinstance(pairs,list) and len(pairs)==7219 and all(isinstance(p,list) and len(p)==2 and isinstance(p[0],str) and re.fullmatch(r'C?[1-9][0-9]{0,9}',p[0]) and type(p[1]) is int and 2<=p[1]<=10000 for p in pairs),'Unexpected reference shape')
    require(len({p[0] for p in pairs})==7201 and len({p[1] for p in pairs})==7219,'Reference counts changed')
    require(refs['pairs_sha256']=='ca49a21becc0627b6467d1c46b220460329c05d718c5f10b69ef005f70624d0c' and hashlib.sha256(json.dumps(pairs,separators=(',',':')).encode()).hexdigest()==refs['pairs_sha256'],'Reference digest mismatch')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['cenotaph_id','source_row'] and list(reader)==[[i,str(r)] for i,r in pairs],'Reference CSV mismatch')
    names.update([stem+'.json',stem+'.csv','assets/ww1-reference-finder.js'])
    # Aggregate institutional finding aid, no personal records.
    stem='data/nominal-roll-finding-aid-v1'
    aid=read(stem+'.json')
    require(set(aid)=={'classification','version','source','counts','triples_sha256','triples'} and aid['classification']=='Institutional archival finding aid; aggregate source rows, not individual historical records' and aid['version']=='1.0.0','Invalid nominal finding aid metadata')
    require(aid['source']=={"doi":"10.5281/zenodo.3530901","url":"https://zenodo.org/records/3530901","credit":"New Zealand Army, 2nd Expeditionary Force; Government Printer; Auckland War Memorial Museum (hosting institution)","licence":"CC BY 4.0","licence_url":"https://creativecommons.org/licenses/by/4.0/","source_sha256":"bf1b17b0569af2c3290cbe4916cb4b3bfa5e1ebbfda549a03b38013df94646a8","changes":"Aggregate count of source rows for each original volume and page; no individual fields reproduced."} and aid['counts']=={"source_rows":124630,"volumes":16,"distinct_volume_pages":3210,"excluded_rows":0},'Unapproved nominal finding aid provenance')
    triples=aid['triples']
    require(isinstance(triples,list) and len(triples)==3210 and all(isinstance(t,list) and len(t)==3 and all(type(n) is int for n in t) and 1<=t[0]<=16 and 1<=t[1]<=10000 and t[2]>0 for t in triples),'Invalid nominal finding aid shape')
    require(len({(v,p) for v,p,n in triples})==3210 and {v for v,p,n in triples}==set(range(1,17)) and sum(n for v,p,n in triples)==124630 and triples==sorted(triples),'Nominal finding aid counts or order changed')
    require(aid['triples_sha256']=='ee384efc81d6ad31bafd69ed433b3ff8a012c40c59a3fd48319ce78ef78c559a' and hashlib.sha256(json.dumps(triples,separators=(',',':')).encode()).hexdigest()==aid['triples_sha256'],'Nominal finding aid digest mismatch')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['volume','page','source_entries'] and list(reader)==[[str(n) for n in t] for t in triples],'Nominal finding aid CSV mismatch')
    names.update([stem+'.json',stem+'.csv','assets/nominal-finding-aid.js'])
    # RNZAF archival locators only; no biography data.
    stem='data/rnzaf-reference-locators-v1'
    refs=read(stem+'.json')
    require(set(refs)=={'classification','version','source','counts','pairs_sha256','pairs'} and refs['classification']=='Public institutional archival reference locators only; not project historical records' and refs['version']=='1.0.0','Invalid RNZAF metadata')
    require(refs['source']=={"doi":"10.5281/zenodo.8180504","url":"https://zenodo.org/records/8180504","credit":"Royal New Zealand Air Force; Archives New Zealand and Auckland War Memorial Museum (transcription collaboration)","licence":"CC BY 2.0","licence_url":"https://creativecommons.org/licenses/by/2.0/","source_sha256":"0d566905db83d3ea580ca4a7de0a3d506686c9e7ba7bc1d5ce3f4b8f928bf30b","changes":"Only Online Cenotaph identifier and primary worksheet row; biography fields omitted."} and refs['counts']=={"source_rows":3967,"included":3966,"distinct_identifiers":3966,"excluded":1},'Unapproved RNZAF provenance')
    pairs=refs['pairs']
    require(isinstance(pairs,list) and len(pairs)==3966 and all(isinstance(p,list) and len(p)==2 and isinstance(p[0],str) and re.fullmatch(r'C?[1-9][0-9]{0,9}',p[0]) and type(p[1]) is int and 2<=p[1]<=10000 for p in pairs),'Invalid RNZAF locator shape')
    require(len({p[0] for p in pairs})==3966 and len({p[1] for p in pairs})==3966,'RNZAF counts changed')
    require(refs['pairs_sha256']=='722b3ce8fd9731df5c1b28edd6e3370a7ad7eb62e31c39ae80bbf2a1033369b2' and hashlib.sha256(json.dumps(pairs,separators=(',',':')).encode()).hexdigest()==refs['pairs_sha256'],'RNZAF digest mismatch')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['cenotaph_id','source_row'] and list(reader)==[[i,str(r)] for i,r in pairs],'RNZAF CSV mismatch')
    names.update([stem+'.json',stem+'.csv','assets/rnzaf-reference-finder.js'])
    # pow-roll public reference-only data.
    stem='data/pow-reference-locators-v1'
    refs=read(stem+'.json')
    require(set(refs)=={'classification','version','source','counts','pairs_sha256','pairs'} and refs['classification']=='Public institutional archival reference locators only; not project historical records' and refs['version']=='1.0.0','Invalid pow-roll metadata')
    require(refs['source']=={"doi":"10.5281/zenodo.3860962","url":"https://zenodo.org/records/3860962","credit":"Victoria Passau; Auckland War Memorial Museum","licence":"CC BY 4.0","licence_url":"https://creativecommons.org/licenses/by/4.0/","source_sha256":"005404b5762adc1e9d72fd9dd6c92af1317d207af4f23e88587544bb72aa3f37","changes":"Only provider Cenotaph identifier and original worksheet row; all other source fields omitted."} and refs['counts']=={"source_rows":6587,"included":6580,"distinct_identifiers":6576,"excluded":7},'Unapproved pow-roll provenance')
    pairs=refs['pairs']
    require(isinstance(pairs,list) and len(pairs)==6580 and all(isinstance(p,list) and len(p)==2 and isinstance(p[0],str) and re.fullmatch(r'C?[1-9][0-9]{0,9}',p[0]) and type(p[1]) is int and 2<=p[1]<=10000 for p in pairs),'Invalid pow-roll locator shape')
    require(len({p[0] for p in pairs})==6576 and len({p[1] for p in pairs})==6580,'pow-roll counts changed')
    require(refs['pairs_sha256']=='11f91c1cf0029b6ad2ee7b25b9e71574afe6ac4ba218bfb23278423407f2b675' and hashlib.sha256(json.dumps(pairs,separators=(',',':')).encode()).hexdigest()==refs['pairs_sha256'],'pow-roll digest mismatch')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['cenotaph_id','source_row'] and list(reader)==[[i,str(r)] for i,r in pairs],'pow-roll CSV mismatch')
    names.update([stem+'.json',stem+'.csv','assets/pow-reference-finder.js'])
    # german-pow public reference-only data.
    stem='data/german-pow-reference-locators-v1'
    refs=read(stem+'.json')
    require(set(refs)=={'classification','version','source','counts','pairs_sha256','pairs'} and refs['classification']=='Public institutional archival reference locators only; not project historical records' and refs['version']=='1.0.0','Invalid german-pow metadata')
    require(refs['source']=={"doi":"10.5281/zenodo.3955186","url":"https://zenodo.org/records/3955186","credit":"Great Britain Army; Auckland War Memorial Museum (hosting institution)","licence":"CC BY 4.0","licence_url":"https://creativecommons.org/licenses/by/4.0/","source_sha256":"a390fe4000de93873c6f119865ddbb9f3faa28dad44323fd68d5e33e066719c4","changes":"Only provider Cenotaph identifier and logical CSV record ordinal (header = 1); all other source fields omitted."} and refs['counts']=={"source_rows":6370,"included":6368,"distinct_identifiers":6365,"excluded":2},'Unapproved german-pow provenance')
    pairs=refs['pairs']
    require(isinstance(pairs,list) and len(pairs)==6368 and all(isinstance(p,list) and len(p)==2 and isinstance(p[0],str) and re.fullmatch(r'C?[1-9][0-9]{0,9}',p[0]) and type(p[1]) is int and 2<=p[1]<=10000 for p in pairs),'Invalid german-pow locator shape')
    require(len({p[0] for p in pairs})==6365 and len({p[1] for p in pairs})==6368,'german-pow counts changed')
    require(refs['pairs_sha256']=='8823d625c3380ba9a282bd08c13272843589f9bf6403f98a134262366ad9050d' and hashlib.sha256(json.dumps(pairs,separators=(',',':')).encode()).hexdigest()==refs['pairs_sha256'],'german-pow digest mismatch')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['cenotaph_id','source_row'] and list(reader)==[[i,str(r)] for i,r in pairs],'german-pow CSV mismatch')
    names.update([stem+'.json',stem+'.csv','assets/german-pow-reference-finder.js'])
    # Category-aware public institutional finding aid manifest.
    discovery=read('data/archival-discovery-v1.json')
    require(discovery=={"classification":"Institutional finding aids, separate from reviewed project records","version":"1.0.0","entries":[{"id":"ww1","title":"WWI Roll of Honour","anchor":"ww1-reference-index","file":"data/ww1-reference-locators-v1.json","kind":"cenotaph","locators":7219,"source_rows":7289,"covered_rows":7219,"categories":["service-memory","war-dead","military-families"]},{"id":"nominal","title":"2NZEF nominal rolls","anchor":"nominal-roll-finding-aid","file":"data/nominal-roll-finding-aid-v1.json","kind":"volume-page","locators":3210,"source_rows":124630,"covered_rows":124630,"categories":["service-memory","military-families"]},{"id":"rnzaf","title":"RNZAF deceased personnel","anchor":"rnzaf-reference-index","file":"data/rnzaf-reference-locators-v1.json","kind":"cenotaph","locators":3966,"source_rows":3967,"covered_rows":3966,"categories":["service-memory","war-dead","military-families"]},{"id":"pow","title":"WWII prisoner-of-war register","anchor":"pow-reference-index","file":"data/pow-reference-locators-v1.json","kind":"cenotaph","locators":6580,"source_rows":6587,"covered_rows":6580,"categories":["service-memory","military-families"]},{"id":"german-pow","title":"German captivity register","anchor":"german-pow-reference-index","file":"data/german-pow-reference-locators-v1.json","kind":"cenotaph","locators":6368,"source_rows":6370,"covered_rows":6368,"categories":["service-memory","military-families"]}]},'Unexpected institutional discovery manifest')
    require(sum(m['covered_rows'] for m in discovery['entries'])==148763,'Institutional source coverage mismatch')
    for m in discovery['entries']:
        d=read(m['file'])
        require(len(d['pairs'] if m['kind']=='cenotaph' else d['triples'])==m['locators'],'Institutional locator count mismatch')
        require(d['counts']['source_rows']==m['source_rows'],'Institutional source count mismatch')
        require(m['file'] in names and ('id="'+m['anchor']+'"') in (ROOT/'research-directory.html').read_text(encoding='utf-8'),'Institutional finder missing')
        for category in m['categories']:
            require(('research-directory.html#'+m['anchor']) in (ROOT/('collections/'+category+'.html')).read_text(encoding='utf-8'),'Missing collection cross-reference')
    names.update(['data/archival-discovery-v1.json','assets/institutional-discovery.js'])
    names.update(['assets/unified-discovery.js','assets/source-evidence-explorer.js'])
    # Minimal, licensed RNZAF name finding aid, separate from verified records.
    import unicodedata
    stem='data/rnzaf-name-index-v1'
    idx=read(stem+'.json')
    require(set(idx)=={'classification','version','source','counts','rows_sha256','rows'} and idx['classification']=="Institutional deceased-personnel name finding aid; not verified project biographies" and idx['version']=='1.0.0','Invalid RNZAF name metadata')
    require(idx['source']=={"doi":"10.5281/zenodo.8180504","url":"https://zenodo.org/records/8180504","credit":"Royal New Zealand Air Force; Archives New Zealand and Auckland War Memorial Museum (transcription collaboration)","licence":"CC BY 2.0","licence_url":"https://creativecommons.org/licenses/by/2.0/","source_sha256":"0d566905db83d3ea580ca4a7de0a3d506686c9e7ba7bc1d5ce3f4b8f928bf30b","changes":"Only source-listed surname, firstnames, Online Cenotaph identifier and original worksheet row; all other biography fields omitted."} and idx['counts']=={"source_rows":3967,"included":3965,"excluded":2,"distinct_identifiers":3965},'Unapproved RNZAF name provenance')
    def name_ok(v):
        return isinstance(v,str) and 0<len(v)<=100 and any(c.isalpha() for c in v) and all(unicodedata.category(c).startswith(('L','M')) or c in " -'’." for c in v)
    rr=idx['rows']
    require(isinstance(rr,list) and len(rr)==3965 and all(isinstance(r,list) and len(r)==4 and isinstance(r[0],str) and re.fullmatch(r'C?[1-9][0-9]{0,9}',r[0]) and type(r[1]) is int and 2<=r[1]<=10000 and all(name_ok(n) for n in r[2:]) for r in rr),'Invalid RNZAF name rows')
    require(len({r[0] for r in rr})==3965 and len({r[1] for r in rr})==3965,'RNZAF name duplicate locators')
    original=dict(read('data/rnzaf-reference-locators-v1.json')['pairs'])
    require(all(original.get(r[0])==r[1] for r in rr),'RNZAF name source locator mismatch')
    require(idx['rows_sha256']=='885aee6023f659c3e6ea5a972c585af70ba5400e8cd4fc69b67d03895148ab03' and hashlib.sha256(json.dumps(rr,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()==idx['rows_sha256'],'RNZAF name digest mismatch')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['cenotaph_id','source_row','surname','firstnames'] and list(reader)==[[i,str(r),s,g] for i,r,s,g in rr],'RNZAF name CSV mismatch')
    names.update([stem+'.json',stem+'.csv','assets/rnzaf-name-search.js'])
    # Licensed WWI name finding aid; preserve duplicate source rows.
    stem='data/ww1-name-index-v1'
    idx=read(stem+'.json')
    require(set(idx)=={'classification','version','source','counts','rows_sha256','rows'} and idx['classification']=="Institutional historical Roll of Honour name finding aid; not verified project biographies" and idx['version']=='1.0.0','Invalid WWI name metadata')
    require(idx['source']=={"doi":"10.5281/zenodo.4456159","url":"https://zenodo.org/records/4456159","credit":"Victoria Passau; Auckland War Memorial Museum","licence":"CC BY 4.0","licence_url":"https://creativecommons.org/licenses/by/4.0/","source_sha256":"965d6896fb78410429e6ca636051fd6c66192ba20fa6a00bb366c263994173e6","changes":"Only source-listed surname, given name, Online Cenotaph identifier and original worksheet row; all other fields omitted."} and idx['counts']=={"source_rows":7289,"included":7196,"excluded":93,"distinct_identifiers":7178},'Unapproved WWI name provenance')
    rr=idx['rows']
    require(isinstance(rr,list) and len(rr)==7196 and all(isinstance(r,list) and len(r)==4 and isinstance(r[0],str) and re.fullmatch(r'C?[1-9][0-9]{0,9}',r[0]) and type(r[1]) is int and 2<=r[1]<=10000 and all(name_ok(n) for n in r[2:]) for r in rr),'Invalid WWI name rows')
    require(len({r[0] for r in rr})==7178 and len({r[1] for r in rr})==7196,'WWI name locator counts changed')
    original={tuple(p) for p in read('data/ww1-reference-locators-v1.json')['pairs']}
    require(all(tuple(r[:2]) in original for r in rr),'WWI name source locator mismatch')
    require(idx['rows_sha256']=='aa503b37cbda17688e029028042f87ba754ed7e72124fbd0a37aa525edc98488' and hashlib.sha256(json.dumps(rr,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()==idx['rows_sha256'],'WWI name digest mismatch')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['cenotaph_id','source_row','surname','firstnames'] and list(reader)==[[i,str(r),s,g] for i,r,s,g in rr],'WWI name CSV mismatch')
    names.update([stem+'.json',stem+'.csv','assets/ww1-name-search.js'])
    # Licensed Auckland WWII Roll of Honour name/locator projection.
    stem='data/wwii-name-index-v1'
    idx=read(stem+'.json')
    require(set(idx)=={'classification','version','source','counts','rows_sha256','rows'} and idx['classification']=='Institutional historical Roll of Honour name finding aid; not verified project biographies' and idx['version']=='1.0.0','Invalid WWII roll metadata')
    require(idx['source']=={"doi":"10.5281/zenodo.3975227","url":"https://zenodo.org/records/3975227","credit":"Auckland War Memorial Museum","licence":"CC BY 4.0","licence_url":"https://creativecommons.org/licenses/by/4.0/","source_sha256":"054afd65d9611ae7c09e934210ef48f3fb2f734963935d04f3ce3fcbb8f19369","changes":"Only source-listed surname, given name, Online Cenotaph identifier and original worksheet row; all other fields omitted."} and idx['counts']=={"worksheet_rows_excluding_header":4676,"publisher_reported_entries":4668,"included":4605,"excluded":71,"distinct_identifiers":4601},'Invalid WWII roll provenance')
    rr=idx['rows']
    require(isinstance(rr,list) and len(rr)==4605 and all(isinstance(r,list) and len(r)==4 and isinstance(r[0],str) and re.fullmatch(r'C?[1-9][0-9]{0,9}',r[0]) and type(r[1]) is int and 2<=r[1]<=10000 and all(name_ok(n) for n in r[2:]) for r in rr),'Invalid WWII roll name rows')
    require(len({r[0] for r in rr})==4601 and len({r[1] for r in rr})==4605,'WWII roll locator counts changed')
    require(idx['rows_sha256']=='aeae977b16ff07a6ed3548e9d5aaf13953fd4dc8f9bdbf74f3cd093e5feb4583' and hashlib.sha256(json.dumps(rr,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()==idx['rows_sha256'],'WWII roll name digest mismatch')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['cenotaph_id','source_row','surname','firstnames'] and list(reader)==[[i,str(r),s,g] for i,r,s,g in rr],'WWII roll CSV mismatch')
    names.update([stem+'.json',stem+'.csv','assets/wwii-name-search.js'])
    # Pinned WWII prisoner-of-war register name projection.
    stem='data/pow-name-index-v1'
    idx=read(stem+'.json')
    require(set(idx)=={'classification','version','source','counts','rows_sha256','rows'} and {k:v for k,v in idx.items() if k!='rows'}==json.loads("{\"classification\":\"Institutional prisoner-of-war name finding aid; not verified project biographies\",\"version\":\"1.0.0\",\"source\":{\"doi\":\"10.5281/zenodo.3860962\",\"url\":\"https://zenodo.org/records/3860962\",\"credit\":\"Victoria Passau; Auckland War Memorial Museum\",\"licence\":\"CC BY 4.0\",\"licence_url\":\"https://creativecommons.org/licenses/by/4.0/\",\"source_sha256\":\"005404b5762adc1e9d72fd9dd6c92af1317d207af4f23e88587544bb72aa3f37\",\"changes\":\"Only source-listed matched surname, initials, Online Cenotaph identifier and original worksheet row; other fields omitted.\"},\"counts\":{\"source_rows\":6587,\"included\":6580,\"excluded\":7,\"distinct_identifiers\":6576},\"rows_sha256\":\"0bdd9b501bf5e29b52ab2c513f2fc26c8abb3ce0ac408b23520d88f7caa9a803\"}"),'Invalid pow name provenance')
    rr=idx['rows']
    require(isinstance(rr,list) and len(rr)==6580 and all(isinstance(r,list) and len(r)==4 and isinstance(r[0],str) and re.fullmatch(r'C?[1-9][0-9]{0,9}',r[0]) and type(r[1]) is int and 2<=r[1]<=10000 and all(name_ok(n) for n in r[2:]) for r in rr),'Invalid pow name rows')
    require(len({r[0] for r in rr})==6576 and len({r[1] for r in rr})==6580,'pow name locator counts changed')
    original={tuple(p) for p in read('data/pow-reference-locators-v1.json')['pairs']}
    require(all(tuple(r[:2]) in original for r in rr),'pow source locator mismatch')
    require(hashlib.sha256(json.dumps(rr,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()==idx['rows_sha256'],'pow name digest mismatch')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['cenotaph_id','source_row','surname','initials'] and list(reader)==[[i,str(r),s,g] for i,r,s,g in rr],'pow CSV mismatch')
    names.update([stem+'.json',stem+'.csv','assets/pow-name-search.js'])
    # Pinned German captivity register name projection.
    stem='data/german-pow-name-index-v1'
    idx=read(stem+'.json')
    require(set(idx)=={'classification','version','source','counts','rows_sha256','rows'} and {k:v for k,v in idx.items() if k!='rows'}==json.loads("{\"classification\":\"Institutional prisoner-of-war name finding aid; not verified project biographies\",\"version\":\"1.0.0\",\"source\":{\"doi\":\"10.5281/zenodo.3955186\",\"url\":\"https://zenodo.org/records/3955186\",\"credit\":\"Great Britain Army; Auckland War Memorial Museum (hosting institution)\",\"licence\":\"CC BY 4.0\",\"licence_url\":\"https://creativecommons.org/licenses/by/4.0/\",\"source_sha256\":\"a390fe4000de93873c6f119865ddbb9f3faa28dad44323fd68d5e33e066719c4\",\"changes\":\"Only source-listed matched surname, given names, Online Cenotaph identifier and original logical CSV record ordinal; other fields omitted.\"},\"counts\":{\"source_rows\":6370,\"included\":6366,\"excluded\":4,\"distinct_identifiers\":6363},\"rows_sha256\":\"7faa45ad6d3f42fb8624560baa04d02f2a90a1df695a180965fd73f0f7618a7e\"}"),'Invalid german-pow name provenance')
    rr=idx['rows']
    require(isinstance(rr,list) and len(rr)==6366 and all(isinstance(r,list) and len(r)==4 and isinstance(r[0],str) and re.fullmatch(r'C?[1-9][0-9]{0,9}',r[0]) and type(r[1]) is int and 2<=r[1]<=10000 and all(name_ok(n) for n in r[2:]) for r in rr),'Invalid german-pow name rows')
    require(len({r[0] for r in rr})==6363 and len({r[1] for r in rr})==6366,'german-pow name locator counts changed')
    original={tuple(p) for p in read('data/german-pow-reference-locators-v1.json')['pairs']}
    require(all(tuple(r[:2]) in original for r in rr),'german-pow source locator mismatch')
    require(hashlib.sha256(json.dumps(rr,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()==idx['rows_sha256'],'german-pow name digest mismatch')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['cenotaph_id','source_row','surname','firstnames'] and list(reader)==[[i,str(r),s,g] for i,r,s,g in rr],'german-pow CSV mismatch')
    names.update([stem+'.json',stem+'.csv','assets/german-pow-name-search.js'])
    # Full unmodified institutional POW sources licensed CC BY 4.0; separate from reviewed records.
    for filename,digest,expected in [
        ('data/german-pow-original-v2.csv','a390fe4000de93873c6f119865ddbb9f3faa28dad44323fd68d5e33e066719c4',6370),
        ('data/italian-pow-original-v1.csv','ce8678c0d8efe002f4d166613a737560480fa849f06b8c924d9f0ed529860a2f',3672)]:
        require(hashlib.sha256((ROOT/filename).read_bytes()).hexdigest()==digest,'POW original source digest mismatch')
        with (ROOT/filename).open(encoding='utf-8-sig',newline='') as f:
            reader=csv.reader(f)
            header=next(reader)
            source_rows=list(reader)
            require(all(len(row)==len(header) for row in source_rows),'POW source row width mismatch')
            require(sum(any(value.strip() for value in row) for row in source_rows)==expected,'POW source row count mismatch')
        names.add(filename)
    names.add('assets/pow-register-search.js')
    # Selected vessel identification fields; not the original workbook.
    vessel_file='data/merchant-navy-vessel-index-v1.csv'
    require(hashlib.sha256((ROOT/vessel_file).read_bytes()).hexdigest()=='93995dcf07f966f183c4311b6a34db0d279acd8df3c576c2c476529fb124e38c','Vessel finding aid digest mismatch')
    with (ROOT/vessel_file).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['Record ID','Name of Vessel','Type of Vessel','Year Built','Place Built','Builders Yard','Gross Tonnage'],'Vessel column mismatch')
        vessel_rows=list(reader)
        require(len(vessel_rows)==3205 and all(len(r)==7 and r[0].isdigit() for r in vessel_rows) and len({r[0] for r in vessel_rows})==3205,'Vessel source row mismatch')
    names.update([vessel_file,'assets/merchant-navy-register-search.js'])
    # Exact, reviewed-field nominal-roll projection; no raw source or private data.
    stem='data/nominal-personnel-v1/'
    nominal=read(stem+'manifest.json')
    require(set(nominal)=={'classification','version','source','fields','source_rows','included','excluded','projection_sha256','shards','army_number_index'},'Unexpected nominal manifest fields')
    require(nominal['source']==json.loads("{\"doi\":\"10.5281/zenodo.3530901\",\"url\":\"https://zenodo.org/records/3530901\",\"credit\":\"New Zealand Army, 2nd Expeditionary Force; Government Printer; Auckland War Memorial Museum (hosting institution)\",\"licence\":\"CC BY 4.0\",\"licence_url\":\"https://creativecommons.org/licenses/by/4.0/\",\"source_sha256\":\"bf1b17b0569af2c3290cbe4916cb4b3bfa5e1ebbfda549a03b38013df94646a8\",\"changes\":\"Selected original surname, forename, army number, rank, unit and archival locators only. Other fields withheld.\"}") and nominal['classification']=="Institutional nominal-roll finding aid; source-listed fields, not verified biographies" and nominal['version']=='1.0.0','Nominal source provenance changed')
    require(nominal['included']==104461 and nominal['excluded']==20169 and nominal['source_rows']==124630 and nominal['fields']==['volume','page','logical_csv_ordinal','surname','forename','army_number','rank','unit'],'Unexpected nominal fields or counts')
    all_rows=[]; number_shards={}; keys=set()
    for shard in nominal['shards']:
        k=shard['key']; p=stem+shard['file']
        require(set(shard)=={'key','file','rows','sha256'} and re.fullmatch('[a-z]',k) and k not in keys and shard['file']=='surname-'+k+'.json','Invalid nominal shard')
        keys.add(k)
        require(hashlib.sha256((ROOT/p).read_bytes()).hexdigest()==shard['sha256'],'Nominal shard digest mismatch')
        rr=read(p)
        require(isinstance(rr,list) and len(rr)==shard['rows'],'Nominal shard row count changed')
        for r in rr:
            require(isinstance(r,list) and len(r)==8 and all(type(x) is int for x in r[:3]) and 1<=r[0]<=16 and 1<=r[1]<=10000 and 2<=r[2]<=124631 and name_ok(r[3]) and name_ok(r[4]),'Invalid nominal personnel row')
            require(all(isinstance(v,str) and len(v)<=limit and (not v or re.fullmatch(pattern,v)) for v,limit,pattern in zip(r[5:],[32,40,120],[r"[A-Za-z0-9 /.-]+",r"[A-Za-z0-9 /.'’-]+",r"[A-Za-z0-9 /.,&()'’-]+"])),'Unexpected nominal personnel field')
            value=''.join(c for c in unicodedata.normalize('NFKD',r[3].casefold()) if not unicodedata.combining(c)).lstrip(" -'.’")
            require(value and value[0]==k,'Incorrect surname partition')
            if r[5]:number_shards.setdefault(r[5].casefold().replace(' ',''),set()).add(k)
        all_rows.extend(rr);names.add(p)
    require(keys==set('abcdefghijklmnopqrstuvwxyz') and len(all_rows)==104461 and len({r[2] for r in all_rows})==104461,'Nominal coverage or ordinal uniqueness changed')
    all_rows.sort(key=lambda r:r[2])
    require(nominal['projection_sha256']=='c34ed776e9b8b681c3b53a34ee05e91352636b40f0185daba0677b05dae4da93' and hashlib.sha256(json.dumps(all_rows,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()==nominal['projection_sha256'],'Nominal full projection digest mismatch')
    info=nominal['army_number_index'];p=stem+'army-number-shards.json'
    require(set(info)=={'file','sha256','distinct_numbers'} and info['file']=='army-number-shards.json' and info['distinct_numbers']==103395 and hashlib.sha256((ROOT/p).read_bytes()).hexdigest()==info['sha256'],'Invalid nominal number index')
    require(read(p)=={k:sorted(v) for k,v in number_shards.items()} and len(number_shards)==103395,'Nominal army number lookup mismatch')
    names.update([p,stem+'manifest.json','assets/nominal-personnel-search.js','assets/nominal-personnel-evidence.js'])
    from build_nominal_unit_directory import encoded as nominal_unit_directory_bytes
    require((ROOT/(stem+'unit-directory.json')).read_bytes()==nominal_unit_directory_bytes(),'Nominal unit directory differs from pinned personnel projection')
    names.add(stem+'unit-directory.json')
    # RNZAF death-day finding aid, deliberately separate from reviewed chronology.
    import datetime,collections
    day=read('data/rnzaf-source-days-v1.json')
    require(set(day)=={'classification','version','source','counts','fields','year_counts','rows_sha256','rows'} and day['classification']=='Institutional source-listed death-date finding aid; not independently verified events or casualty totals' and day['version']=='1.0.0','Invalid RNZAF date metadata')
    require(day['source']['source_sha256']=='0d566905db83d3ea580ca4a7de0a3d506686c9e7ba7bc1d5ce3f4b8f928bf30b' and day['source']['doi']=='10.5281/zenodo.8180504' and day['source']['licence']=='CC BY 2.0' and day['source']['licence_url']=='https://creativecommons.org/licenses/by/2.0/','RNZAF date provenance changed')
    require(day['counts']=={'source_rows':3967,'included':3433,'excluded':534} and day['fields']==['cenotaph_id','worksheet_row','source_listed_death_date'],'RNZAF date coverage changed')
    rr=day['rows'];ref={tuple(r) for r in read('data/rnzaf-reference-locators-v1.json')['pairs']}
    require(len(rr)==3433 and len({r[0] for r in rr})==3433 and all(isinstance(r,list) and len(r)==3 and (r[0],r[1]) in ref and isinstance(r[2],str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}',r[2]) and datetime.date.fromisoformat(r[2]).isoformat()==r[2] for r in rr),'Invalid RNZAF date row')
    require(day['rows_sha256']=='0fdbd08f927f554a2e66052a7d057a166e4eb7ffeb7e2a79799881003e54898e' and hashlib.sha256(json.dumps(rr,ensure_ascii=True,separators=(',',':')).encode()).hexdigest()==day['rows_sha256'],'RNZAF date projection digest mismatch')
    require(dict(collections.Counter(r[2][:4] for r in rr))==day['year_counts'],'RNZAF date year count mismatch')
    with (ROOT/'data/rnzaf-source-days-v1.csv').open(encoding='utf-8',newline='') as f:
        require(list(csv.reader(f))==[day['fields']]+[[str(x) for x in r] for r in rr],'RNZAF date CSV differs from JSON')
    names.update(['data/rnzaf-source-days-v1.json','data/rnzaf-source-days-v1.csv','assets/rnzaf-source-days.js'])
    # Aggregate snapshot is explicitly allowlisted and pinned to the completed diagnostic runs.
    progress=read('data/research-progress-v1.json')
    require(progress['source_runs']=={'service_and_camp':48118106518,'birthplace':48118188607,'source_days':48111988399},'Research diagnostic run references changed')
    require(progress['person_level_rows_exported'] is False and progress['verified_identity_merges']==progress['verified_historical_discoveries']==0,'Unreviewed research outcome')
    require(progress['source_pins']['nominal_projection']==nominal['projection_sha256'] and progress['source_pins']['rnzaf']==day['source']['source_sha256'],'Research progress source pin changed')
    require(progress['rnzaf_dates']['included']==day['counts']['included'] and progress['rnzaf_dates']['excluded']==day['counts']['excluded'],'Research progress date coverage mismatch')
    names.add('data/research-progress-v1.json')
    # Locality-only camp references: no prisoner associations or coordinates.
    camp_refs=read('data/camp-locality-references-v1.json')
    require(camp_refs['version']=='1.0.0' and len(camp_refs['entries'])==6 and all(r['coordinate'] is None and r['individual_associations']==0 for r in camp_refs['entries']),'Unexpected camp coordinates or individual associations')
    names.add('data/camp-locality-references-v1.json')
    # Owner-authorised Forgotten Service public research supplement; not reviewed records.
    stem='data/forgotten-service-v1'
    forgotten=read(stem+'.json')
    fields=['id','roll_name','roll_department','roll_rank','roll_casualty','candidate_name','service_number','unit','death_date','assessment','institutional_status','evidence','limitations','source_1','source_2','source_3','source_4','source_5']
    entries=forgotten['records']
    require(forgotten['version']=='1.0' and forgotten['research_credit']=='Gary Mitchell, New Zealand National Heritage Project','Forgotten Service metadata changed')
    require([r['id'] for r in entries]==['FS-003','FS-002','FS-001'] and all(set(r)==set(fields) and all(isinstance(v,str) for v in r.values()) for r in entries),'Invalid Forgotten Service case records')
    require(all(r['institutional_status'].endswith('acceptance not established') and all(not r[k] or r[k].startswith('https://') for k in fields if k.startswith('source_')) for r in entries),'Invalid Forgotten Service source or acceptance status')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.DictReader(f)
        require(reader.fieldnames==fields and list(reader)==entries,'Forgotten Service CSV/JSON mismatch')
    names.update([stem+'.json',stem+'.csv'])
    # Owner-authorised bounded Long Tan public extract; not reviewed archive records.
    stem='data/long-tan-public-v0.1'
    long_tan=read(stem+'.json')
    fields=['id','claims','subject','date','summary','source','source_id','scope']
    require(set(long_tan)=={'version','research_credit','method','rights','records'} and long_tan['version']=='0.1' and long_tan['research_credit']=='Gary Mitchell','Long Tan extract metadata changed')
    entries=long_tan['records']
    require(isinstance(entries,list) and len(entries)==6 and all(set(e)==set(fields) and all(isinstance(v,str) for v in e.values()) and e['source'].startswith('https://vietnamwar.govt.nz/') for e in entries),'Invalid Long Tan public extract')
    require([e['id'] for e in entries]==['LT-%03d'%i for i in range(1,7)],'Unexpected Long Tan extract identifiers')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.DictReader(f)
        require(reader.fieldnames==fields and list(reader)==entries,'Long Tan CSV/JSON mismatch')
    names.update([stem+'.json',stem+'.csv'])
    # Long Tan bibliography: exact public metadata candidate; no private source text.
    stem='data/long-tan-source-catalogue-v0.3'
    require(hashlib.sha256((ROOT/(stem+'.csv')).read_bytes()).hexdigest()=='f8a97e4fea4df49aacaef83d3c6b18a664789f05f897d57e2ce350b0dcf29d3c','Long Tan bibliography CSV differs from reviewed candidate')
    require(hashlib.sha256((ROOT/(stem+'.json')).read_bytes()).hexdigest()=='c4f6e4adc3f47b3404087610161d6988b406b94a1338a20f0567217bf215d7ba','Long Tan bibliography JSON differs from reviewed candidate')
    bibliography=read(stem+'.json')
    require(bibliography['classification']=='Bibliographic references only; not verified historical findings' and bibliography['included']==352 and bibliography['registered']==364 and bibliography['withheld']==12,'Long Tan bibliography classification or counts changed')
    refs=bibliography['records']
    require(len(refs)==352 and len({r['source_id'] for r in refs})==352,'Duplicate or missing Long Tan bibliography identifiers')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.DictReader(f)
        require(reader.fieldnames==['source_id','creator','title','publication','url','access'] and list(reader)==refs,'Long Tan bibliography CSV/JSON mismatch')
    names.update([stem+'.csv',stem+'.json'])
    # Complete Long Tan claim-group public topic index; not reviewed historical records.
    stem='data/long-tan-claim-topic-index-v0.4'
    require(hashlib.sha256((ROOT/(stem+'.csv')).read_bytes()).hexdigest()=='3be969f199a170c8c7820debf6ed99d24ec0d2d84c6a8a265d8c6b0eb9677809','Long Tan claim topic CSV differs from preserved candidate')
    index=read(stem+'.json')
    require(index['classification']=='Public research topic index; not a release of verified historical findings' and index['version']=='0.4' and index['registered']==508 and index['counts']=={'VERIFIED':55,'QUALIFIED':420,'DISPUTED':33} and index['generalised_topics']==237,'Long Tan claim index metadata changed')
    entries=index['records']
    require(len(entries)==508 and len({r['claim_id'] for r in entries})==508,'Missing or duplicate claim groups')
    require(all(re.fullmatch(r'CL[0-9]+',r['claim_id']) and r['classification'] in index['counts'] and all(x in {s['source_id'] for s in read('data/long-tan-source-catalogue-v0.3.json')['records']} for x in r['public_source_ids'].split(';') if x) for r in entries),'Unknown public claim or source identifier')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.DictReader(f)
        require(reader.fieldnames==['claim_id','topic','register_status','classification','public_source_ids','withheld_source_count','scope','detail_treatment'] and list(reader)==entries,'Long Tan claim topic CSV/JSON mismatch')
    names.update([stem+'.csv',stem+'.json'])
    # Expanded Long Tan register; preserves existing research descriptions and scope.
    stem='data/long-tan-research-register-v0.5'
    require(hashlib.sha256((ROOT/(stem+'.csv')).read_bytes()).hexdigest()=='e95bea4b305921f4679f00d8163404872d9fcbe5c21007076928a23f9c06f18f','Long Tan expanded register differs from preserved candidate')
    register=read(stem+'.json')
    require(register['classification']=='Expanded public historical research register; original claim descriptions and qualified evidence scope' and register['version']=='0.5' and register['registered']==508 and register['counts']=={'VERIFIED':55,'QUALIFIED':420,'DISPUTED':33} and register['narrowly_edited_descriptions']==3 and register['without_public_source_links']==8,'Long Tan expanded register metadata changed')
    entries=register['records']
    require(len(entries)==508 and len({r['claim_id'] for r in entries})==508,'Missing or duplicate research groups')
    public_ids={s['source_id'] for s in read('data/long-tan-source-catalogue-v0.3.json')['records']}
    require(all(re.fullmatch(r'CL[0-9]+',r['claim_id']) and r['classification'] in register['counts'] and all(x in public_ids for x in r['public_source_ids'].split(';') if x) for r in entries),'Unknown public claim or source identifier')
    require(sum(r['detail_treatment']=='narrow privacy/source edit' for r in entries)==3 and sum(not r['public_source_ids'] for r in entries)==8,'Long Tan register scope counts changed')
    with (ROOT/(stem+'.csv')).open(encoding='utf-8',newline='') as f:
        reader=csv.DictReader(f)
        require(reader.fieldnames==['claim_id','proposition','register_status','classification','public_source_ids','withheld_source_count','scope','detail_treatment'] and list(reader)==entries,'Long Tan expanded register CSV/JSON mismatch')
    names.update([stem+'.csv',stem+'.json'])
    # Additive Long Tan verification ledger; not a reclassification of v0.5.
    review_path='data/long-tan-verification-pass-v0.6.json'
    followup=read(review_path)
    require(followup['version']=='0.6-verification-pass-1' and followup['research_credit']=='Gary Mitchell','Unexpected Long Tan verification metadata')
    review_ids={'CL125','CL129','CL140','CL146','CL212','CL320','CL387','CL450','CL183','CL184','CL189'}
    require(len(followup['records'])==11 and {r['claim_id'] for r in followup['records']}==review_ids,'Unexpected verification claims')
    require(len(followup['sources'])==13 and all(r['url'].startswith('https://') for r in followup['sources']),'Unexpected verification source catalogue')
    require(all(r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} and r['remaining'] for r in followup['records']),'Missing verification scope or references')
    names.add(review_path)
    # Long Tan second verification ledger: digital text and citation provenance.
    followup_path='data/long-tan-verification-pass-v0.7.json'
    followup=read(followup_path)
    require(followup['version']=='0.7' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==4 and {r['claim_id'] for r in followup['records']}=={'CL184','CL186','CL286','CL314'},'Unexpected Long Tan second verification ledger')
    require(len(followup['sources'])==5 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid digital evidence source')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing source scope')
    names.add(followup_path)
    # Long Tan third verification ledger: institutional catalogue and chronology.
    followup_path='data/long-tan-verification-pass-v0.8.json'
    followup=read(followup_path)
    require(followup['version']=='0.8' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==5 and {r['claim_id'] for r in followup['records']}=={'CL188','CL288','CL83','CL287','CL479'},'Unexpected Long Tan third verification ledger')
    require(len(followup['sources'])==9 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid third pass source list')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing third pass source scope')
    require(set(followup['award_note']['sources'])<={s['id'] for s in followup['sources']},'Invalid award note sources')
    names.add(followup_path)
    # Long Tan fourth verification ledger: access updates and additional personnel.
    followup_path='data/long-tan-verification-pass-v0.9.json'
    followup=read(followup_path)
    require(followup['version']=='0.9' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==3 and {r['claim_id'] for r in followup['records']}=={'CL05','CL83','CL309'},'Unexpected Long Tan fourth verification ledger')
    require(len(followup['sources'])==8 and len(followup['access_updates'])==3 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid fourth pass source list')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing fourth pass source scope')
    require(all(r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['access_updates']),'Invalid access update source')
    names.add(followup_path)
    # Long Tan fifth verification ledger: additional personnel and award evidence.
    followup_path='data/long-tan-verification-pass-v0.10.json'
    followup=read(followup_path)
    require(followup['version']=='0.10' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==3 and {r['claim_id'] for r in followup['records']}=={'CL05','CL293','CL83'},'Unexpected fifth Long Tan ledger')
    require(len(followup['sources'])==10 and len(followup['people'])==5 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid fifth pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing fifth pass scope')
    require(all(r['limit'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['people']),'Missing personnel scope')
    names.add(followup_path)
    # Long Tan sixth verification ledger: contemporary Gazette evidence.
    followup_path='data/long-tan-verification-pass-v0.11.json'
    followup=read(followup_path)
    require(followup['version']=='0.11' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==3 and {r['claim_id'] for r in followup['records']}=={'CL303','CL302','CL309'},'Unexpected sixth Long Tan ledger')
    require(len(followup['sources'])==6 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid sixth pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing sixth pass scope')
    names.add(followup_path)
    # Long Tan seventh verification ledger: visually inspected Gazette and honours chronology.
    followup_path='data/long-tan-verification-pass-v0.12.json'
    followup=read(followup_path)
    require(followup['version']=='0.12' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==8 and {r['claim_id'] for r in followup['records']}=={'CL473','CL474','CL475','CL477','CL486','CL487','CL488','CL397'},'Unexpected seventh Long Tan ledger')
    require(len(followup['sources'])==8 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid seventh pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing seventh pass scope')
    names.add(followup_path)
    # Long Tan eighth verification ledger: withdrawal and RNZAF chronology.
    followup_path='data/long-tan-verification-pass-v0.13.json'
    followup=read(followup_path)
    require(followup['version']=='0.13' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==4 and {r['claim_id'] for r in followup['records']}=={'CL458','CL459','CL461','CL462'},'Unexpected eighth Long Tan ledger')
    require(len(followup['sources'])==10 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid eighth pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing eighth pass scope')
    require(followup['archive_note']['source'] in {s['id'] for s in followup['sources']},'Missing aviation archive reference')
    names.add(followup_path)
    # Long Tan ninth verification ledger: unit history and catalogue evidence.
    followup_path='data/long-tan-verification-pass-v0.14.json'
    followup=read(followup_path)
    require(followup['version']=='0.14' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==4 and {r['claim_id'] for r in followup['records']}=={'CL31','CL468','CL470','CL493'},'Unexpected ninth Long Tan ledger')
    require(len(followup['sources'])==6 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid ninth pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing ninth pass scope')
    names.add(followup_path)
    # Long Tan tenth verification ledger: remembrance and veteran testimony.
    followup_path='data/long-tan-verification-pass-v0.15.json'
    followup=read(followup_path)
    require(followup['version']=='0.15' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==7 and {r['claim_id'] for r in followup['records']}=={'CL25','CL156','CL495','CL497','CL503','CL504','CL507'},'Unexpected tenth Long Tan ledger')
    require(len(followup['sources'])==9 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid tenth pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing tenth pass scope')
    names.add(followup_path)
    # Long Tan eleventh verification ledger: Vietnamese heritage decisions.
    followup_path='data/long-tan-verification-pass-v0.16.json'
    followup=read(followup_path)
    require(followup['version']=='0.16' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==6 and {r['claim_id'] for r in followup['records']}=={'CL495','CL497','CL498','CL499','CL500','CL508'},'Unexpected eleventh Long Tan ledger')
    require(len(followup['sources'])==8 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid eleventh pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing eleventh pass scope')
    names.add(followup_path)
    # Long Tan twelfth verification ledger: published Vietnamese unit history and sketch provenance.
    followup_path='data/long-tan-verification-pass-v0.17.json'
    followup=read(followup_path)
    require(followup['version']=='0.17' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==5 and {r['claim_id'] for r in followup['records']}=={'CL126','CL127','CL142','CL450','CL508'},'Unexpected twelfth Long Tan ledger')
    require(len(followup['sources'])==8 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid twelfth pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing twelfth pass scope')
    names.add(followup_path)
    # Long Tan thirteenth verification ledger: archive catalogue pathways.
    followup_path='data/long-tan-verification-pass-v0.18.json'
    followup=read(followup_path)
    require(followup['version']=='0.18' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==5 and {r['claim_id'] for r in followup['records']}=={'CL142','CL145','CL169','CL319','CL320'},'Unexpected thirteenth Long Tan ledger')
    require(len(followup['sources'])==10 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid thirteenth pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing thirteenth pass scope')
    require(followup['archive_summary']['digitised_image_count']==209 and followup['archive_summary']['document_images_examined']==0,'Invalid archive access scope')
    names.add(followup_path)
    # Long Tan fourteenth verification ledger: participant memoir and nominal roll.
    followup_path='data/long-tan-verification-pass-v0.19.json'
    followup=read(followup_path)
    require(followup['version']=='0.19' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==6 and {r['claim_id'] for r in followup['records']}=={'CL183','CL188','CL191','CL192','CL313','CL189'},'Unexpected fourteenth Long Tan ledger')
    require(len(followup['sources'])==8 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid fourteenth pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing fourteenth pass scope')
    names.add(followup_path)
    # Long Tan fifteenth verification ledger: Honnor career and remembrance.
    followup_path='data/long-tan-verification-pass-v0.20.json'
    followup=read(followup_path)
    require(followup['version']=='0.20' and followup['research_credit']=='Gary Mitchell' and len(followup['records'])==4 and {r['claim_id'] for r in followup['records']}=={'CL309','CL184','CL310','CL311'},'Unexpected fifteenth Long Tan ledger')
    require(len(followup['sources'])==8 and all(r['url'].startswith('https://') for r in followup['sources']),'Invalid fifteenth pass sources')
    require(all(r['remaining'] and r['sources'] and set(r['sources'])<={s['id'] for s in followup['sources']} for r in followup['records']),'Missing fifteenth pass scope')
    require(followup['personnel_addendum']['limit'] and set(followup['personnel_addendum']['sources'])<={s['id'] for s in followup['sources']},'Invalid personnel addendum')
    require(len({s['id'] for s in followup['sources']})==8 and len({r['claim_id'] for r in followup['records']})==4,'Duplicate fifteenth pass identifiers')
    require(set(followup['personnel_addendum'])=={'name','evidence','sources','limit'} and followup['personnel_addendum']['name']=='Harry Bowen Honnor' and followup['personnel_addendum']['evidence'] and len(set(followup['personnel_addendum']['sources']))==4,'Unexpected fifteenth pass personnel scope')
    names.add(followup_path)
    # Separately licensed external VC finding aid, not part of reviewed dataset.
    vc_path='data/international-vc-finding-aid-v1.csv'
    with (ROOT/vc_path).open(encoding='utf-8',newline='') as f:
        reader=csv.reader(f)
        require(next(reader)==['wikipedia_article','name','award_no','rank','unit','campaign','year','date_text','birth_country','wikidata'],'VC source projection columns changed')
        awards=list(reader)
    require(len(awards)==1357 and all(len(r)==10 and r[0] and r[1] and r[2] in ('1','2') for r in awards),'VC source projection shape changed')
    require(len({(r[0],r[2]) for r in awards})==1357 and len({r[0] for r in awards})==1354,'VC award keys changed')
    names.add(vc_path)
    payload={}
    for p in sorted(names):
        target=checked_public_path(ROOT,p)
        payload[p]=target.read_bytes()
    class Links(HTMLParser):
        def __init__(self): super().__init__();self.urls=[]
        def handle_starttag(self,tag,attrs):
            self.urls.extend(v for k,v in attrs if k in ('href','src','action','srcset') and v)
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
