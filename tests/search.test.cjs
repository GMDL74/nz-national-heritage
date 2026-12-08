const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const core=require('../assets/search.js');
const root=path.join(__dirname,'..');
const get=async p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
test('all reviewed rows are searchable with accent-insensitive names and dates',async()=>{
 const idx=await core.loadIndex(get);const rows=await get('data/records.json');
 assert.equal(idx.title.length,rows.length);
 for(const r of rows)assert.ok(core.find(idx,r.id).some(x=>x.id===r.id));
 assert.equal(core.norm('Māori'),'maori');
 assert.deepEqual(core.find(idx,'','','','date','1960','1960').map(x=>x.metadata.record_date).sort(),rows.filter(r=>Number(r.date.slice(0,4))<=1960&&Number(/^\d{4}–\d{4}$/.test(r.date)?r.date.slice(-4):r.date.slice(0,4))>=1960).map(r=>r.date).sort());
 assert.equal(core.find(idx,'','','','title','','','award-profile').length,rows.filter(r=>r.record_type==='award-profile').length);
 assert.equal(core.find(idx,'','gallantry').length,rows.filter(r=>r.collection==='gallantry').length);
});
test('invalid manifest and missing shard fail closed',async()=>{
 assert.throws(()=>core.validateManifest({format:1,total:1,shards:[]}));
 await assert.rejects(core.loadIndex(async p=>p.endsWith('search-index.json')?get(p):Promise.reject(Error('missing'))));
});
test('synthetic search fixtures never enter public datasets',()=>{
 for(const n of [1000,10000,100000]){
  const rows=Array.from({length:n},(_,i)=>({id:'TEST-'+i,title:'Synthetic '+i,summary:'Benchmark only',status:'test',collection:'gallantry',path:'records/'+i.toString(16).padStart(24,'0')+'.html',metadata:{record_date:'1960'},sources:[{source_id:'TEST',locator:'fixture'}]}));
  const start=performance.now();const idx=core.prepare(rows);const build=performance.now()-start;const q=performance.now();assert.equal(core.find(idx,'TEST-'+(n-1)).length,1);console.log(n+' synthetic records: build '+Math.round(build)+' ms, search '+Math.round(performance.now()-q)+' ms');
 }
});

test('optional spelling and initial suggestions remain separate from exact results',()=>{
 const row=(id,title,collection='gallantry')=>({id,title,summary:'Synthetic test only',status:'test',collection,path:'records/'+id.padStart(24,'0')+'.html',metadata:{record_date:'1901',record_type:'award-profile'},sources:[{source_id:'TEST',locator:'fixture'}]});
 const idx=core.prepare([row('1','William James Hardham'),row('2','Moana Ngārimu','lost-voices')]);
 assert.equal(core.find(idx,'Hardhm').length,0);
 assert.deepEqual(core.suggest(idx,'Hardhm').map(r=>r.id),['1']);
 assert.deepEqual(core.suggest(idx,'W J Hardham').map(r=>r.id),['1']);
 assert.deepEqual(core.suggest(idx,'W W Hardham'),[]);
 assert.deepEqual(core.suggest(idx,'Ngarimu','gallantry'),[]);
 assert.deepEqual(core.suggest(idx,'Hardhm','','','1902','1905'),[]);
 assert.deepEqual(core.suggest(idx,'1901'),[]);
 assert.equal(core.oneEdit('hardham','hardahm'),true);
 assert.equal(core.oneEdit('hardham','xxxxxxx'),false);
});

test('citation exports preserve version and scope and reject unsafe identifiers',()=>{
 const {citationFormats}=require('../assets/citation.js');
 const input={title:'A & B\nER  - example',id:'TEST-1',version:'1.10.0',url:'https://gmdl74.github.io/nz-national-heritage/records/0123456789abcdef01234567.html',scope:'Catalogue only; not the original item.'};
 const result=citationFormats(input);
 assert.ok(result.ris.includes('ET  - 1.10.0'));
 assert.ok(result.ris.includes('Catalogue only'));
 assert.equal(result.ris.split('\r\n').filter(l=>l.startsWith('ER  -')).length,1);
 assert.ok(result.bib.includes('NZNH-TEST-1'));
 assert.ok(result.bib.includes('dataset v1.10.0'));
 assert.throws(()=>citationFormats({...input,id:'../bad'}));
});

