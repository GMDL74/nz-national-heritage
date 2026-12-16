'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
// Explicit, separately reviewed supplemental photographic sources. These do not alter the formal record evidence count.
const supplementalPhotoSources=Object.freeze({
  "UPHAM-PHOTO-E6066": {
    "record_id": "PR013-GB-007",
    "file": "assets/media/upham-iwm-e6066.jpg",
    "sha256": "ad019b4dcde11a343b00612e00bb97ec1b8c9a853bcdc9cd668ed96f5404c60e",
    "url": "https://commons.wikimedia.org/wiki/File:Charles_Upham_IWM_E_6066.jpg"
  },
  "UPHAM-PHOTO-DA02149F": {
    "record_id": "PR013-GB-007",
    "file": "assets/media/upham-kippenberger-1941.jpg",
    "sha256": "1ff274792dbe9b6546f9aa3a3034a397b34d7e50b40cfe530786f5666b27c6d4",
    "url": "https://natlib.govt.nz/records/22720916"
  },
  "UPHAM-PHOTO-DA02165": {
    "record_id": "PR013-GB-007",
    "file": "assets/media/upham-auchinleck-1941.jpg",
    "sha256": "364b714e20355b7b57bcaa25c0e0bcf358c79eb86363a77b8ecde6af06498f38",
    "url": "https://natlib.govt.nz/records/23122909"
  },
  "UPHAM-PHOTO-DA02108": {
    "record_id": "PR013-GB-007",
    "file": "assets/media/upham-platoon-1941.jpg",
    "sha256": "93a9501df7a9bdd8e5adf20fe15d5740f41169fa3e4cf6c544714a0a11630459",
    "url": "https://natlib.govt.nz/records/22578494"
  },
  "UPHAM-PHOTO-DA06981": {
    "record_id": "PR013-GB-007",
    "file": "assets/media/upham-battledress-1941.jpg",
    "sha256": "2ea683bc82467ace0c80cc3288f714073557f8394d168fef86a421f20f2465f2",
    "url": "https://natlib.govt.nz/records/22594286"
  }
});
const fields=['record_id','source_id','file','sha256','kind','page','width','height','alt','caption','credit','rights_statement','publication_status','transcription_status','transcription'].sort();
// Read declared image dimensions from bounded container/frame headers.
// This is structural validation, not full pixel decoding or rights review.
function imageDimensions(b,ext){
 if(ext==='.png'){
  const sig=Buffer.from([137,80,78,71,13,10,26,10]);
  if(b.length<33||!b.subarray(0,8).equals(sig)||b.readUInt32BE(8)!==13||b.toString('ascii',12,16)!=='IHDR')throw Error('Invalid PNG header');
  return [b.readUInt32BE(16),b.readUInt32BE(20)];
 }
 if(ext==='.jpg'||ext==='.jpeg'){
  if(b.length<4||b[0]!==255||b[1]!==216)throw Error('Invalid JPEG header');
  const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
  let pos=2;
  while(pos<b.length){
   if(b[pos++]!==255)break;
   while(pos<b.length&&b[pos]===255)pos++;
   const marker=b[pos++];
   if(marker===0xda||marker===0xd9||marker===0||marker===0xd8)break;
   if(marker===1||(marker>=0xd0&&marker<=0xd7))continue;
   if(pos+2>b.length)break;
   const len=b.readUInt16BE(pos);
   if(len<2||pos+len>b.length)break;
   if(sof.has(marker)){
    if(len<8||!b[pos+7]||len!==8+3*b[pos+7])break;
    return [b.readUInt16BE(pos+5),b.readUInt16BE(pos+3)];
   }
   pos+=len;
  }
  throw Error('Missing or invalid JPEG frame');
 }
 if(ext==='.webp'){
  if(b.length<20||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP'||b.readUInt32LE(4)+8!==b.length)throw Error('Invalid WebP container');
  const kind=b.toString('ascii',12,16),size=b.readUInt32LE(16),p=20;
  if(p+size+(size%2)>b.length)throw Error('Truncated WebP chunk');
  if(kind==='VP8X'&&size===10)return [1+b.readUIntLE(p+4,3),1+b.readUIntLE(p+7,3)];
  if(kind==='VP8L'&&size>=5&&b[p]===0x2f){
   const bits=b.readUInt32LE(p+1);
   if((bits>>>29)!==0)throw Error('Invalid WebP lossless version');
   return [1+(bits&0x3fff),1+((bits>>>14)&0x3fff)];
  }
  if(kind==='VP8 '&&size>=10&&(b[p]&1)===0&&b[p+3]===0x9d&&b[p+4]===1&&b[p+5]===0x2a)
   return [b.readUInt16LE(p+6)&0x3fff,b.readUInt16LE(p+8)&0x3fff];
  throw Error('Invalid WebP image header');
 }
 throw Error('Unsupported media format');
}
function validateMedia(media,rows,root){
 if(!Array.isArray(media))throw Error('Invalid public media register');
 const records=new Map(rows.map(r=>[r.id,r])),files=new Set(),pages=new Set();
 for(const m of media){
  if(!m||Object.keys(m).sort().join('|')!==fields.join('|'))throw Error('Unexpected public media fields');
  const r=records.get(m.record_id);
  const supplemental=supplementalPhotoSources[m.source_id];
  const linkedSupplemental=!!supplemental&&supplemental.record_id===m.record_id&&supplemental.file===m.file&&supplemental.sha256===m.sha256&&m.kind==='archival-image';
  if(!r||(!r.sources.some(s=>s.source_id===m.source_id)&&!linkedSupplemental))throw Error('Media must link to an approved record source');
  if(m.publication_status!=='approved'||!['archival-image','document-page'].includes(m.kind))throw Error('Unapproved media');
  if(!['file','sha256','alt','caption','credit','rights_statement'].every(k=>typeof m[k]==='string'&&m[k].trim()))throw Error('Missing public rights or accessibility metadata');
  if(!/^assets\/media\/[a-z0-9][a-z0-9-]*\.(jpg|jpeg|png|webp)$/.test(m.file)||files.has(m.file)||!/^[a-f0-9]{64}$/.test(m.sha256))throw Error('Invalid media path or digest');
  if(![m.width,m.height].every(x=>Number.isSafeInteger(x)&&x>0&&x<=20000))throw Error('Invalid media dimensions');
  if(m.kind==='document-page'){
   if(!Number.isSafeInteger(m.page)||m.page<1)throw Error('Missing page number');
   const key=m.record_id+':'+m.page;if(pages.has(key))throw Error('Duplicate document page');pages.add(key);
  }else if(m.page!==null)throw Error('Non-document media cannot have page number');
  if(!['reviewed','not-available'].includes(m.transcription_status)||typeof m.transcription!=='string'||(m.transcription_status==='reviewed'?!m.transcription.trim():m.transcription!==''))throw Error('Unreviewed or inconsistent transcription');
  if(m.kind!=='document-page'&&m.transcription_status!=='not-available')throw Error('Transcription belongs to a document page');
  const actual=path.join(root,m.file);
  if(!fs.existsSync(actual)||!fs.lstatSync(actual).isFile()||fs.lstatSync(actual).isSymbolicLink())throw Error('Missing or unsafe media file');
  const b=fs.readFileSync(actual);
  if(crypto.createHash('sha256').update(b).digest('hex')!==m.sha256)throw Error('Media digest mismatch');
  const [width,height]=imageDimensions(b,path.extname(actual));
  if(width!==m.width||height!==m.height)throw Error('Media dimensions mismatch');
  files.add(m.file);
 }
 const dir=path.join(root,'assets','media');
 if(fs.existsSync(dir))for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(!entry.isFile()||!files.has('assets/media/'+entry.name))throw Error('Unregistered file in media directory');}
 return media;
}
function renderMedia(media,recordId){
 const entries=media.filter(m=>m.record_id===recordId).sort((a,b)=>(a.page||0)-(b.page||0)||a.file.localeCompare(b.file));
 if(!entries.length)return '';
 return '<section class="record-media"'+(recordId==='PR013-GB-007'?' id="upham-local-images"':'')+'><h2>Archival images and documents</h2>'+entries.map((m,i)=>'<article class="media-item" id="media-'+(i+1)+'"><h3>'+e(m.kind==='document-page'?'Document page '+m.page:'Archival image')+'</h3><div class="media-spread"><figure><a href="../'+e(m.file)+'"><img src="../'+e(m.file)+'" width="'+m.width+'" height="'+m.height+'" alt="'+e(m.alt)+'" loading="lazy" decoding="async"></a><figcaption>'+e(m.caption)+'</figcaption><p><a href="../'+e(m.file)+'">Open full-size image</a></p><p class="record-date">'+e(m.credit)+' · '+e(m.rights_statement)+' · Source '+(supplementalPhotoSources[m.source_id]?'<a href="'+e(supplementalPhotoSources[m.source_id].url)+'">'+e(m.source_id)+'</a>':e(m.source_id))+'</p></figure>'+(m.kind==='document-page'?'<div class="media-transcription"><h4>Transcription</h4>'+(m.transcription_status==='reviewed'?'<p class="transcribed-text">'+e(m.transcription)+'</p>':'<p>No reviewed transcription is available. The original document remains the source.</p>')+'</div>':'')+'</div></article>').join('')+(entries.length>1?'<nav aria-label="Document and image navigation">'+entries.map((m,i)=>'<a href="#media-'+(i+1)+'">'+e(m.kind==='document-page'?'Page '+m.page:'Image '+(i+1))+'</a>').join('')+'</nav>':'')+'</section>';
}
module.exports={validateMedia,renderMedia,imageDimensions};
