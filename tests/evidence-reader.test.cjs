'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {evidenceReader,readerPath,selections}=require('../tools/evidence-reader.cjs');
const {siteShell}=require('../tools/site-shell.cjs');
const j=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const rows=j('data/records.json'),scope=j('data/verification-scope.json'),paths=j('data/record-paths.json'),release=j('data/release.json');
const shell=fs.readFileSync('guides/oral-history-care.html','utf8');
test('Antarctic reading room reproduces current summaries, source notes, limits and rights',()=>{
 const out=evidenceReader(rows,scope,paths,release,shell),html=out[readerPath];
 // The shared shell supplies social metadata after content generation.
 assert.equal(siteShell(readerPath,html),fs.readFileSync(readerPath,'utf8'));
 for(const [id] of selections){const r=rows.find(r=>r.id===id),escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  for(const s of [r.summary,r.date_type,scope[id],r.attribution,r.reuse_notice,...r.sources.flatMap(s=>[s.locator,s.title,s.url])])assert.ok(html.includes(escape(s)),id+' visible approved evidence');
  assert.ok(html.includes('../records/'+paths[id]+'.html'));
 }
 for(const p of Object.keys(out).filter(p=>p.endsWith('.json')))assert.equal(out[p],fs.readFileSync(p,'utf8'));
 const download=JSON.parse(out['data/antarctic-reading-room-v1.json']);
 assert.deepEqual(download.records.map(r=>r.id),selections.map(s=>s[0]));
 for(const r of download.records){assert.equal(r.verification_scope,scope[r.id]);assert.equal(r.summary,rows.find(x=>x.id===r.id).summary);}
 const manifest=JSON.parse(out['data/content-derivations-v1.json']);
 for(const d of manifest.outputs[0].record_dependencies)assert.equal(d.payload_scope_sha256,crypto.createHash('sha256').update(JSON.stringify({record:rows.find(r=>r.id===d.record_id),scope:scope[d.record_id]})).digest('hex'));
});
test('withdrawn, missing, unreviewed or unscoped reading-room dependencies fail closed',()=>{
 const id=selections[0][0];
 assert.throws(()=>evidenceReader(rows.filter(r=>r.id!==id),scope,paths,release,shell));
 assert.throws(()=>evidenceReader(rows.map(r=>r.id===id?{...r,status:'Held'}:r),scope,paths,release,shell));
 assert.throws(()=>evidenceReader(rows,{...scope,[id]:''},paths,release,shell));
 assert.throws(()=>evidenceReader(rows,scope,{...paths,[id]:'../unsafe'},release,shell));
 const changed=rows.map(r=>r.id===id?{...r,summary:'<script>SYNTHETIC & unsafe</script>'}:r);
 const html=evidenceReader(changed,scope,paths,release,shell)[readerPath];
 assert.ok(!html.includes('<script>SYNTHETIC'));assert.ok(html.includes('&lt;script&gt;SYNTHETIC &amp; unsafe&lt;/script&gt;'));
 const before=evidenceReader(rows,scope,paths,release,shell)['data/content-derivations-v1.json'];
 assert.notEqual(evidenceReader(changed,scope,paths,release,shell)['data/content-derivations-v1.json'],before);
});
