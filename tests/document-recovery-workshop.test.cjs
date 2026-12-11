'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),j=p=>JSON.parse(read(p));
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
test('document recovery workshop retains exact reviewed inputs and source boundaries',()=>{
 const h=read('collections/document-recovery.html'),block=h.split('id="document-recovery-workshop"')[1].split('<!-- BEGIN GENERATED COLLECTION RECORDS -->')[0];
 const rows=j('data/records.json'),scope=j('data/verification-scope.json'),paths=j('data/record-paths.json'),ids=["PR015-011","AR06-005","AR16-005","PR036-005"];
 assert.equal((block.match(/<article class="feature-record">/g)||[]).length,4);
 for(const id of ids){const r=rows.find(x=>x.id===id);assert.equal(r.collection,'document-recovery');assert.equal(r.status,'Reviewed factual summary');for(const v of [r.title,r.summary,r.date,r.date_type,scope[id],r.attribution,r.reuse_notice,...r.sources.flatMap(s=>[s.title,s.url,s.locator,s.source_id])])assert.ok(block.includes(e(v)),id+' '+v);assert.ok(block.includes('../records/'+paths[id]+'.html#record-cite'));}
 assert.ok(block.includes('None is equivalent to examination of the underlying manuscript.'));
 assert.ok(!/<(?:img|audio|video|iframe|input|form)\b/i.test(block));
});
