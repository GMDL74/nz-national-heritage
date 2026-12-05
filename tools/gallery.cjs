'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function galleryMarkup(photos){
 const e=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
 return `<section class="photo-gallery" aria-labelledby="photo-gallery-title"><h2 id="photo-gallery-title">Antarctic photographic collection</h2><p>Authentic photographs from documented repositories, supplied as historical or geographical context. They are not evidence of the specific events in the linked records.</p><div class="photo-grid">${photos.map(p=>`<figure><a href="${e(p.file)}"><img src="${e(p.file)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async" alt="${e(p.alt)}"></a><figcaption><h3>${e(p.title)}</h3><p>${e(p.caption)}</p><p class="record-date">${e(p.credit)}. ${e(p.rights)}</p><p><a href="${e(p.catalogue)}">Original catalogue and rights</a> · <a href="${e(p.original_url)}">Original image</a> · <a href="#place-${e(p.place_id)}">Related place</a></p></figcaption></figure>`).join("")}</div><p><a href="data/photograph-gallery.json" download>Download photograph provenance register (JSON)</a></p></section>`;
}
function validateGallery(items,places,root){
 if(!Array.isArray(items))throw Error('Invalid gallery');
 const seen=new Set(),keys=['id','title','date','caption','alt','credit','catalogue','rights','rights_url','place_id','file','sha256','original_sha256','width','height','original_url','derivative_note','publication_status'].sort().join('|');
 for(const p of items){
  if(!p||Object.keys(p).sort().join('|')!==keys||!/^[-a-z0-9]+$/.test(p.id)||seen.has(p.id)||p.file!=='assets/photos/'+p.id+'.jpg'||p.publication_status!=='approved'||!places.some(x=>x.id===p.place_id))throw Error('Invalid gallery entry');
  if(!['title','caption','alt','credit','rights','derivative_note'].every(k=>typeof p[k]==='string'&&p[k].trim())||!['catalogue','rights_url','original_url'].every(k=>typeof p[k]==='string'&&/^https:\/\/(?:commons\.wikimedia\.org|upload\.wikimedia\.org)\//.test(p[k]))||![p.sha256,p.original_sha256].every(s=>/^[a-f0-9]{64}$/.test(s)))throw Error('Incomplete photo provenance');
  if(![p.width,p.height].every(n=>Number.isSafeInteger(n)&&n>0&&n<=1000))throw Error('Invalid dimensions');
  const file=path.join(root,p.file),b=fs.readFileSync(file);if(!fs.lstatSync(file).isFile()||crypto.createHash('sha256').update(b).digest('hex')!==p.sha256)throw Error('Photo digest mismatch');
  // Read actual JPEG frame dimensions, not just a magic-byte signature.
  if(b[0]!==255||b[1]!==216)throw Error('Not JPEG');
  let pos=2,matched=false;while(pos+4<b.length){if(b[pos++]!==255)break;while(b[pos]===255)pos++;const marker=b[pos++];if(marker===218||marker===217)break;const len=b.readUInt16BE(pos);if(len<2||pos+len>b.length)break;if([192,193,194].includes(marker)){matched=len>=8&&b.readUInt16BE(pos+3)===p.height&&b.readUInt16BE(pos+5)===p.width;break;}pos+=len;}
  if(!matched)throw Error('JPEG frame dimension mismatch');
  seen.add(p.id);
 }
 const dir=path.join(root,'assets','photos');
 if(fs.existsSync(dir))for(const f of fs.readdirSync(dir,{withFileTypes:true}))if(!f.isFile()||!f.name.endsWith('.jpg')||!seen.has(f.name.slice(0,-4)))throw Error('Unregistered photo');
 return items;
}
module.exports={galleryMarkup,validateGallery};
