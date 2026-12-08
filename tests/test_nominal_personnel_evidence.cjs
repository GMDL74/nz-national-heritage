'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {referenceParams,validRow,relatedRows,citation}=require('../assets/nominal-personnel-evidence.js');
const a=[1,2,3,'Example','A','12/34','Pte','Infantry'],b=[2,4,5,'Other','B','12/ 34','Sgt','Unit'];
assert.equal(referenceParams('e',3),'search.html?personnel-shard=e&personnel-row=3#personnel-evidence');assert.equal(referenceParams('../',3),null);assert.equal(referenceParams('e',0),null);assert.equal(validRow(a),true);
assert.deepEqual(relatedRows(a,[a,b]),[b]);assert.deepEqual(relatedRows([...a.slice(0,5),'',...a.slice(6)],[b]),[]);assert.match(citation(a),/volume 1, page 2, logical CSV record 3/);
const dir='data/nominal-personnel-v1/',read=f=>JSON.parse(fs.readFileSync(dir+f,'utf8'));const index=read('army-number-shards.json'),m=read('manifest.json');
const rows=m.shards.flatMap(s=>read(s.file));const groups=new Map();for(const r of rows){if(!r[5])continue;const k=r[5].toLowerCase().replace(/ /g,'');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
const example=[...groups.entries()].find(([k,v])=>v.length>1);assert.ok(example);const [k,group]=example;const selected=group[0];const fromIndex=index[k].flatMap(s=>read('surname-'+s+'.json'));assert.equal(relatedRows(selected,fromIndex).length,group.length-1);assert.equal(rows.length,104461);
console.log('PASS: stable source-row references, citations and real repeated army-number evidence.');
