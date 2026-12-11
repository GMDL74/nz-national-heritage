'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),j=p=>JSON.parse(read(p));
const e=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const {featuredStories}=require('../tools/featured-stories.cjs');
const rows=j('data/records.json'),paths=j('data/record-paths.json'),scopes=j('data/verification-scope.json');
const marker='<section class="exhibit-section reading-room" aria-labelledby="exhibit-lost-voices">';
const expected={
 'preserving-antarctic-history':['PR035-ANT-001','PR035-ANT-002','PR035-ANT-003'],
 'memorials-and-changing-rolls':['PR036-001','PR036-002'],
 'nursing-service-and-written-evidence':['PR036-003','PR036-004','PR036-005']
};
test('new reading journeys render eight reviewed summaries and exact source references',()=>{
 const h=read('exhibitions.html');
 const start=h.indexOf('<section class="room-directory" aria-labelledby="featured-stories">'),end=h.indexOf(marker);
 assert.ok(start>=0&&end>start);
 assert.equal(featuredStories(h.slice(0,start)+h.slice(end),rows,paths,scopes),h);
 for(const [story,ids] of Object.entries(expected)){
  const start=h.indexOf('<section class="exhibit-section" aria-labelledby="story-'+story+'">'),end=h.indexOf('</section>',start);
  assert.ok(start>=0&&end>start,story);
  const block=h.slice(start,end);
  for(const id of ids){
   const r=rows.find(x=>x.id===id);assert.ok(r,id);
   for(const value of [r.summary,r.date_type,r.date,scopes[id],r.attribution,r.reuse_notice])assert.ok(block.includes(e(value)),id);
   for(const source of r.sources)for(const value of [source.title,source.locator,source.source_id,source.url])assert.ok(block.includes(e(value)),id);
   assert.ok(block.includes('records/'+paths[id]+'.html#record-cite'),id);
  }
 }
});
test('missing clearance scope and unsafe source URLs stop story generation',()=>{
 assert.throws(()=>featuredStories(marker,rows,paths,{...scopes,'PR035-ANT-001':''}),/Missing public evidence/);
 const bad=rows.map(r=>r.id==='PR035-ANT-001'?{...r,sources:[{...r.sources[0],url:'javascript:alert(1)'}]}:r);
 assert.throws(()=>featuredStories(marker,bad,paths,scopes),/Invalid public source/);
});

test('all featured stories retain native disclosure and all evidence in static HTML',()=>{
 const h=read('exhibitions.html');
 const sections=[...h.matchAll(/<details class="story-evidence"><summary>Read (\d+) linked records and source notes<\/summary><ol>([\s\S]*?)<\/ol><\/details>/g)];
 assert.equal(sections.length,6);assert.equal(sections.reduce((n,m)=>n+Number(m[1]),0),19);
 for(const m of sections){assert.equal((m[2].match(/#record-cite/g)||[]).length,Number(m[1]));assert.equal((m[2].match(/Verification limits:/g)||[]).length,Number(m[1]));}
});
