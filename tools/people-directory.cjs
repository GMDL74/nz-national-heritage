'use strict';
// Present named award summaries without inferring identity matches, surnames or complete biographies.
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function peopleDirectory(h,rows,paths,cols,visuals,variants){
 const profiles=rows.filter(r=>r.record_type==='award-profile'),byPath=new Map(profiles.map(r=>['records/'+paths[r.id]+'.html',r]));
 const counts=cols.map(c=>({...c,count:profiles.filter(r=>r.collection===c.id).length})).filter(c=>c.count);
 const cards=[...h.matchAll(/<article class="feature-record">[\s\S]*?<\/article>/g)].map(m=>m[0]);
 if(cards.length!==profiles.length)throw Error('People directory count mismatch');
 const featured=profiles.find(r=>r.id==='PR013-GB-001'),pic=visuals.find(p=>p.id==='hardham-1920'&&p.publication_status==='approved'&&featured&&p.records.includes(featured.id));
 let portrait='';
 if(pic){
  const v=variants.get(pic.id);if(!v)throw Error('Missing portrait derivative');
  portrait='<section class="people-feature" aria-labelledby="people-feature-title"><figure class="people-portrait"><a href="'+e(pic.file)+'"><picture><source type="image/webp" media="(max-width: 760px)" srcset="'+e(v.file)+'"><img src="'+e(pic.file)+'" width="'+pic.width+'" height="'+pic.height+'" alt="'+e(pic.alt)+'" loading="eager" decoding="async"></picture></a><figcaption><strong>'+e(pic.title)+'</strong><p>'+e(pic.caption)+'</p><span class="editorial-credit">'+e(pic.credit)+'</span> <a href="'+e(pic.catalogue)+'">Original source</a> · <a href="'+e(pic.rights_url)+'">'+e(pic.rights)+'</a></figcaption></figure><div class="people-feature-copy"><p class="eyebrow">From the reviewed archive</p><h2 id="people-feature-title">'+e(featured.title)+'</h2><p class="lead">'+e(featured.summary)+'</p><p class="record-date">'+e(featured.date_type)+' · '+e(featured.date)+'</p><p><a class="action" href="records/'+e(paths[featured.id])+'.html">Explore the evidence</a></p><p><a href="visual-archive.html#visual-'+e(pic.id)+'">View artwork provenance</a></p></div></section>';
 }
 const metrics='<div class="people-metrics" aria-label="Published award profile coverage"><div><strong>'+profiles.length+'</strong><span>Reviewed award profiles</span></div>'+counts.map(c=>'<div><strong>'+c.count+'</strong><span><a href="collections/'+e(c.id)+'.html">'+e(c.title)+'</a></span></div>').join('')+'</div>';
 const controls='<section class="people-browse" aria-labelledby="people-browse-title"><p class="eyebrow">Explore the published profiles</p><h2 id="people-browse-title">Browse by name or collection</h2><p>Entries are sorted by their published display names, not inferred surnames. Counts refer to award profiles, not necessarily unique people.</p><div class="discovery-filter people-controls" data-filter-panel hidden><div class="people-query"><label for="people-query">Find a name or keyword</label><input type="search" id="people-query" data-filter-query placeholder="Name, award or keyword"></div><div><label for="people-kind">Collection</label><select id="people-kind" data-filter-kind><option value="">All collections</option>'+counts.map(c=>'<option value="'+e(c.id)+'">'+e(c.title)+'</option>').join('')+'</select></div><p role="status" data-filter-count></p></div>';
 const grid='<div class="feature-grid people-grid" data-filter-list>'+cards.map(card=>{const url=card.match(/<h3><a href="([^"]+)"/)?.[1],r=byPath.get(url);if(!r)throw Error('Unresolved profile link');return card.replace('<article class="feature-record">','<article class="feature-record" data-evidence-group="'+e(r.collection)+'">');}).join('')+'</div></section>';
 const re=/<div class="feature-grid">[\s\S]*?<\/div>/;
 if(!re.test(h))throw Error('Missing profile grid');
 let result=h.replace(re,()=>metrics+portrait+controls+grid).replace(/<script src="assets\/discovery-filter.js" defer><\/script>/g,'').replace('</body>',()=>'<script src="assets/discovery-filter.js" defer></script></body>');
 const newCards=[...result.matchAll(/<article class="feature-record" data-evidence-group="[^"]+">[\s\S]*?<\/article>/g)].map(m=>m[0].replace(/ data-evidence-group="[^"]+"/,''));
 if(JSON.stringify(cards)!==JSON.stringify(newCards))throw Error('Profile evidence changed');
 return result.replace(/<link rel="stylesheet" href="assets\/people.css">/g,'').replace('</head>',()=>'<link rel="stylesheet" href="assets/people.css"></head>');
}
module.exports={peopleDirectory};