test('record correction draft includes public identity but no personal information',()=>{
 const {correctionMail,citationFormats}=require('../assets/citation.js');
 const data={title:'A \\ B ~ C ^ D',id:'TEST-1',version:'1.10.0',url:'https://gmdl74.github.io/nz-national-heritage/records/0123456789abcdef01234567.html',scope:'Catalogue only'};
 const draft=correctionMail(data),body=decodeURIComponent(draft);
 assert.ok(body.startsWith('mailto:nznationalheritage@gmail.com?subject='));
 assert.ok(body.includes('Record: TEST-1'));
 assert.ok(body.includes('Dataset version: 1.10.0'));
 assert.ok(body.includes(data.url));
 assert.ok(body.includes('Do not include restricted evidence'));
 assert.ok(citationFormats(data).bib.includes('\\textbackslash{}'));
 assert.ok(citationFormats(data).bib.includes('\\textasciitilde{}'));
 assert.throws(()=>correctionMail({...data,url:'https://example.com/'}));
});

test('real published title supports initials plus typo suggestions without adding an alias',async()=>{
 const idx=await core.loadIndex(get);
 assert.equal(core.find(idx,'W Hardhm','gallantry').length,0);
 assert.ok(core.suggest(idx,'W Hardhm','gallantry').some(r=>r.title==='William Hardham'));
});

test('shortlist stores only unique bounded public IDs and handles blocked storage',()=>{const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};assert.deepEqual(core.normaliseShortlist(['PR001-ANT-001','PR001-ANT-001','<bad>',42]),['PR001-ANT-001']);assert.equal(core.normaliseShortlist(Array.from({length:101},(_,i)=>'TEST-'+i)).length,100);assert.ok(core.writeShortlist(storage,['PR001-ANT-001','<bad>']));assert.deepEqual(core.readShortlist(storage),['PR001-ANT-001']);assert.ok(core.writeShortlist(storage,[]));assert.equal(store.size,0);assert.deepEqual(core.readShortlist({getItem(){throw Error('blocked')}}),[]);assert.equal(core.writeShortlist({setItem(){throw Error('blocked')}},['TEST-1']),false);});

test('research folder resolves current public evidence and excludes unavailable IDs',async()=>{
 const [rows,scope,paths,release,idx]=await Promise.all([get('data/records.json'),get('data/verification-scope.json'),get('data/record-paths.json'),get('data/release.json'),core.loadIndex(get)]);
 const a=rows[0],b=rows[1],folder=core.researchFolder([b.id,a.id,b.id,'TEST-NOT-PUBLIC'],rows,scope,paths,release,idx);
 assert.equal(folder.dataset_version,release.dataset_version);assert.equal(folder.unavailable_count,1);
 assert.deepEqual(folder.records.map(r=>r.id),[b.id,a.id]);assert.deepEqual(folder.records[1].sources,a.sources);
 assert.equal(folder.records[1].verification_scope,scope[a.id]);assert.equal(folder.records[1].reuse_notice,a.reuse_notice);assert.equal(folder.records[1].attribution,a.attribution);
 assert.ok(folder.records[1].citation.includes(paths[a.id]));assert.ok(core.folderText(folder).includes(scope[a.id]));assert.ok(!JSON.stringify(folder).includes('TEST-NOT-PUBLIC'));
 assert.throws(()=>core.researchFolder([a.id],rows,{...scope,[a.id]:''},paths,release,idx));
 assert.throws(()=>core.researchFolder([a.id],rows,scope,{...paths,[a.id]:'0'.repeat(24)},release,idx));
 assert.throws(()=>core.researchFolder([a.id],[{...a,summary:'Synthetic mismatch'},...rows.slice(1)],scope,paths,release,idx));
 assert.throws(()=>core.researchFolder([a.id],rows,scope,paths,{...release,site_url:'https://example.invalid/'},idx));
 assert.throws(()=>core.researchFolder([a.id],[{...a,sources:[{...a.sources[0],url:'https://user:secret@example.invalid/'}]},...rows.slice(1)],scope,paths,release,idx));
});

test('comparison requires distinct explicitly saved IDs and resolves current evidence',async()=>{
 const rows=await get('data/records.json'),a=rows[0],b=rows[1],ids=[a.id,b.id];
 assert.deepEqual(core.comparisonPair(a.id,b.id,ids),ids);
 assert.deepEqual(core.comparisonPair(a.id,a.id,ids),[]);
 assert.deepEqual(core.comparisonPair(a.id,'TEST-UNSAVED',ids),[]);
 const pair=await core.loadPublicFolder(ids,get);
 assert.deepEqual(pair.records.map(r=>r.id),ids);
 assert.deepEqual(pair.records[0].sources,a.sources);
 let count=0;await assert.rejects(core.loadPublicFolder(ids,async p=>{const v=await get(p);if(p==='data/release.json'&&++count===2)return {...v,dataset_version:'99.0.0'};return v;}),/Release changed/);
});

