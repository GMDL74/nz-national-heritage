'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),j=p=>JSON.parse(read(p)),e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
test('every public record keeps evidence, summary, exact dates and verification limits',()=>{
 const rows=j('data/records.json'),paths=j('data/record-paths.json'),scopes=j('data/verification-scope.json'),timeline=read('timelines.html');
 for(const r of rows){const id=paths[r.id],h=read('records/'+id+'.html');
 assert.ok(h.includes('<p class="lead" itemprop="description">'+e(r.summary)+'</p>'),r.id);
 assert.ok(h.includes('<p>'+e(scopes[r.id])+'</p>'),r.id);
 assert.ok(h.includes('<dt>Record date</dt><dd>'+e(r.date)+'</dd><dt>Date meaning</dt><dd>'+e(r.date_type)+'</dd>'),r.id);
 assert.ok(h.includes('<p>'+e(r.attribution)+'</p><p>'+e(r.reuse_notice)+'</p>'),r.id);
 assert.ok(h.includes('<link rel="stylesheet" href="../assets/records.css">'),r.id);
 assert.equal([...h.matchAll(/itemprop="citation"/g)].length,r.sources.length,r.id);
 for(const s of r.sources){assert.ok(h.includes('<a itemprop="citation" href="'+e(s.url)+'">'+e(s.title)+'</a><p class="source-locator">'+e(s.locator)+'<br><span class="record-date">Source ID: '+e(s.source_id)+'</span>'),r.id);}
 for(const section of ['record-evidence','record-verification','record-rights','record-cite','record-details']){assert.ok(h.includes('href="#'+section+'"'),r.id);assert.equal(h.split('id="'+section+'"').length,2,r.id);}
 assert.ok(h.includes('href="../timelines.html#timeline-'+id+'"'),r.id);assert.ok(timeline.includes('id="timeline-'+id+'"'),r.id);
 }
});

test('public research snapshots preserve all reviewed source references and limits',()=>{
 const {evidenceSnapshot}=require('../assets/citation.js'),rows=j('data/records.json'),paths=j('data/record-paths.json'),scopes=j('data/verification-scope.json'),release=j('data/release.json');
 for(const r of rows){
  const data={title:r.title,id:r.id,version:release.dataset_version,url:release.site_url+'records/'+paths[r.id]+'.html',scope:scopes[r.id],summary:r.summary,attribution:r.attribution,reuse_notice:r.reuse_notice,citation:'New Zealand National Heritage. '+r.title+'; '+r.id};
  const snap=evidenceSnapshot(data,r.sources);assert.deepEqual(snap.sources,r.sources);assert.equal(snap.verification_scope,scopes[r.id]);assert.equal(snap.summary,r.summary);assert.equal(snap.attribution,r.attribution);assert.equal(snap.reuse_notice,r.reuse_notice);assert.equal(snap.dataset_version,release.dataset_version);assert.deepEqual(JSON.parse(JSON.stringify(snap)),snap);
  assert.throws(()=>evidenceSnapshot(data,[]));assert.throws(()=>evidenceSnapshot({...data,scope:''},r.sources));assert.throws(()=>evidenceSnapshot(data,[{...r.sources[0],url:'javascript:alert(1)'}]));assert.throws(()=>evidenceSnapshot(data,[{...r.sources[0],locator:''}]));
  const filtered=evidenceSnapshot(data,[{...r.sources[0],private_note:'synthetic withheld'}]);assert.equal(Object.hasOwn(filtered.sources[0],'private_note'),false);
 }
});
