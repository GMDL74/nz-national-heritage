'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const e=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
function validateEditorial(items,rows,cols,root){
 const keys=['id','title','date','caption','alt','credit','catalogue','rights','rights_url','collections','records','kind','file','original_url','original_sha256','sha256','width','height','derivative_note','publication_status'].sort().join('|'),ids=new Set(),rids=new Map(rows.map(r=>[r.id,r.collection])),cids=new Set(cols.map(c=>c.id));
 if(!Array.isArray(items))throw Error('Invalid editorial register');
 for(const p of items){
  if(!p||Object.keys(p).sort().join('|')!==keys||!/^[a-z0-9-]+$/.test(p.id)||ids.has(p.id)||p.file!=='assets/editorial/'+p.id+'.jpg'||p.publication_status!=='approved'||!['archival photograph','archival artwork'].includes(p.kind))throw Error('Invalid editorial visual');
  if(!['title','caption','alt','credit','rights','derivative_note','date'].every(k=>typeof p[k]==='string'&&p[k].trim())||!['catalogue','rights_url','original_url'].every(k=>typeof p[k]==='string'&&/^https:\/\/(?:commons\.wikimedia\.org|upload\.wikimedia\.org|creativecommons\.org)\//.test(p[k]))||![p.sha256,p.original_sha256].every(x=>/^[a-f0-9]{64}$/.test(x)))throw Error('Missing provenance');
  if(!Array.isArray(p.collections)||!p.collections.length||!p.collections.every(x=>cids.has(x))||!Array.isArray(p.records)||!p.records.every(x=>p.collections.includes(rids.get(x))))throw Error('Ungrounded editorial placement');
  if(![p.width,p.height].every(n=>Number.isSafeInteger(n)&&n>0&&n<=1200))throw Error('Invalid visual size');
  const loc=path.join(root,p.file),b=fs.readFileSync(loc);
  if(!fs.lstatSync(loc).isFile()||crypto.createHash('sha256').update(b).digest('hex')!==p.sha256||b[0]!==255||b[1]!==216)throw Error('Editorial bytes mismatch');
  let pos=2,matched=false;while(pos+4<b.length){if(b[pos++]!==255)break;while(b[pos]===255)pos++;const marker=b[pos++];if(marker===218||marker===217)break;const len=b.readUInt16BE(pos);if(len<2||pos+len>b.length)break;if([192,193,194].includes(marker)){matched=len>=8&&b.readUInt16BE(pos+3)===p.height&&b.readUInt16BE(pos+5)===p.width;break;}pos+=len;}
  if(!matched)throw Error('Editorial JPEG dimensions mismatch');ids.add(p.id);
 }
 const dir=path.join(root,'assets','editorial');if(fs.existsSync(dir))for(const f of fs.readdirSync(dir,{withFileTypes:true}))if(!f.isFile()||!f.name.endsWith('.jpg')||!ids.has(f.name.slice(0,-4)))throw Error('Unregistered editorial asset');
 return items;
}
const begin='<!-- BEGIN EDITORIAL VISUAL -->',end='<!-- END EDITORIAL VISUAL -->';
function strip(h){return h.replace(/<!-- BEGIN EDITORIAL VISUAL -->[\s\S]*?<!-- END EDITORIAL VISUAL -->/g,'');}
function figure(p,prefix,mode='standard'){
 const hero=mode==='hero',short=mode==='card',full=mode==='gallery',cls='editorial-figure '+(p.height>p.width?'editorial-portrait ':'')+'editorial-'+mode;
 return begin+'<figure class="'+cls+'"><a href="'+prefix+e(p.file)+'"><img src="'+prefix+e(p.file)+'" width="'+p.width+'" height="'+p.height+'" alt="'+e(p.alt)+'" '+(hero?'fetchpriority="high"':'loading="lazy"')+' decoding="async"></a><figcaption><strong>'+e(p.title)+'</strong>'+(short?'':'<p>'+e(p.caption)+'</p>')+'<span class="editorial-credit">'+e(p.credit)+'</span> <a href="'+e(p.catalogue)+'">Source</a> · <a href="'+e(p.rights_url)+'">'+e(p.rights)+'</a>'+(full?'<p><a href="'+e(p.original_url)+'">Original image file</a> · '+e(p.derivative_note)+'</p>':'')+'</figcaption></figure>'+end;
}
function insert(h,marker,content){if(!h.includes(marker))throw Error('Missing visual placement '+marker);return h.replace(marker,()=>content+marker);}
function editorialOutputs(outputs,items,gallery,rows,cols,paths,release,read){
 const all=[...items,...gallery.map(p=>({...p,collections:['antarctic'],records:[],kind:'archival photograph'}))],byId=new Map(all.map(p=>[p.id,p]));
 const hero=byId.get('sixth-contingent-1901'),cover={gallantry:'hardham-1920',antarctic:'scott-base-2006','lost-voices':'sixth-contingent-1901','service-memory':'merchant-navy-1940',photographs:'sixth-contingent-1901'};
 const get=p=>strip(outputs[p]??read(p));
 let h=get('index.html');
 h=h.replace('<aside class="hero-aside">',()=>'<aside class="hero-aside">'+figure(hero,'','hero'));
 for(const [id,pid] of Object.entries(cover)){const pic=byId.get(pid);
 h=h.replace(/<article class="collection">[\s\S]*?<\/article>/g,a=>a.includes('href="collections/'+id+'.html"')?a.replace('<article class="collection">',()=>'<article class="collection">'+figure(pic,'','card')):a);}
 h=insert(h,'<p><a class="editorial-link" href="exhibitions.html">',begin+'<p class="visual-directory-link"><a href="visual-archive.html">Explore the visual archive</a> — authentic photographs and artwork, with original sources.</p>'+end);
 outputs['index.html']=h;
 h=get('collections.html');
 for(const [id,pid] of Object.entries(cover))h=h.replace(/<article class="collection">[\s\S]*?<\/article>/g,a=>a.includes('href="collections/'+id+'.html"')?a.replace('<article class="collection">',()=>'<article class="collection">'+figure(byId.get(pid),'','card')):a);
 outputs['collections.html']=h;
 for(const [id,pid] of Object.entries(cover)){
  const f='collections/'+id+'.html';h=get(f);
  const extras=id==='antarctic'?figure(byId.get('cape-hallett-northwind-arneb'),'../','standard'):'';
  h=insert(h,'<!-- BEGIN GENERATED COLLECTION RECORDS -->',figure(byId.get(pid),'../','banner')+extras);outputs[f]=h;
 }
 const guides='guides/lost-voices-south-african-war.html';h=get(guides);outputs[guides]=insert(h,'<h2>Source-linked examples</h2>',figure(hero,'../','banner'));
 for(const r of rows){
  const p=items.find(x=>x.records.includes(r.id));if(!p)continue;
  const f='records/'+paths[r.id]+'.html';h=get(f);outputs[f]=insert(h,'<section><h2>Evidence and sources</h2>',figure(p,'../','record'));
 }
 // Keep contextual photographs separate from primary record evidence.
 const shell=outputs['maps.html'];outputs['visual-archive.html']=shell.replace(/<script src="assets\/discovery-filter.js" defer><\/script>/g,'').replace(/<title>[\s\S]*?<\/title>/,()=>'<title>Visual archive | New Zealand National Heritage</title>').replace(/<meta name="description" content="[^"]*">/,()=>'<meta name="description" content="Attributed archival photographs and artwork with source and reuse information.">').replace(/<link rel="canonical" href="[^"]*">/,()=>'<link rel="canonical" href="'+release.site_url+'visual-archive.html">').replace(/<main id="main" tabindex="-1">[\s\S]*?<\/main>/,()=>'<main id="main" tabindex="-1"><section class="wrap content"><p class="eyebrow">The visual archive</p><h1>History in photographs and artwork</h1><p class="lead">Explore authentic, source-attributed images from the archive’s research themes.</p><p>These illustrations retain item-specific rights and provenance. They are not automatically evidence of the events or people in other records. Open any image to inspect the local reproduction or follow the original catalogue.</p><div class="editorial-gallery">'+all.map(p=>figure(p,'','gallery')).join('')+'</div><p><a href="data/editorial-visuals.json">Editorial visual register</a> · <a href="data/photograph-gallery.json">Antarctic visual register</a> · <a href="rights.html">Rights and privacy</a></p></section></main>');
}
module.exports={validateEditorial,editorialOutputs};
