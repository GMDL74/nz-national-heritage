'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {discovery}=require('../tools/discovery.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),j=p=>JSON.parse(read(p));
const args=[j('data/records.json'),j('data/collections.json'),j('data/record-paths.json'),j('data/release.json'),j('data/places.json'),read('maps.html')];
test('public source, people, place and output metrics regenerate exactly',()=>{
 const out=discovery(...args);
 for(const [p,v] of Object.entries(out))assert.equal(v,read(p),p);
 const summary=JSON.parse(out['data/public-benefit.json']);
 assert.equal(summary.reviewed_records,args[0].length);
 assert.equal(summary.visitor_count,null);
 assert.equal(summary.institutional_adoption,null);
});
test('ungrounded place, unapproved coordinates and conflicting source IDs fail closed',()=>{
 const [rows,cols,paths,release,places,shell]=args;
 assert.throws(()=>discovery(rows,cols,paths,release,[{...places[0],label:'Unrelated place'}],shell));
 assert.throws(()=>discovery(rows,cols,paths,release,[{...places[0],coordinate:{latitude:0,longitude:0,publication_status:'pending'}}],shell));
 const copy=JSON.parse(JSON.stringify(rows));copy[0].sources.push({...copy[0].sources[0],url:'https://example.com/'});
 assert.throws(()=>discovery(copy,cols,paths,release,places,shell));
});
