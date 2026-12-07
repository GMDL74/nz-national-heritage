'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {siteShell}=require('../tools/site-shell.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('founder profile keeps approved terminology, documented publications and explicit governance limits',()=>{
 const h=read('about.html');
 assert.equal(siteShell('about.html',h),h);
 assert.ok(h.includes('law enforcement professional'));
 assert.doesNotMatch(h,/\bpolice\b/i);
 for(const id of ['founder','experience','selected-publications','development','independence','governance','contributors']){
  assert.equal(h.split('id="'+id+'"').length,2,id);
  assert.ok(h.includes('href="#'+id+'"'),id);
 }
 for(const isbn of ['9798882910852','9798328006200','9798263065980']){
  assert.ok(h.includes(isbn));
  const n=[...isbn].reduce((sum,d,i)=>sum+Number(d)*(i%2?3:1),0);
  assert.equal(n%10,0,isbn);
 }
 assert.ok(h.includes('Professional and service details are founder-provided'));
 assert.ok(h.includes('No additional named contributors, advisers or formal advisory body are confirmed'));
 assert.ok(h.includes('No institutional recognition, endorsement, external peer review or adoption'));
 assert.ok(h.includes('proposed research publications, not completed books'));
 assert.ok(h.includes('No formal board, independent oversight committee or registered charitable status is asserted'));
 assert.ok(h.includes('not independent human historical validation'));
 assert.ok(!h.includes('undefined'));
 assert.ok(h.includes('assets/about.css'));
});
