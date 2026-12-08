'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{join,filter}=require('../assets/rnzaf-source-days.js');
const read=p=>JSON.parse(fs.readFileSync('data/'+p,'utf8')),d=read('rnzaf-source-days-v1.json'),n=read('rnzaf-name-index-v1.json'),rows=join(d,n);
assert.equal(rows.length,3433);assert.equal(filter(rows,'1942','').length,881);assert.equal(filter(rows,'1943','').length,864);assert.equal(rows.filter(r=>r.date<'1939').length,4);
assert.equal(filter(rows,'',rows[0].id).length,1);assert.ok(rows.filter(r=>r.name==='Name not reproduced').length<=1);assert.ok(rows.every(r=>r.ordinal>=2));console.log('PASS: source-day/name join and year/identifier filters.');
