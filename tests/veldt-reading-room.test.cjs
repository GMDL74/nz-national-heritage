'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),j=p=>JSON.parse(read(p));
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
test('Veldt reading room retains exact reviewed archive evidence and independent educational guide',()=>{
 const h=read('guides/lost-voices-south-african-war.html'),block=h.split('id="veldt-reading-room"')[1].split('<h2>Research activity</h2>')[0];
 const rows=j('data/records.json'),scope=j('data/verification-scope.json'),paths=j('data/record-paths.json');
 const ids=["PR029-001","PR029-002","PR030-001","PR030-002","PR030-004","PR030-005","PR030-006","PR032-001"];
 assert.equal((block.match(/<article class="feature-record">/g)||[]).length,8);
 for(const id of ids){const r=rows.find(x=>x.id===id);assert.equal(r.collection,'lost-voices');assert.equal(r.status,'Reviewed factual summary');for(const v of [r.title,r.summary,r.date,r.date_type,scope[id],r.attribution,r.reuse_notice,...r.sources.flatMap(s=>[s.url,s.source_id,s.title,s.locator])])assert.ok(block.includes(e(v)),id+' '+v);assert.ok(block.includes('../records/'+paths[id]+'.html#record-cite'));}
 const guide=j('data/lv01-source-guide-v1.2.0.json');assert.equal(guide.entries.length,13);for(const a of guide.entries)assert.ok(h.includes('id="'+a.id+'"'));
 const p=j('data/publication-projects.json').find(x=>x.id==='letters-from-the-veldt');assert.deepEqual([...p.record_ids].sort(),[...ids].sort());
 assert.ok(read('publications.html').includes('<strong>8</strong><span>Selected related archive records</span>'));
});
