'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {publicationLibrary}=require('../tools/publications.cjs'),{siteShell}=require('../tools/site-shell.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),j=p=>JSON.parse(read(p));
const projects=j('data/publication-projects.json'),rows=j('data/records.json'),paths=j('data/record-paths.json'),cols=j('data/collections.json'),visuals=j('data/editorial-visuals.json'),variants=new Map(j('data/responsive-visuals.json').map(p=>[p.id,p])),guide=j('data/lv01-source-guide-v1.2.0.json'),h=read('publications.html');
test('publication library is deterministic and does not assert publication of proposed historical projects',()=>{
 assert.equal(siteShell('publications.html',publicationLibrary(h,projects,rows,paths,cols,visuals,variants,guide)),h);
 assert.equal(projects.length,2);assert.ok(projects.every(p=>p.status==='Research in development'));
 assert.ok(h.includes('The historical book projects above are proposed works, not completed historical publications listed for sale.'));
 const poetry=h.match(/<article class="publication-project" id="whispers-of-aotearoa">[\s\S]*?<\/article>/);
 assert.ok(poetry); assert.ok(h.includes('href="#whispers-of-aotearoa"'));
 assert.ok(poetry[0].includes('Published title · bibliographic entry'));
 assert.ok(poetry[0].includes('not a free digital edition'));
 assert.ok(poetry[0].includes('The complete manuscript and illustrations are not reproduced here.'));
 assert.ok(poetry[0].includes('https://www.abebooks.com/products/isbn/9798323621965'));
 assert.ok(!poetry[0].includes('<img')&&!poetry[0].includes('docs.google.com')&&!poetry[0].includes('download'));
 assert.ok(h.includes('not a published book cover'));
 assert.ok(h.includes('freely accessible'));
 for(const p of projects){assert.ok(h.includes('id="'+p.id+'"'));for(const id of p.featured_ids)assert.ok(h.includes('href="records/'+paths[id]+'.html"'));for(const r of p.resources)assert.ok(fs.existsSync(path.join(root,r.href)));}
 const invalid=JSON.parse(JSON.stringify(projects));invalid[0].featured_ids.push('PR013-GB-001');assert.throws(()=>publicationLibrary(h,invalid,rows,paths,cols,visuals,variants,guide));
});

const {researchDownloads,editions}=require('../tools/research-downloads.cjs');
test('downloadable research readers reproduce exact public evidence and attribution',()=>{
 const scope=j('data/verification-scope.json'),release=j('data/release.json'),out=researchDownloads(rows,scope,paths,release);
 assert.equal(Object.keys(out).length,5);
 for(const [file,content] of Object.entries(out)){assert.equal(content,read(file));assert.ok(h.includes('href="'+file+'" download'));assert.ok(content.includes('independent editorial or specialist review outstanding'));}
 for(const ed of editions){const content=out['data/'+ed.id+'.txt'];for(const id of ed.records){const r=rows.find(x=>x.id===id);assert.ok(content.includes(r.summary));assert.ok(content.includes(scope[id]));assert.ok(content.includes(r.attribution));assert.ok(content.includes(r.reuse_notice));for(const s of r.sources){assert.ok(content.includes(s.locator));assert.ok(content.includes(s.url));}}}
 assert.throws(()=>researchDownloads(rows.filter(r=>r.id!=='PR030-001'),scope,paths,release));
});

test('publication library points to the current educational source guide, not an obsolete subset',()=>{
 const old=j('data/lv01-source-guide-v1.json'),previous=j('data/lv01-source-guide-v1.1.0.json');
 assert.equal(guide.version,'1.2.0');
 assert.deepEqual(previous.entries.slice(0,old.entries.length),old.entries);
 assert.deepEqual(guide.entries.slice(0,previous.entries.length),previous.entries);
 const page=read('guides/lost-voices-south-african-war.html');
 for(const item of guide.entries)assert.ok(page.includes('id="'+item.id+'"'),item.id);
 const card=h.match(/<article class="publication-project" id="letters-from-the-veldt">[\s\S]*?<\/article>/)[0];
 assert.ok(card.includes('<strong>'+guide.entries.length+'</strong><span>Separate educational source-guide entries</span>'));
 for(const extension of ['json','csv']){
  assert.ok(card.includes('href="data/lv01-source-guide-v1.2.0.'+extension+'"'));
  assert.ok(!card.includes('href="data/lv01-source-guide-v1.'+extension+'"'));
 }
});

test('post-war offline reader retains all 11 reviewed records and source IDs',()=>{
 const content=read('data/postwar-overseas-service-v1.txt'),ed=editions.find(e=>e.id==='postwar-overseas-service-v1');
 const chapters=require('../tools/postwar-reader.cjs').chapters;
 assert.deepEqual(ed.records,chapters.flatMap(c=>c.records));assert.equal(ed.records.length,11);
 for(const id of ed.records){const r=rows.find(x=>x.id===id);for(const s of r.sources)assert.ok(content.includes('Source ID: '+s.source_id));assert.ok(content.includes('Record: '+id));}
});

test('Merchant Navy reader retains 17 distinct reviewed individuals and evidence limits',()=>{
 const content=read('data/merchant-navy-service-v1.txt'),ed=editions.find(e=>e.id==='merchant-navy-service-v1');
 assert.deepEqual(ed.records,["PR015-001","PR015-002","PR015-003","PR015-004","PR027-007","PR015-006","PR015-005","SM021-001","SM021-002","PR027-001","PR027-002","PR027-003","PR027-004","PR027-005","PR027-006","PR027-008","AR06-006"]);assert.equal(new Set(ed.records).size,17);
 for(const id of ed.records){const r=rows.find(x=>x.id===id);assert.equal(r.collection,'service-memory');assert.ok(content.includes('Record: '+id));for(const s of r.sources)assert.ok(content.includes('Source ID: '+s.source_id));}
 assert.ok(content.includes('does not establish that he was a Hauraki crew member'));assert.ok(content.includes('No claim of missing commemoration or new identity is made'));
});
