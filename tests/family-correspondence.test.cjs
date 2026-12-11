'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),j=p=>JSON.parse(read(p));
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
test('family correspondence worked investigation preserves public evidence and source limits',()=>{
 const h=read('guides/family-research.html'),section=h.split('id="family-correspondence-evidence"')[1].split('<h3>4. Construct a timeline</h3>')[0];
 const rows=j('data/records.json'),scope=j('data/verification-scope.json'),paths=j('data/record-paths.json'),ids=["PR030-003","PR030-007","PR032-003","PR029-010","PR032-005"];
 assert.equal((section.match(/<article class="feature-record">/g)||[]).length,5);
 for(const id of ids){const r=rows.find(x=>x.id===id);assert.equal(r.status,'Reviewed factual summary');for(const v of [r.title,r.date,r.date_type,r.summary,scope[id],r.attribution,r.reuse_notice,...r.sources.flatMap(s=>[s.title,s.url,s.locator,s.source_id])])assert.ok(section.includes(e(v)),id+' '+v);assert.ok(section.includes('../records/'+paths[id]+'.html#record-cite'));}
 assert.ok(section.includes('not documented delivery to an individual'));
 assert.ok(section.includes('do not establish a shared family'));
 assert.ok(!section.includes('<form')&&!section.includes('<input')&&!section.includes('<img'));
});
