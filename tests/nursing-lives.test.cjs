'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),j=p=>JSON.parse(read(p));
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
test('nursing reading retains reviewed evidence and separate identities',()=>{
 const h=read('collections/service-memory.html'),block=h.split('id="nursing-lives"')[1].split('<section aria-labelledby="related-institutional-heading">')[0];
 const rows=j('data/records.json'),scope=j('data/verification-scope.json'),paths=j('data/record-paths.json'),ids=["PR032-002","PR029-008","PR029-009","NZNH500-B05-030","NZNH500-B02-009","PR032-005","PR036-004","PR036-005","PR036-003","PR015-011","PR029-007","NZNH500-B05-025","NZNH500-B05-026","NZNH500-B05-028"];
 assert.equal((block.match(/<article class="feature-record">/g)||[]).length,14);
 for(const id of ids){const r=rows.find(x=>x.id===id);assert.equal(r.status,'Reviewed factual summary');for(const v of [r.title,r.summary,r.date,r.date_type,scope[id],r.attribution,r.reuse_notice,...r.sources.flatMap(s=>[s.title,s.url,s.locator,s.source_id])])assert.ok(block.includes(e(v)),id+' '+v);assert.ok(block.includes('../records/'+paths[id]+'.html#record-cite'));}
 assert.ok(block.includes('not a single unit roster'));assert.ok(block.includes('proves an identity relationship'));
 assert.ok(!/<(?:img|audio|video|iframe|input|form)\b/i.test(block));assert.ok(h.includes('href="#nursing-lives"'));
});