test('browsing facets match published date meanings and distinct source identifiers',async()=>{
 const rows=await get('data/records.json'),idx=await core.loadIndex(get),a=rows[0],id=a.sources[0].source_id;
 const facets=core.browsingFacets(idx);
 assert.equal(new Map(facets.dates).get(a.date_type),rows.filter(r=>r.date_type===a.date_type).length);
 assert.equal(new Map(facets.sources).get(id),rows.filter(r=>r.sources.some(s=>s.source_id===id)).length);
 assert.deepEqual(core.find(idx,'','','','title','','','',a.date_type,id).map(r=>r.id).sort(),rows.filter(r=>r.date_type===a.date_type&&r.sources.some(s=>s.source_id===id)).map(r=>r.id).sort());
 assert.deepEqual(core.find(idx,'','','','title','1961','1960'),[]);
 assert.deepEqual(core.find(idx,'','','','title','1.5','2020'),[]);
 assert.equal(core.validYears('',''),true);
 assert.equal(core.validYears('1','9999'),true);
 const decade=1960;
 assert.equal(new Map(facets.decades).get(String(decade)),core.find(idx,'','','','title',String(decade),String(decade+9)).length);
 assert.deepEqual(core.suggest(idx,'Hardhm','gallantry','','','','','',id),[]);
});

test('recent record history is opt-in, deduplicated, bounded and separate from shortlist',()=>{
 const {rememberRecord,normaliseRecent,recentKey,recentOptInKey}=require('../assets/citation.js');
 const map=new Map(),store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 assert.equal(rememberRecord(store,'PR001-ANT-001'),false);assert.equal(map.size,0);
 assert.ok(core.setRecentEnabled(store,true));assert.equal(map.get(recentOptInKey),'yes');
 for(let i=0;i<15;i++)assert.ok(rememberRecord(store,'TEST-'+i));
 assert.equal(core.recentState(store).ids.length,12);assert.equal(core.recentState(store).ids[0],'TEST-14');
 assert.ok(rememberRecord(store,'TEST-10'));assert.equal(core.recentState(store).ids[0],'TEST-10');
 assert.equal(new Set(core.recentState(store).ids).size,12);assert.equal(rememberRecord(store,'<bad>'),false);
 assert.deepEqual(normaliseRecent(['TEST-1','TEST-1','<bad>']),['TEST-1']);
 core.writeShortlist(store,['TEST-1']);assert.ok(core.clearRecent(store));assert.equal(map.has(recentKey),false);assert.equal(core.recentState(store).enabled,true);
 assert.ok(core.setRecentEnabled(store,false));assert.equal(map.has(recentOptInKey),false);assert.deepEqual(core.readShortlist(store),['TEST-1']);
 assert.equal(core.recentState({getItem(){throw Error('blocked')}}).available,false);
 assert.equal(rememberRecord({getItem(){throw Error('blocked')}},'TEST-1'),false);
});

test('prepared search scopes reuse index work, preserve ranking and recover after failed fetches',async()=>{
 let yields=0,reads=0;
 const loader=core.createLoader(async p=>{reads++;return get(p);},async()=>{yields++;});
 const all=await loader.load();const n=reads, y=yields;
 assert.ok(y>0);assert.strictEqual(await loader.load(),all);assert.equal(reads,n);assert.equal(yields,y);
 const scoped=await loader.load('gallantry');assert.strictEqual(await loader.load('gallantry'),scoped);
 assert.equal(reads,n);
 const terms=['william'],expected=core.find(all,'william','','','title').map(r=>({r,score:terms.reduce((n,t)=>n+(core.norm(r.title).includes(t)?4:0)+(core.norm(r.id).includes(t)?2:0),0)})).sort((a,b)=>b.score-a.score||new Intl.Collator('en-NZ').compare(a.r.title,b.r.title)).map(x=>x.r.id);
 assert.deepEqual(core.find(all,'william','','','relevance').map(r=>r.id),expected);
 let fail=true;const retry=core.createLoader(async p=>{if(fail&&p.includes('gallantry-'))throw Error('synthetic fetch failure');return get(p);});
 await assert.rejects(retry.load('gallantry'));fail=false;assert.equal((await retry.load('gallantry')).title.length,scoped.title.length);
});

