'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const e=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
function validateEditorial(items,rows,cols,root){
 const keys=['id','title','date','caption','alt','credit','catalogue','rights','rights_url','collections','records','kind','file','original_url','original_sha256','sha256','width','height','derivative_note','publication_status'].sort().join('|'),ids=new Set(),rids=new Map(rows.map(r=>[r.id,r.collection])),cids=new Set(cols.map(c=>c.id));
 if(!Array.isArray(items))throw Error('Invalid editorial register');
 for(const p of items){
  if(!p||Object.keys(p).sort().join('|')!==keys||!/^[a-z0-9-]+$/.test(p.id)||ids.has(p.id)||p.file!=='assets/editorial/'+p.id+'.jpg'||p.publication_status!=='approved'||!['archival photograph','archival artwork','archival document','museum object photograph','contextual memorial photograph'].includes(p.kind))throw Error('Invalid editorial visual');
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
function validateResponsive(items,photos,root){
 const photoMap=new Map(photos.map(p=>[p.id,p])),seen=new Set();
 if(!Array.isArray(items)||items.length!==photoMap.size)throw Error('Responsive register coverage mismatch');
 for(const p of items){
  const src=photoMap.get(p.id);
  if(!src||seen.has(p.id)||p.file!=='assets/responsive/'+p.id+'.webp'||p.source_sha256!==src.sha256||!/^[a-f0-9]{64}$/.test(p.sha256)||!p.derivative_note)throw Error('Responsive provenance mismatch');
  if(![p.width,p.height].every(n=>Number.isSafeInteger(n)&&n>0&&n<=640)||Math.abs(p.width/p.height-src.width/src.height)>0.015)throw Error('Responsive dimension mismatch');
  const loc=path.join(root,p.file),b=fs.readFileSync(loc);
  if(!fs.lstatSync(loc).isFile()||b.length!==p.bytes||crypto.createHash('sha256').update(b).digest('hex')!==p.sha256||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP')throw Error('Invalid responsive file');
  seen.add(p.id);
 }
 const dir=path.join(root,'assets','responsive');
 for(const f of fs.readdirSync(dir,{withFileTypes:true}))if(!f.isFile()||!f.name.endsWith('.webp')||!seen.has(f.name.slice(0,-5)))throw Error('Unregistered responsive asset');
 return new Map(items.map(p=>[p.id,p]));
}
const begin='<!-- BEGIN EDITORIAL VISUAL -->',end='<!-- END EDITORIAL VISUAL -->';
function strip(h){return h.replace(/<!-- BEGIN EDITORIAL VISUAL -->[\s\S]*?<!-- END EDITORIAL VISUAL -->/g,'');}
function figure(p,prefix,mode='standard'){
 const hero=mode==='hero',short=mode==='card',full=mode==='gallery',cls='editorial-figure '+(p.height>p.width?'editorial-portrait ':'')+'editorial-'+mode;
 return begin+'<figure class="'+cls+'"'+(full?' id="visual-'+e(p.id)+'"':'')+'><a href="'+prefix+e(p.file)+'"><picture><source type="image/webp" media="(max-width: 760px)" srcset="'+prefix+e(p.responsive.file)+'"><img src="'+prefix+e(p.file)+'" width="'+p.width+'" height="'+p.height+'" alt="'+e(p.alt)+'" '+(hero?'loading="eager" fetchpriority="high"':'loading="lazy"')+' decoding="async"></picture></a><figcaption><strong>'+e(p.title)+'</strong>'+(short?'':'<p>'+e(p.caption)+'</p>')+'<span class="editorial-credit">'+e(p.credit)+'</span> <a href="'+e(p.catalogue)+'">Source</a> · <a href="'+e(p.rights_url)+'">'+e(p.rights)+'</a>'+(full?'<p><a href="'+e(p.original_url)+'">Original image file</a> · '+e(p.derivative_note)+'</p>':'')+'</figcaption></figure>'+end;
}
// Contextual collection cards use already-registered visuals and explicit limits.
function contextualCard(p,prefix,note,link){
 let h=figure(p,prefix,'card').replace('editorial-figure editorial-portrait editorial-card','editorial-figure editorial-card editorial-portrait');
 if(p.height===p.width)h=h.replace('class="editorial-figure editorial-card"','class="editorial-figure editorial-card editorial-portrait"');
 const caption='<strong>'+e(p.title)+'</strong>';
 if(!h.includes(caption)||!h.includes('</figcaption>'))throw Error('Missing contextual visual caption');
 return h.replace(caption,()=>caption+'<p>'+e(p.caption)+'</p>').replace('</figcaption>',()=>'<p>'+e(note)+(link?' <a href="'+e(link[0])+'">'+e(link[1])+'</a>.':'')+'</p></figcaption>');
}
function insert(h,marker,content){if(!h.includes(marker))throw Error('Missing visual placement '+marker);return h.replace(marker,()=>content+marker);}
function editorialOutputs(outputs,items,gallery,rows,cols,paths,release,read,variants){
 const all=[...items,...gallery.map(p=>({...p,collections:['antarctic'],records:[],kind:'archival photograph'}))].map(p=>({...p,responsive:variants.get(p.id)})),byId=new Map(all.map(p=>[p.id,p]));
 const hero=byId.get('sixth-contingent-1901'),cover={gallantry:'hardham-1920',antarctic:'scott-base-2006','lost-voices':'sixth-contingent-1901','service-memory':'merchant-navy-1940',photographs:'sixth-contingent-1901','document-recovery':'warner-letter-1915','military-families':'warner-letter-1915',education:'warner-letter-1915','forgotten-conflicts':'korea-service-medal','war-dead':'parnell-korea-memorial',lifesaving:'mount-lifesaving-2008'};
 const get=p=>strip(outputs[p]??read(p));
 let h=get('index.html');
 h=h.replace('<aside class="hero-aside">',()=>'<aside class="hero-aside">'+figure(hero,'','hero'));
 for(const [id,pid] of Object.entries(cover)){const pic=byId.get(id==='lost-voices'?'warner-letter-1915':pid);
 h=h.replace(/<article class="collection">[\s\S]*?<\/article>/g,a=>a.includes('href="collections/'+id+'.html"')?a.replace('<article class="collection">',()=>'<article class="collection">'+figure(pic,'','card')):a);}
 h=insert(h,'<p><a class="editorial-link" href="exhibitions.html">',begin+'<p class="visual-directory-link"><a href="visual-archive.html">Explore the visual archive</a> — authentic photographs and artwork, with original sources.</p>'+end);
 outputs['index.html']=h;
 h=get('collections.html');
 const waiuku='https://commons.wikimedia.org/wiki/File:Rolls_of_honour,_Waiuku_War_Memorial.jpg',remembrance='https://gg.govt.nz/image-galleries/anzac-day-national-service-2024';
 const contextual={
  'lost-voices':['warner-letter-1915','An original example of personal correspondence; explore the archive’s other letters and diaries.',null],
  'record-restoration':['parnell-korea-memorial','Contextual memorial photograph, not evidence of the Waiuku or other reviewed amendments.',[waiuku,'View the Waiuku rolls photograph at its external source']],
  education:['cumming-british-war-medal','Use the inscription and museum catalogue to practise comparing a material object with documentary evidence.',['https://commons.wikimedia.org/wiki/File:19th_century_classroom,_Auckland_-_0785.jpg','View a 2006 photograph of a historical classroom at its external source']],
  'oral-history':['korea-service-medal','Context for Korean War recollections; this medal is not linked to an interviewee.',[remembrance,'View the official 2024 national remembrance photo gallery']]
 };
 for(const [id,pid] of Object.entries({...cover,'record-restoration':'parnell-korea-memorial','oral-history':'korea-service-medal'}))h=h.replace(/<article class="collection">[\s\S]*?<\/article>/g,a=>a.includes('href="collections/'+id+'.html"')?a.replace('<article class="collection">',()=>'<article class="collection">'+(contextual[id]?contextualCard(byId.get(contextual[id][0]),'',contextual[id][1],contextual[id][2]):figure(byId.get(pid),'','card'))):a);
 outputs['collections.html']=h;
 for(const [id,pid] of Object.entries(cover)){
  const f='collections/'+id+'.html';h=get(f);
  const extras=id==='antarctic'?figure(byId.get('cape-hallett-northwind-arneb'),'../','standard'):id==='forgotten-conflicts'?figure(byId.get('parnell-korea-memorial'),'../','standard'):id==='lost-voices'?figure(byId.get('warner-letter-1915'),'../','standard'):'';
  h=insert(h,'<!-- BEGIN GENERATED COLLECTION RECORDS -->',figure(byId.get(pid),'../','banner')+extras);outputs[f]=h;
 }
 // Source-led features for the two collections without suitable inspected imagery.
 const evidenceSets={
  'record-restoration':{heading:'Follow a documented correction',note:'The museum’s announcement identifies a planned memorial change; it does not by itself establish which amendment applied. No new correction or institutional acceptance is claimed.',ids:['PR015-010']},
  'oral-history':{heading:'Discover recorded recollections',note:'These are links to published interview descriptions and original host pages. The archive does not reproduce the recordings or claim new consent or transcription.',ids:['PR029-006','PR029-007']}
 };
 for(const [id,s] of Object.entries(evidenceSets)){
  const f='collections/'+id+'.html',rs=s.ids.map(x=>rows.find(r=>r.id===x&&r.collection===id));
  if(rs.some(r=>!r))throw Error('Missing source-led record '+id);
  const cards=rs.map(r=>'<article class="source-feature"><p class="eyebrow">'+e(r.date_type)+' · '+e(r.date)+'</p><h3><a href="../records/'+e(paths[r.id])+'.html">'+e(r.title)+'</a></h3><p>'+e(r.summary)+'</p><p><a href="'+e(r.sources[0].url)+'">Original institutional source</a> · <a href="../records/'+e(paths[r.id])+'.html">Evidence and verification scope</a></p></article>').join('');
  const visual=id==='record-restoration'?contextualCard(byId.get('parnell-korea-memorial'),'../','This is contextual imagery of remembrance, not evidence of a particular corrected inscription.',[waiuku,'View the Waiuku rolls photograph at its external source']):contextualCard(byId.get('korea-service-medal'),'../','This object illustrates the Korean War context; it is not linked to the individuals interviewed on this page.',[remembrance,'Official national remembrance photo gallery (external)']);
  outputs[f]=insert(get(f),'<!-- BEGIN GENERATED COLLECTION RECORDS -->',begin+visual.slice(begin.length,-end.length)+'<section class="source-led-feature"><p class="eyebrow">Source-led feature</p><h2>'+e(s.heading)+'</h2><p>'+e(s.note)+'</p><div class="source-feature-grid">'+cards+'</div></section>'+end);
 }
 const guides='guides/lost-voices-south-african-war.html';h=get(guides);outputs[guides]=insert(h,'<h2>Source-linked examples</h2>',figure(hero,'../','banner'));
 for(const r of rows){
  const p=all.find(x=>x.records.includes(r.id));if(!p)continue;
  const f='records/'+paths[r.id]+'.html';h=get(f);outputs[f]=insert(h,'<section><h2>Evidence and sources</h2>',figure(p,'../','record'));
 }
 // Keep contextual photographs separate from primary record evidence.
 const visualIndex='<nav class="visual-index" aria-label="Visual archive contents"><h2>Explore the images</h2><ul>'+all.map(p=>'<li><a href="#visual-'+e(p.id)+'">'+e(p.title)+'</a></li>').join('')+'</ul></nav>';
 const related=(p)=>'<p class="visual-collection-links">Explore '+p.collections.map(id=>'<a href="collections/'+e(id)+'.html">'+e(cols.find(c=>c.id===id).title)+'</a>').join(' · ')+'</p>';
 const shell=outputs['maps.html'];outputs['visual-archive.html']=shell.replace(/<script src="assets\/discovery-filter.js" defer><\/script>/g,'').replace(/<title>[\s\S]*?<\/title>/,()=>'<title>Visual archive | New Zealand National Heritage</title>').replace(/<meta name="description" content="[^"]*">/,()=>'<meta name="description" content="Attributed archival photographs and artwork with source and reuse information.">').replace(/<link rel="canonical" href="[^"]*">/,()=>'<link rel="canonical" href="'+release.site_url+'visual-archive.html">').replace(/<main id="main" tabindex="-1">[\s\S]*?<\/main>/,()=>'<main id="main" tabindex="-1"><section class="wrap content"><p class="eyebrow">The visual archive</p><h1>History in photographs and artwork</h1><p class="lead">Explore authentic, source-attributed images from the archive’s research themes.</p><p>These illustrations retain item-specific rights and provenance. They are not automatically evidence of the events or people in other records. Open any image to inspect the local reproduction or follow the original catalogue.</p>'+visualIndex+'<div class="editorial-gallery">'+all.map(p=>figure(p,'','gallery').replace('</figcaption>',()=>related(p)+'</figcaption>')).join('')+'</div><p><a href="data/editorial-visuals.json">Editorial visual register</a> · <a href="data/responsive-visuals.json">Responsive derivatives</a> · <a href="data/photograph-gallery.json">Antarctic visual register</a> · <a href="rights.html">Rights and privacy</a></p></section></main>');
}
module.exports={validateEditorial,validateResponsive,editorialOutputs};
