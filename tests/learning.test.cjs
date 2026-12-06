'use strict';
const {siteShell}=require('../tools/site-shell.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {learningResources}=require('../tools/learning.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),j=p=>JSON.parse(read(p));
const args=[j('data/records.json'),j('data/verification-scope.json'),j('data/record-paths.json'),j('data/release.json'),read('learning.html')];
test('teaching and institutional outputs reproduce exact files',()=>{for(const [p,v] of Object.entries(learningResources(...args)))assert.equal(p.endsWith('.html')?siteShell(p,v):v,read(p),p);});
test('missing evidence prevents teaching generation; no submission or acceptance invented',()=>{assert.throws(()=>learningResources(args[0].slice(1),...args.slice(1)));for(const item of j('data/institutional-candidates.json')){assert.equal(item.external_submission,null);assert.equal(item.external_acceptance,null);for(const r of item.records)assert.equal(r.verification_scope,args[1][r.id]);}});
