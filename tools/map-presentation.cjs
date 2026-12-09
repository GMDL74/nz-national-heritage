'use strict';
// Geographical presentation only. Coordinates and mention evidence remain authoritative in the reviewed place register.
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function mapPresentation(h,places){
 const approved=places.filter(p=>p.coordinate&&p.coordinate.publication_status==='approved');
 const byId=new Map(places.map(p=>[p.id,p]));
 const entries=[...h.matchAll(/<article class="feature-record" id="place-([^"]+)">[\s\S]*?<\/article>/g)];
 if(entries.length!==places.length||entries.some(m=>!byId.has(m[1])))throw Error('Place card mismatch');
 const stats='<div class="geo-summary"><div><strong>'+places.length+'</strong><span>Indexed place names</span></div><div><strong>'+approved.length+'</strong><span>Reviewed reference points</span></div><div><strong>'+(places.length-approved.length)+'</strong><span>Places without reviewed coordinates</span></div></div>';
 const directory='<section class="geo-directory" aria-labelledby="geo-directory-title"><h2 id="geo-directory-title">Explore place evidence</h2><p>Open a place to examine its original source references. Only approved coordinate references appear on the diagrams.</p><nav class="geo-index" aria-label="Jump to place evidence">'+places.map(p=>'<a href="#place-'+e(p.id)+'"><strong>'+e(p.label)+'</strong><span>'+p.mentions.length+' linked '+(p.mentions.length===1?'record':'records')+' · '+(p.coordinate?'Reviewed coordinates':'Not plotted')+'</span></a>').join('')+'</nav></section>';
 const map=/<section class="coordinate-view">[\s\S]*?<\/section>(?=<section class="notice">)/;
 if(approved.length&&!map.test(h))throw Error('Missing map diagrams');
 if(map.test(h)){
 h=h.replace(map,block=>{
 const polar=block.match(/<section class="polar-view">[\s\S]*?<\/section>/)?.[0]||'';
 const world=block.match(/<h3>World coordinate grid<\/h3><svg[\s\S]*?<\/svg>/)?.[0];
 if(!world)throw Error('Missing world diagram');
 let next=block.replace('<section class="coordinate-view">','<section class="coordinate-view geo-atlas" aria-label="Geographical reference diagrams">');
 if(polar)next=next.replace(polar,()=>'<div class="geo-diagrams">'+polar);
 next=next.replace(world,()=> (polar?'':'<div class="geo-diagrams">')+'<section class="geo-world">'+world+'<p>Reference markers are placed on a longitude and latitude grid, not an event map.</p></section></div>');
 return stats+next+directory;
 });
 }else h=h.replace('<section class="notice">',()=>stats+directory+'<section class="notice">');
 h=h.replace('<div class="discovery-filter" data-filter-panel hidden>','<div class="discovery-filter geo-filters" data-filter-panel hidden>');
 h=h.replace('<p role="status" data-filter-count></p></div><div class="feature-grid" data-filter-list>','<label for="place-coordinate-status">Coordinate review status</label><select id="place-coordinate-status" data-filter-kind><option value="">All places</option><option value="plotted">Reviewed coordinates</option><option value="unplotted">Not plotted</option></select><p role="status" data-filter-count></p></div><h2 id="place-evidence-title">Place evidence cards</h2><div class="feature-grid geo-cards" data-filter-list>');
 h=h.replace(/<article class="feature-record" id="place-([^"]+)">/g,(_m,id)=>'<article class="feature-record" id="place-'+e(id)+'" data-evidence-group="'+(byId.get(id).coordinate?'plotted':'unplotted')+'">');
 const preserved=[...h.matchAll(/<article class="feature-record" id="place-[^"]+" data-evidence-group="[^"]+">[\s\S]*?<\/article>/g)].map(m=>m[0].replace(/ data-evidence-group="[^"]+"/,''));
 if(JSON.stringify(preserved)!==JSON.stringify(entries.map(m=>m[0])))throw Error('Historical place evidence altered');
 h=h.replace('<h2 id="place-evidence-title">Place evidence cards</h2>',()=>require('./camp-localities.cjs').markup()+'<h2 id="place-evidence-title">Place evidence cards</h2>');
 return h;
}
module.exports={mapPresentation};
