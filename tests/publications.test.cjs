'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {publicationLibrary}=require('../tools/publications.cjs'),{siteShell}=require('../tools/site-shell.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),j=p=>JSON.parse(read(p));
const projects=j('data/publication-projects.json'),rows=j('data/records.json'),paths=j('data/record-paths.json'),cols=j('data/collections.json'),visuals=j('data/editorial-visuals.json'),variants=new Map(j('data/responsive-visuals.json').map(p=>[p.id,p])),guide=j('data/lv01-source-guide-v1.json'),h=read('publications.html');
test('publication library is deterministic, evidence-linked and does not assert publication',()=>{
 assert.equal(siteShell('publications.html',publicationLibrary(h,projects,rows,paths,cols,visuals,variants,guide)),h);
 assert.equal(projects.length,2);assert.ok(projects.every(p=>p.status==='Research in development'));
 assert.ok(h.includes('not completed publications listed for sale'));
 assert.ok(h.includes('not a published book cover'));
 assert.ok(h.includes('freely accessible'));
 for(const p of projects){assert.ok(h.includes('id="'+p.id+'"'));for(const id of p.featured_ids)assert.ok(h.includes('href="records/'+paths[id]+'.html"'));for(const r of p.resources)assert.ok(fs.existsSync(path.join(root,r.href)));}
 const invalid=JSON.parse(JSON.stringify(projects));invalid[0].featured_ids.push('PR013-GB-001');assert.throws(()=>publicationLibrary(h,invalid,rows,paths,cols,visuals,variants,guide));
});
