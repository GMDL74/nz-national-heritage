'use strict';
// Source-led editorial reading rooms. Preserve every generated record card verbatim.
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const covers={'lost-voices':'sixth-contingent-1901','service-memory':'merchant-navy-1940','gallantry':'hardham-1920','war-dead':'parnell-korea-memorial','lifesaving':'mount-lifesaving-2008','document-recovery':'warner-letter-1915','military-families':'warner-letter-1915','photographs':'sixth-contingent-1901','forgotten-conflicts':'korea-service-medal','antarctic':'scott-base-2006'};
function readingRooms(h,rows,cols,visuals,gallery,variants){
 const groups=cols.map(c=>({...c,count:rows.filter(r=>r.collection===c.id).length})).filter(c=>c.count);
 const byId=new Map([...visuals,...gallery.map(p=>({...p,collections:['antarctic']}))].map(p=>[p.id,p]));
 const photo=c=>{
  const p=byId.get(covers[c.id]);if(!p)return '';
  if(!p.collections.includes(c.id))throw Error('Unapproved reading-room image context: '+c.id);
  const v=variants.get(p.id);if(!v)throw Error('Missing responsive image: '+p.id);
  return '<figure class="room-photo"><a href="'+e(p.file)+'"><picture><source type="image/webp" media="(max-width: 760px)" srcset="'+e(v.file)+'"><img src="'+e(p.file)+'" width="'+p.width+'" height="'+p.height+'" alt="'+e(p.alt)+'" loading="lazy" decoding="async"></picture></a><figcaption><strong>'+e(p.title)+'</strong><p>'+e(p.caption)+'</p><span class="editorial-credit">'+e(p.credit)+'</span><a href="'+e(p.catalogue)+'">Original source</a> · <a href="'+e(p.rights_url)+'">'+e(p.rights)+'</a><p>Collection context; not necessarily evidence of the individual records below.</p></figcaption></figure>';
 };
 const sections=[...h.matchAll(/<section class="exhibit-section" aria-labelledby="exhibit-([^"]+)">([\s\S]*?)<\/section>/g)];
 if(sections.length!==groups.length)throw Error('Reading room count mismatch');
 const index='<section class="room-directory" aria-labelledby="room-directory-title"><p class="eyebrow">Choose a reading room</p><h2 id="room-directory-title">Explore '+groups.length+' historical themes</h2><p>Follow a theme, then open an individual record to examine the evidence.</p><div class="room-index">'+groups.map((c,i)=>'<a href="#exhibit-'+e(c.id)+'"><span class="room-number">'+String(i+1).padStart(2,'0')+'</span><span><strong>'+e(c.title)+'</strong><small>'+c.count+' reviewed '+(c.count===1?'record':'records')+'</small></span><span aria-hidden="true">→</span></a>').join('')+'</div></section>';
 let result=h.replace('<div class="wrap content"><section class="exhibit-section"','<div class="wrap content rooms-content">'+index+'<section class="exhibit-section"');
 result=result.replace(/<section class="exhibit-section" aria-labelledby="exhibit-([^"]+)">([\s\S]*?)<\/section>/g,(_m,id,body)=>{
  const c=groups.find(x=>x.id===id);if(!c)throw Error('Unknown room '+id);
  const cards=[...body.matchAll(/<article class="feature-record">[\s\S]*?<\/article>/g)].map(x=>x[0]);
  if(cards.length!==c.count)throw Error('Reading room record count mismatch '+id);
  const cover=photo(c),n=Math.min(3,cards.length),i=groups.indexOf(c);
  return '<section class="exhibit-section reading-room" aria-labelledby="exhibit-'+e(id)+'"><div class="room-intro'+(cover?' room-illustrated':'')+'"><div class="room-copy"><p class="eyebrow">Reading room '+String(i+1).padStart(2,'0')+' · '+c.count+' reviewed '+(c.count===1?'record':'records')+'</p><h2 id="exhibit-'+e(id)+'">'+e(c.title)+'</h2><p class="lead">'+e(c.scope)+'</p><p class="room-actions"><a class="action" href="collections/'+e(id)+'.html">Explore collection</a><a href="search.html?collection='+e(id)+'">Search these records</a><a href="timelines.html#chronology?collection='+encodeURIComponent(id)+'">Explore recorded chronology</a></p></div>'+cover+'</div><h3 class="room-subhead">Selected records</h3><div class="feature-grid room-records">'+cards.slice(0,n).join('')+'</div>'+(cards.length>n?'<details class="room-more"><summary>View all '+(cards.length-n)+' additional reviewed records</summary><div class="feature-grid room-records">'+cards.slice(n).join('')+'</div></details>':'')+'<p class="room-return"><a href="#room-directory-title">Back to reading rooms ↑</a></p></section>';
 });
 const original=[...h.matchAll(/<article class="feature-record">[\s\S]*?<\/article>/g)].map(m=>m[0]);
 const final=[...result.matchAll(/<article class="feature-record">[\s\S]*?<\/article>/g)].map(m=>m[0]);
 if(original.length!==rows.length||JSON.stringify(original)!==JSON.stringify(final))throw Error('Historical reading-room content altered');
 return result.replace(/<link rel="stylesheet" href="assets\/exhibitions.css">/g,'').replace('</head>',()=>'<link rel="stylesheet" href="assets/exhibitions.css"></head>');
}
module.exports={readingRooms};
