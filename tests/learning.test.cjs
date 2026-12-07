'use strict';
const {siteShell}=require('../tools/site-shell.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {learningResources}=require('../tools/learning.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),j=p=>JSON.parse(read(p));
const args=[j('data/records.json'),j('data/verification-scope.json'),j('data/record-paths.json'),j('data/release.json'),read('learning.html')];
test('teaching and institutional outputs reproduce exact files',()=>{for(const [p,v] of Object.entries(learningResources(...args)))assert.equal(p.endsWith('.html')?siteShell(p,v):v,read(p),p);});
test('missing evidence prevents teaching generation; no submission or acceptance invented',()=>{assert.throws(()=>learningResources(args[0].slice(1),...args.slice(1)));for(const item of j('data/institutional-candidates.json')){assert.equal(item.external_submission,null);assert.equal(item.external_acceptance,null);for(const r of item.records)assert.equal(r.verification_scope,args[1][r.id]);}});

test('learning library preserves teaching tasks, evidence and review limits',()=>{
 const h=read('learning.html'),data=j('data/teaching-resources.json');
 for(const id of ['classroom','source-guide','research-skills','external-resources']){assert.ok(h.includes('id="'+id+'"'));assert.ok(h.includes('href="#'+id+'"'));}
 assert.equal([...h.matchAll(/Research skills · \d\d/g)].length,6);
 assert.ok(h.includes('No curriculum approval, school adoption or external endorsement is claimed'));
 const escape=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 for(const p of data.packs){const html=read('teaching-'+p.id+'.html');assert.ok(html.includes('Teaching resource candidate'));assert.ok(html.includes(escape(p.sensitivity)));for(const v of [...p.objectives,...p.tasks.flat(),...p.teacher_notes])assert.ok(html.includes(escape(v)),v);for(const id of p.record_ids){assert.ok(html.includes('href="records/'+args[2][id]+'.html"'));assert.ok(html.includes(escape(args[1][id])));}for(const id of ['objectives','evidence','worksheet','teacher-notes','attribution']){assert.ok(html.includes('id="'+id+'"'));assert.ok(html.includes('href="#'+id+'"'));}}
 assert.ok(!read('institutions.html').includes('learning.css'));
});

test('learning links to the current separate guide and preserves previous editions on dataset page',()=>{
 const h=read('learning.html'),d=read('datasets.html');
 for(const ext of ['json','csv']){assert.ok(h.includes('data/lv01-source-guide-v1.2.0.'+ext));for(const version of ['v1','v1.1.0','v1.2.0']){const p='data/lv01-source-guide-'+version+'.'+ext;assert.ok(d.includes(p));assert.ok(fs.existsSync(path.join(root,p)));}}
});
