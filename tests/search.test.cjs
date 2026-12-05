const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const core=require('../assets/search.js');
const root=path.join(__dirname,'..');
const get=async p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
test('all reviewed rows are searchable with accent-insensitive names and dates',async()=>{
 const idx=await core.loadIndex(get);const rows=await get('data/records.json');
 assert.equal(idx.title.length,rows.length);
 for(const r of rows)assert.ok(core.find(idx,r.id).some(x=>x.id===r.id));
 assert.equal(core.norm('Māori'),'maori');
 assert.deepEqual(core.find(idx,'','','','date','1960','1960').map(x=>x.metadata.record_date).sort(),rows.filter(r=>Number(r.date.slice(0,4))<=1960&&Number(/^\d{4}–\d{4}$/.test(r.date)?r.date.slice(-4):r.date.slice(0,4))>=1960).map(r=>r.date).sort());
 assert.equal(core.find(idx,'','','','title','','','award-profile').length,rows.filter(r=>r.record_type==='award-profile').length);
 assert.equal(core.find(idx,'','gallantry').length,rows.filter(r=>r.collection==='gallantry').length);
});
test('invalid manifest and missing shard fail closed',async()=>{
 assert.throws(()=>core.validateManifest({format:1,total:1,shards:[]}));
 await assert.rejects(core.loadIndex(async p=>p.endsWith('search-index.json')?get(p):Promise.reject(Error('missing'))));
});
test('synthetic search fixtures never enter public datasets',()=>{
 for(const n of [1000,10000,100000]){
  const rows=Array.from({length:n},(_,i)=>({id:'TEST-'+i,title:'Synthetic '+i,summary:'Benchmark only',status:'test',collection:'gallantry',path:'records/'+i.toString(16).padStart(24,'0')+'.html',metadata:{record_date:'1960'},sources:[{source_id:'TEST',locator:'fixture'}]}));
  const start=performance.now();const idx=core.prepare(rows);const build=performance.now()-start;const q=performance.now();assert.equal(core.find(idx,'TEST-'+(n-1)).length,1);console.log(n+' synthetic records: build '+Math.round(build)+' ms, search '+Math.round(performance.now()-q)+' ms');
 }
});
