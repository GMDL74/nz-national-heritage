'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {postwarReader,postwarExhibition,chapters}=require('../tools/postwar-reader.cjs');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),j=p=>JSON.parse(read(p));
test('postwar reading room preserves exact public evidence, stable paths and source limits',()=>{
 const rows=j('data/records.json'),paths=j('data/record-paths.json'),scope=j('data/verification-scope.json'),h=read('collections/forgotten-conflicts.html'),ex=read('exhibitions.html');
 assert.equal(postwarReader(h,rows,paths,scope),h);assert.equal(postwarExhibition(ex),ex);
 const block=h.split('<!-- BEGIN POSTWAR READING ROOM -->')[1].split('<!-- END POSTWAR READING ROOM -->')[0];
 const ids=chapters.flatMap(c=>c.records);assert.equal(ids.length,11);assert.equal(new Set(ids).size,11);
 const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 for(const id of ids){const r=rows.find(x=>x.id===id);for(const value of [r.title,r.date,r.date_type,r.summary,scope[id],r.attribution,r.reuse_notice,...r.sources.flatMap(s=>[s.source_id,s.title,s.locator,s.url])])assert.ok(block.includes(esc(value)),id+' '+value);assert.ok(block.includes('../records/'+paths[id]+'.html#record-cite'));}
 assert.equal((block.match(/<article class="feature-record">/g)||[]).length,ids.length);
 assert.throws(()=>postwarReader(h,rows,paths,{...scope,[ids[0]]:''}));
 const unsafe=JSON.parse(JSON.stringify(rows));unsafe.find(x=>x.id===ids[0]).sources[0].url='javascript:alert(1)';assert.throws(()=>postwarReader(h,unsafe,paths,scope));
 assert.ok(ex.includes('collections/forgotten-conflicts.html#postwar-reading-room'));
});
