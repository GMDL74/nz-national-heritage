'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),j=p=>JSON.parse(read(p));
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
test('oral history learning examples retain reviewed evidence and restrictions without media',()=>{
 const h=read('guides/oral-history-care.html'),s=h.split('id="oral-evidence-workshop"')[1].split('<h2 id="oral-planning-worksheet">Printable planning worksheet</h2>')[0];
 const rows=j('data/records.json'),scope=j('data/verification-scope.json'),paths=j('data/record-paths.json'),ids=["PR029-006","PR029-007","PR033-001","PR033-002","PR033-003"];
 assert.equal((s.match(/<article class="feature-record">/g)||[]).length,5);
 for(const id of ids){const r=rows.find(x=>x.id===id);assert.equal(r.collection,'oral-history');assert.equal(r.status,'Reviewed factual summary');for(const v of [r.title,r.date,r.date_type,r.summary,scope[id],r.attribution,r.reuse_notice,...r.sources.flatMap(s=>[s.title,s.url,s.locator,s.source_id])])assert.ok(s.includes(e(v)),id+' '+v);assert.ok(s.includes('../records/'+paths[id]+'.html#record-cite'));}
 assert.ok(s.includes('no audio, transcript excerpts, photographs or new testimony'));
 assert.ok(!/<(?:audio|video|iframe|img|form|input)\b/i.test(s));
});
