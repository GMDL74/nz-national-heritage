'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const fields=['record_id','source_id','file','sha256','kind','page','width','height','alt','caption','credit','rights_statement','publication_status','transcription_status','transcription'].sort();
function validateMedia(media,rows,root){
 if(!Array.isArray(media))throw Error('Invalid public media register');
 const records=new Map(rows.map(r=>[r.id,r])),files=new Set(),pages=new Set();
 for(const m of media){
  if(!m||Object.keys(m).sort().join('|')!==fields.join('|'))throw Error('Unexpected public media fields');
  const r=records.get(m.record_id);
  if(!r||!r.sources.some(s=>s.source_id===m.source_id))throw Error('Media must link to an approved record source');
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
  const ext=path.extname(actual),valid=ext==='.png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):ext==='.webp'?b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP':b[0]===255&&b[1]===216&&b[2]===255;
  if(!valid)throw Error('Media signature mismatch');
  files.add(m.file);
 }
 const dir=path.join(root,'assets','media');
 if(fs.existsSync(dir))for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(!entry.isFile()||!files.has('assets/media/'+entry.name))throw Error('Unregistered file in media directory');}
 return media;
}
function renderMedia(media,recordId){
 const entries=media.filter(m=>m.record_id===recordId).sort((a,b)=>(a.page||0)-(b.page||0)||a.file.localeCompare(b.file));
 if(!entries.length)return '';
 return '<section class="record-media"><h2>Archival images and documents</h2>'+entries.map((m,i)=>'<article class="media-item" id="media-'+(i+1)+'"><h3>'+e(m.kind==='document-page'?'Document page '+m.page:'Archival image')+'</h3><div class="media-spread"><figure><a href="../'+e(m.file)+'"><img src="../'+e(m.file)+'" width="'+m.width+'" height="'+m.height+'" alt="'+e(m.alt)+'" loading="lazy" decoding="async"></a><figcaption>'+e(m.caption)+'</figcaption><p><a href="../'+e(m.file)+'">Open full-size image</a></p><p class="record-date">'+e(m.credit)+' · '+e(m.rights_statement)+' · Source '+e(m.source_id)+'</p></figure>'+(m.kind==='document-page'?'<div class="media-transcription"><h4>Transcription</h4>'+(m.transcription_status==='reviewed'?'<p class="transcribed-text">'+e(m.transcription)+'</p>':'<p>No reviewed transcription is available. The original document remains the source.</p>')+'</div>':'')+'</div></article>').join('')+(entries.length>1?'<nav aria-label="Document and image navigation">'+entries.map((m,i)=>'<a href="#media-'+(i+1)+'">'+e(m.kind==='document-page'?'Page '+m.page:'Image '+(i+1))+'</a>').join('')+'</nav>':'')+'</section>';
}
module.exports={validateMedia,renderMedia};
