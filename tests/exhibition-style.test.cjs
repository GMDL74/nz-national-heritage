'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const {exhibitionStylesheet,exhibitionStylesheetLink}=require('../tools/exhibition-style.cjs');
test('exhibition bundle retains deterministic ordered styles and unaltered historical page',()=>{
 const css=read('assets/site.css'),room=read('assets/exhibitions.css'),bundle=read('assets/exhibition-bundle.css'),h=read('exhibitions.html');
 assert.equal(exhibitionStylesheet(css,room),bundle);assert.ok(bundle.length<css.length+room.length);assert.ok(bundle.endsWith(room));
 assert.ok(h.includes('href="assets/exhibition-bundle.css"'));assert.ok(!h.includes('href="assets/site.css"'));assert.ok(!h.includes('href="assets/exhibitions.css"'));
 assert.equal(exhibitionStylesheetLink(h.replace('<link rel="stylesheet" href="assets/exhibition-bundle.css">','<link rel="stylesheet" href="assets/site.css"><link rel="stylesheet" href="assets/exhibitions.css">')),h);
 assert.throws(()=>exhibitionStylesheet(css.replace('/* Private browser-local research shortlist. */',''),room));
});
