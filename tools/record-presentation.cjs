'use strict';
// Presentation only: existing evidence sections, headings, summary, provenance and facts are retained.
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function recordPresentation(h,r,path){
 const replace=(a,b)=>{if(!h.includes(a))throw Error('Missing record section '+r.id+': '+a);h=h.replace(a,()=>b);};
 const sections=[['Evidence and sources','record-evidence'],['Verification scope','record-verification'],['Attribution and reuse','record-rights'],['Cite this record','record-cite']];
 const evidence=h.match(/<ul class="source-list">[\s\S]*?<\/ul>/)?.[0],facts=h.match(/<aside class="record-facts">[\s\S]*?<\/aside>/)?.[0],summary=h.match(/<header class="record-heading">[\s\S]*?<\/header>/)?.[0];
 if(!evidence||!facts||!summary||[...evidence.matchAll(/itemprop="citation"/g)].length!==r.sources.length)throw Error('Record content mismatch '+r.id);
 for(const [title,id] of sections)replace('<section><h2>'+title+'</h2>','<section id="'+id+'" class="record-panel"><h2>'+title+'</h2>');
 const guide='<nav class="record-jump" aria-label="On this historical record"><p class="eyebrow">Explore this record</p><ul>'+sections.map(([title,id])=>'<li><a href="#'+id+'">'+title+'</a></li>').join('')+'<li><a href="#record-details">Record details</a></li></ul></nav>';
 const strip='<div class="record-overview" aria-label="Record evidence overview"><div><span>Recorded date</span><strong>'+e(r.date)+'</strong><small>'+e(r.date_type)+'</small></div><div><span>Source references</span><strong>'+r.sources.length+'</strong><small><a href="#record-evidence">Inspect the evidence</a></small></div><div><span>Historical context</span><strong class="record-overview-context"><a href="../timelines.html#timeline-'+e(path)+'">View chronology</a></strong><small>Recorded dates, not necessarily event dates</small></div></div>';
 replace('</header><div class="record-columns">','</header>'+strip+guide+'<div class="record-columns">');
 replace('<aside class="record-facts">','<aside class="record-facts" id="record-details">');
 replace('<section id="record-verification" class="record-panel"><h2>Verification scope</h2>','<section id="record-verification" class="record-panel record-scope"><h2>Verification scope</h2><p class="record-scope-intro">What has been reviewed, and what this record does not establish.</p>');
 replace('</head>','<link rel="stylesheet" href="../assets/records.css"></head>');
 if(!h.includes(evidence)||!h.includes(summary)||!h.includes(facts.replace('<aside class="record-facts">','<aside class="record-facts" id="record-details">')))throw Error('Existing evidence altered '+r.id);
 return h;
}
module.exports={recordPresentation};
