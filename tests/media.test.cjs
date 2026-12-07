'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {validateMedia,renderMedia,imageDimensions}=require('../tools/media.cjs');
test('empty register permits no generated historical images',()=>{assert.equal(renderMedia([],'TEST'),'');assert.deepEqual(validateMedia([],[],fs.mkdtempSync(path.join(os.tmpdir(),'heritage-empty-'))),[]);});
test('synthetic media gate and escaping; fixture never enters public data',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'heritage-test-'));
 try{
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGMU0bBhYGBgYmBgQFAACRQAfu5gI6IAAAAASUVORK5CYII=','base64');
 fs.mkdirSync(path.join(root,'assets','media'),{recursive:true});fs.writeFileSync(path.join(root,'assets','media','test.png'),bytes);
 const rows=[{id:'SYNTHETIC',sources:[{source_id:'SYN-SOURCE'}]}];
 const m={record_id:'SYNTHETIC',source_id:'SYN-SOURCE',file:'assets/media/test.png',sha256:crypto.createHash('sha256').update(bytes).digest('hex'),kind:'document-page',page:1,width:2,height:3,alt:'Synthetic only',caption:'<test>',credit:'Test',rights_statement:'Synthetic only',publication_status:'approved',transcription_status:'reviewed',transcription:'<script>test</script>'};
 validateMedia([m],rows,root);const html=renderMedia([m],'SYNTHETIC');assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));assert.ok(html.includes('Open full-size image'));
 for(const bad of [{...m,width:3},{...m,height:2},{...m,publication_status:'pending'},{...m,source_id:'UNKNOWN'},{...m,file:'../test.png'},{...m,sha256:'0'.repeat(64)},{...m,transcription_status:'not-available'}])assert.throws(()=>validateMedia([bad],rows,root));
 assert.throws(()=>validateMedia([],rows,root),'unregistered media');
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

// Real synthetic 2x3 solid-colour images, not archival material.
test('image header dimensions and malformed inputs',()=>{
 const fixtures=[['.png','iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGMU0bBhYGBgYmBgQFAACRQAfu5gI6IAAAAASUVORK5CYII='],['.jpeg','/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAADAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDyOiiiuw5D/9k='],['.webp','UklGRjAAAABXRUJQVlA4ICQAAABQAQCdASoCAAMAAUAmJQBOgCgAAP76id+R2EN2HLri5shvAAA=']];
 for(const [ext,encoded] of fixtures){
  const bytes=Buffer.from(encoded,'base64');
  assert.deepEqual(imageDimensions(bytes,ext),[2,3]);
  assert.throws(()=>imageDimensions(bytes.subarray(0,8),ext));
  assert.throws(()=>imageDimensions(Buffer.alloc(32),ext));
 }
 assert.throws(()=>imageDimensions(Buffer.from(fixtures[0][1],'base64'),'.webp'));
 const corrupt=Buffer.from(fixtures[2][1],'base64');corrupt.writeUInt32LE(9999,16);
 assert.throws(()=>imageDimensions(corrupt,'.webp'));
 // Minimal structural VP8L and VP8X headers exercise supported variants;
 // neither is a claim of full pixel decode validity.
 const lossless=Buffer.alloc(26);lossless.write('RIFF');lossless.writeUInt32LE(18,4);lossless.write('WEBPVP8L',8);lossless.writeUInt32LE(5,16);lossless[20]=0x2f;lossless.writeUInt32LE(1+(2<<14),21);
 assert.deepEqual(imageDimensions(lossless,'.webp'),[2,3]);
 const extended=Buffer.alloc(30);extended.write('RIFF');extended.writeUInt32LE(22,4);extended.write('WEBPVP8X',8);extended.writeUInt32LE(10,16);extended.writeUIntLE(1,24,3);extended.writeUIntLE(2,27,3);
 assert.deepEqual(imageDimensions(extended,'.webp'),[2,3]);
});

test('visual reference links retain the public gallery and stable provenance anchor',()=>{
 const {galleryReference}=require('../assets/browse.js');
 const url='https://gmdl74.github.io/nz-national-heritage/visual-archive.html?unrelated=private#old';
 assert.equal(galleryReference(url,'visual-sixth-contingent-1901'),'https://gmdl74.github.io/nz-national-heritage/visual-archive.html#visual-sixth-contingent-1901');
 assert.equal(galleryReference('http://127.0.0.1:8000/nz-national-heritage/visual-archive.html','visual-test'),'http://127.0.0.1:8000/nz-national-heritage/visual-archive.html#visual-test');
 for(const id of ['','other','visual-<script>','visual-test#extra',null])assert.equal(galleryReference(url,id),'');
 for(const href of ['javascript:alert(1)','https://user:password@example.invalid/visual-archive.html','https://example.invalid/records/test.html'])assert.equal(galleryReference(href,'visual-test'),'');
});
test('late preview completion cannot overwrite newer selection or closed viewer',()=>{
 const {imageLoadTracker}=require('../assets/browse.js'),track=imageLoadTracker();
 const a=track.begin();assert.equal(track.current(a),true);
 const b=track.begin();assert.equal(track.current(a),false);assert.equal(track.current(b),true);
 track.cancel();assert.equal(track.current(b),false);
 assert.equal(track.current(track.begin()),true);
});
