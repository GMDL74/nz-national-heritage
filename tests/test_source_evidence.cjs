'use strict';
const assert=require('node:assert/strict'),{sources,collect,valid}=require('../assets/source-evidence-explorer.js');
const s=sources[2];
const names={rows:[['C123',2,'Example','J'],['C124',3,'Other','A']]},refs={pairs:[['C123',2],['C123',5],['C124',3]]};
assert.deepEqual(collect(s,names,refs,'C123'),[{source:'pow',ordinal:2,surname:'Example',given:'J'},{source:'pow',ordinal:5,surname:null,given:null}]);
assert.equal(collect(s,names,refs,'123').length,0);
assert.throws(()=>collect(s,names,{pairs:[]},'C123'),/mismatch/);
assert.equal(valid('C123'),true);assert.equal(valid('C123<script>'),false);
const fs=require('node:fs');let count=0;
for(const source of sources){const read=kind=>JSON.parse(fs.readFileSync('data/'+source.id+'-'+kind+'-v1.json','utf8'));const n=read('name-index'),r=read('reference-locators');const id=n.rows[0][0];assert.ok(collect(source,n,r,id).some(x=>x.surname!==null));count+=n.rows.length;}
assert.equal(count,24107);
console.log('PASS: exact identifier, reference-only rows, source parity samples and four live repository indexes.');
