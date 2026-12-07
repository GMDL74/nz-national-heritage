'use strict';
const {siteShell}=require('../tools/site-shell.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {relationshipResources}=require('../tools/relationships.cjs'),{mapGrid}=require('../tools/map-grid.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),j=p=>JSON.parse(read(p));
test('relationship outputs reproduce exact reviewed-source and place-mention links',()=>{
 const out=relationshipResources(j('data/records.json'),j('data/places.json'),j('data/record-paths.json'),j('data/release.json'),read('maps.html'));
 for(const [p,v] of Object.entries(out))assert.equal(p.endsWith('.html')?siteShell(p,v):v,read(p),p);
 for(const g of JSON.parse(out['data/relationships.json']).groups)assert.ok(new Set(g.members.map(m=>m.record_id)).size>1);
});
test('map shows only supplied approved features; synthetic projection uses no real historical coordinates',()=>{
 assert.equal(mapGrid([]),'');
 const svg=mapGrid([{id:'synthetic',geometry:{coordinates:[0,0]},properties:{label:'Test & check'}}]);
 assert.ok(svg.includes('cx="360.00" cy="180.00"'));
 assert.ok(svg.includes('href="#place-synthetic"'));
 assert.ok(svg.includes('Test &amp; check'));
});

test('stable evidence group links preserve exact group identifiers and all existing members',()=>{const {connectionAnchor}=require('../tools/relationships.cjs'),groups=j('data/relationships.json').groups,h=read('relationships.html'),ids=groups.map(g=>connectionAnchor(g.id));assert.equal(new Set(ids).size,groups.length);for(const id of ids){assert.equal(h.split('id="'+id+'"').length,2);assert.equal(h.split('href="#'+id+'"').length,2);}assert.equal(connectionAnchor('source:SRC-abc123'),'connection-source-SRC-abc123');assert.throws(()=>connectionAnchor('source:<invalid>'));});
