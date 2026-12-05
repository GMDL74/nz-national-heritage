'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {validateMedia,renderMedia}=require('../tools/media.cjs');
test('empty register permits no generated historical images',()=>{assert.equal(renderMedia([],'TEST'),'');assert.deepEqual(validateMedia([],[],fs.mkdtempSync(path.join(os.tmpdir(),'heritage-empty-'))),[]);});
test('synthetic media gate and escaping; fixture never enters public data',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'heritage-test-'));
 try{
 const bytes=Buffer.from([137,80,78,71,13,10,26,10]);
 fs.mkdirSync(path.join(root,'assets','media'),{recursive:true});fs.writeFileSync(path.join(root,'assets','media','test.png'),bytes);
 const rows=[{id:'SYNTHETIC',sources:[{source_id:'SYN-SOURCE'}]}];
 const m={record_id:'SYNTHETIC',source_id:'SYN-SOURCE',file:'assets/media/test.png',sha256:crypto.createHash('sha256').update(bytes).digest('hex'),kind:'document-page',page:1,width:1,height:1,alt:'Synthetic only',caption:'<test>',credit:'Test',rights_statement:'Synthetic only',publication_status:'approved',transcription_status:'reviewed',transcription:'<script>test</script>'};
 validateMedia([m],rows,root);const html=renderMedia([m],'SYNTHETIC');assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));assert.ok(html.includes('Open full-size image'));
 for(const bad of [{...m,publication_status:'pending'},{...m,source_id:'UNKNOWN'},{...m,file:'../test.png'},{...m,sha256:'0'.repeat(64)},{...m,transcription_status:'not-available'}])assert.throws(()=>validateMedia([bad],rows,root));
 assert.throws(()=>validateMedia([],rows,root),'unregistered media');
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