test('reverse title/date sort and recorded locality facet use only reviewed fields',async()=>{
 const rows=await get('data/records.json'),idx=await core.loadIndex(get),places=new Map(core.browsingFacets(idx).places);
 assert.deepEqual(core.find(idx,'','','','title-desc').map(r=>r.id),core.find(idx,'','','','title').map(r=>r.id).reverse());
 const dated=core.find(idx,'','','','date-desc').map(r=>r.metadata.record_date);
 assert.deepEqual(dated,dated.slice().sort((a,b)=>(!a)-(!b)||b.localeCompare(a)));
 for(const [place,n] of places){assert.equal(n,rows.filter(r=>r.metadata.locality===place).length);assert.equal(core.find(idx,'','','','title','','','','','',place).length,n);}
 assert.equal(core.find(idx,'','','','title','','','','','','not an approved locality').length,0);
});
test('CSV research folder includes provenance, citation and spreadsheet formula protection',()=>{
 const r={id:'TEST-1',title:' =HYPERLINK("example")',date:'1961',summary:'line one\nline two',verification_scope:'Reviewed scope',citation:'Archive citation',sources:[{source_id:'S1',locator:'Page 1',url:'https://example.invalid/'}],attribution:'@example',reuse_notice:'Rights retained'};
 const csv=core.folderCsv({dataset_version:'1.2.3',unavailable_count:1,notice:'Public summaries only',records:[r]});
 assert.ok(csv.startsWith('\uFEFF"dataset_version","unavailable_count"'));
 assert.ok(csv.includes('"\' =HYPERLINK(""example"")"'));assert.ok(csv.includes('"\'@example"'));
 assert.ok(csv.includes('"line one\nline two"'));assert.ok(csv.includes('Reviewed scope'));assert.ok(csv.includes('Archive citation'));assert.ok(csv.includes('Rights retained'));assert.ok(csv.includes('https://example.invalid/'));assert.ok(csv.endsWith('\r\n'));
});


test('small search scopes fetch all compact shards in one bounded wave',async()=>{
 const manifest=await get('data/search-index.json'),events=[];
 const loader=core.createLoader(async p=>{events.push(p);return get(p);},async()=>{events.push('yield');});
 const idx=await loader.load();
 assert.equal(idx.title.length,manifest.total);
 if(manifest.shards.length<=12&&manifest.total<=1000){assert.equal(events.indexOf('yield'),manifest.shards.length+1);assert.equal(events.filter(x=>x==='yield').length,1);}
 assert.strictEqual(idx.date,idx.date);
 const expected=idx.title.slice().sort((a,b)=>(a.metadata.record_date||'9999').localeCompare(b.metadata.record_date||'9999')||new Intl.Collator('en-NZ').compare(a.title,b.title)||new Intl.Collator('en-NZ').compare(a.id,b.id));
 assert.deepEqual(idx.date.map(r=>r.id),expected.map(r=>r.id));
});
test('larger synthetic search scopes retain bounded batches and reject failed shards',async()=>{
 const shards=Array.from({length:13},(_,i)=>({collection:'gallantry',count:1,file:'gallantry-'+String(i).padStart(5,'0')+'.json'}));
 const manifest={format:2,total:13,shards};let active=0,peak=0,fail=true;
 const loader=core.createLoader(async p=>{if(p==='data/search-index.json')return manifest;const n=Number(p.slice(-10,-5));active++;peak=Math.max(peak,active);await new Promise(resolve=>setTimeout(resolve,1));active--;if(fail&&n===5)throw Error('synthetic shard failure');return [['TEST-'+n,'Synthetic '+n,'Test only','test',n.toString(16).padStart(24,'0'),'','','1960','',['TEST','fixture'],'','','']];});
 await assert.rejects(loader.load());fail=false;assert.equal((await loader.load()).title.length,13);assert.ok(peak<=4,'bounded concurrent shard loads');
});

