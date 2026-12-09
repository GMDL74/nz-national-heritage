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
 const expectedGuides=["primary-source","family-research","citation","photograph","research-log","correction-worksheet","local-history","civilian-family-history","oral-history-care","research-toolkit"];
 assert.equal([...h.matchAll(/Research skills · \d\d/g)].length,expectedGuides.length);
 for(const id of expectedGuides){assert.ok(h.includes('href="guides/'+id+'.html"'));assert.ok(fs.existsSync(path.join(root,'guides/'+id+'.html')));}
 assert.equal([...h.matchAll(/<h3><a href="teaching-[a-z0-9-]+\.html">/g)].length,data.packs.length);
 assert.ok(h.includes('No curriculum approval, school adoption or external endorsement is claimed'));
 const escape=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 for(const p of data.packs){const html=read('teaching-'+p.id+'.html');assert.ok(html.includes('Teaching resource candidate'));assert.ok(html.includes(escape(p.sensitivity)));for(const v of [...p.objectives,...p.tasks.flat(),...p.teacher_notes])assert.ok(html.includes(escape(v)),v);for(const id of p.record_ids){assert.ok(html.includes('href="records/'+args[2][id]+'.html"'));assert.ok(html.includes(escape(args[1][id])));}for(const id of ['objectives','evidence','worksheet','teacher-notes','attribution']){assert.ok(html.includes('id="'+id+'"'));assert.ok(html.includes('href="#'+id+'"'));}}
 assert.ok(!read('institutions.html').includes('learning.css'));
});

test('learning links to the current separate guide and preserves previous editions on dataset page',()=>{
 const h=read('learning.html'),d=read('datasets.html');
 for(const ext of ['json','csv']){assert.ok(h.includes('data/lv01-source-guide-v1.2.0.'+ext));for(const version of ['v1','v1.1.0','v1.2.0']){const p='data/lv01-source-guide-'+version+'.'+ext;assert.ok(d.includes(p));assert.ok(fs.existsSync(path.join(root,p)));}}
});

 test('offline toolkit provides blank registers without personal example data',()=>{
 const html=read('guides/research-toolkit.html');assert.ok(html.includes('Private working documents only'));assert.ok(html.includes('href="#main">Skip to main content'));
 const fields={"search":["search_id","research_question","searched_on","repository","collection","query","filters","scope_inspected","result_or_no_result","access_limitations","next_step"],"evidence":["claim_id","claim_text","source_id","creator","title","source_date","date_meaning","repository","collection","item_identifier","locator","source_url","accessed_on","material_inspected","observation","source_dependency","contradiction","confidence_reason","unresolved_question"],"rights":["source_id","custodian","material_type","access_conditions","rights_statement","rights_source_url","intended_use","permission_reference","privacy_review","cultural_guidance","review_date","decision","remaining_conditions"],"corrections":["change_id","record_id","public_url","previous_version","proposed_version","issue_type","previous_statement","proposed_statement","source_ids","reason","review_status","review_date","publication_status"]};
 for(const [id,cols] of Object.entries(fields)){const file='data/toolkit-'+id+'-blank.csv';assert.equal(read(file),cols.join(',')+'\n');assert.ok(html.includes('href="../'+file+'" download'));}
 });
