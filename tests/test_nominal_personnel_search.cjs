'use strict';
const assert=require('node:assert/strict'),{key,numberKey,selectKeys,searchRows}=require('../assets/nominal-personnel-search.js');
const m={shards:[{key:'m'},{key:'o'}]};
const rows=[[1,2,3,'Māori','Example','12/34','Pte','Infantry'],[2,3,4,'Maori','Another','12/35','Sgt','Artillery']];
assert.equal(key('Māori'),'m');assert.equal(numberKey('12/ 34'),'12/34');
assert.deepEqual(selectKeys(m,'surname','ma'),['m']);assert.deepEqual(selectKeys(m,'number','12/34',{'12/34':['m','../bad']}),['m']);
assert.deepEqual(selectKeys(m,'number','constructor',{}),[]);
assert.equal(searchRows(rows,'surname','ma').length,2);assert.equal(searchRows(rows,'surname','ma','example','','infantry').length,1);
assert.equal(searchRows(rows,'number','12/34').length,1);assert.equal(searchRows(rows,'surname','aori').length,0);
console.log('PASS: sharded nominal-roll search, exact service number and combined field filters.');
const fs=require('node:fs'),read=f=>JSON.parse(fs.readFileSync('data/nominal-personnel-v1/'+f,'utf8'));
const manifest=read('manifest.json'),index=read('army-number-shards.json');let count=0;
for(const sh of manifest.shards){const rr=read(sh.file);count+=rr.length;assert.equal(rr.length,sh.rows);const sample=rr.find(r=>r[5]&&r[3].length>=2);assert.ok(sample);assert.ok(selectKeys(manifest,'number',sample[5],index).includes(sh.key));assert.ok(searchRows(rr,'number',sample[5]).some(r=>r[2]===sample[2]));assert.ok(searchRows(rr,'surname',sample[3]).some(r=>r[2]===sample[2]));}
assert.equal(count,104461);assert.equal(Object.keys(index).length,103395);
console.log('PASS: actual 26 source-pinned personnel partitions and army-number index.');