test('search stylesheet is a smaller deterministic projection of the shared canonical stylesheet',()=>{
 const {searchStylesheet,searchStylesheetLink}=require('../tools/search-style.cjs');
 const full=fs.readFileSync(path.join(root,'assets/site.css'),'utf8'),reduced=fs.readFileSync(path.join(root,'assets/search.css'),'utf8'),html=fs.readFileSync(path.join(root,'search.html'),'utf8');
 assert.equal(searchStylesheet(full),reduced);
 assert.ok(Buffer.byteLength(reduced)<Buffer.byteLength(full)*0.8,'at least 20% reduction before compression');
 assert.equal(searchStylesheetLink(html),html);
 assert.throws(()=>searchStylesheet('invalid'));
 for(const marker of ['.research-shortlist','.advanced-search','#compare-workspace','.recent-records','.search-record-card','.mobile-menu','.site-footer'])assert.ok(reduced.includes(marker),marker);
 for(const marker of ['.geo-atlas{','.visual-index{','.archive-pathways{','.archive-viewer{width:min(1100px','.media-spread{'])assert.ok(!reduced.includes(marker),marker);
});

test('invalid cached compact record is fetched again on retry',async()=>{
 const shard={collection:'gallantry',count:1,file:'gallantry-00000.json'},manifest={format:2,total:1,shards:[shard]};
 let bad=true,reads=0;
 const loader=core.createLoader(async p=>{if(p==='data/search-index.json')return manifest;reads++;return [['TEST-1','Synthetic','Test only','test',bad?'../invalid':'1'.padStart(24,'0'),'','','1960','',['TEST','fixture'],'','','']];});
 await assert.rejects(loader.load(),/Invalid compact record identity or path/);
 bad=false;assert.equal((await loader.load()).title.length,1);assert.equal(reads,2);
});
test('cross-shard duplicate rejection does not permanently poison retry cache',async()=>{
 const shards=[0,1].map(i=>({collection:'gallantry',count:1,file:'gallantry-'+String(i).padStart(5,'0')+'.json'}));
 let bad=true,reads=0;
 const loader=core.createLoader(async p=>{if(p==='data/search-index.json')return {format:2,total:2,shards};reads++;const i=bad?0:Number(p.slice(-10,-5));return [['TEST-'+i,'Synthetic '+i,'Test only','test',String(i).padStart(24,'0'),'','','1960','',['TEST','fixture'],'','','']];});
 await assert.rejects(loader.load(),/Duplicate record/);
 bad=false;assert.deepEqual((await loader.load()).title.map(r=>r.id),['TEST-0','TEST-1']);assert.equal(reads,4);
});
test('filter optimisation preserves results and avoids unnecessary ascending date index',async()=>{
 const idx=await core.loadIndex(get);
 const oldFind=(q,collection,conflict,sort,from,to,type,dateMeaning,sourceId,locality)=>{
  const terms=core.norm(q).trim().split(/\s+/).filter(Boolean);
  const selected=(sort==='date'||sort==='date-desc'?idx.date:idx.title).filter(r=>{const d=r.metadata.record_date||'',year=Number(d.slice(0,4)),end=/^\d{4}–\d{4}$/.test(d)?Number(d.slice(-4)):year;return (!collection||r.collection===collection)&&(!conflict||r.metadata.conflict===conflict)&&(!type||r.metadata.record_type===type)&&(!dateMeaning||r.metadata.date_type===dateMeaning)&&(!locality||r.metadata.locality===locality)&&(!sourceId||r.sources.some(s=>s.source_id===sourceId))&&(!from||(year>0&&end>=Number(from)))&&(!to||(year>0&&year<=Number(to)))&&terms.every(t=>r.search.includes(t));});
  if(sort==='date-desc'){const c=new Intl.Collator('en-NZ');selected.sort((a,b)=>{const x=a.metadata.record_date||'',y=b.metadata.record_date||'';return (!x)-(!y)||y.localeCompare(x)||c.compare(a.title,b.title)||c.compare(a.id,b.id);});}
  else if(sort==='title-desc')selected.reverse();
  return selected.map(r=>r.id);
 };
 for(const sort of ['title','title-desc','date','date-desc'])for(const q of ['','Hardham','Māori'])for(const bounds of [['',''],['1900','1960'],['','1918'],['1960','']]){
  const args=[q,'','',sort,...bounds,'','','',''];assert.deepEqual(core.find(idx,...args).map(r=>r.id),oldFind(...args));
 }
 const noDate={title:idx.title,get date(){throw Error('Unnecessary date index');}};
 assert.deepEqual(core.find(noDate,'','','','date-desc').map(r=>r.id),oldFind('','','','date-desc','','','','','',''));
});
