'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),j=p=>JSON.parse(read(p));
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
test('workplace remembrance reading preserves original source boundaries',()=>{
 const h=read('collections/record-restoration.html'),block=h.split('id="workplace-remembrance"')[1].split('<p class="collection-back">')[0];
 const rows=j('data/records.json'),scope=j('data/verification-scope.json'),paths=j('data/record-paths.json'),ids=["NZNH500-B06-033","NZNH500-B07-057","NZNH500-B07-056","NZNH500-B07-054","NZNH500-B07-055","NZNH500-B07-058"];
 assert.equal((block.match(/<article class="feature-record">/g)||[]).length,6);
 for(const id of ids){const r=rows.find(x=>x.id===id);assert.equal(r.collection,'record-restoration');assert.equal(r.status,'Reviewed factual summary');for(const v of [r.title,r.summary,r.date,r.date_type,scope[id],r.attribution,r.reuse_notice,...r.sources.flatMap(s=>[s.title,s.url,s.locator,s.source_id])])assert.ok(block.includes(e(v)),id+' '+v);assert.ok(block.includes('../records/'+paths[id]+'.html#record-cite'));}
 assert.ok(block.includes('must not be added together'));assert.ok(block.includes('whereabouts of the separate Westport board remain unestablished'));
 assert.ok(!/<(?:img|audio|video|iframe|input|form)\b/i.test(block));assert.ok(h.includes('href="#workplace-remembrance"'));
});
