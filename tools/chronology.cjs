'use strict';
// Recorded dates are not automatically event dates. Preserve exact date strings and meanings.
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function chronology(h,rows,cols,paths){
 const sorted=rows.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 const bounds=r=>[Number(r.date.slice(0,4)),Number(/^\d{4}–\d{4}$/.test(r.date)?r.date.slice(-4):r.date.slice(0,4))];
 const years=sorted.map(bounds),first=Math.min(...years.map(y=>y[0])),last=Math.max(...years.map(y=>y[1]));
 if(!sorted.length||!Number.isFinite(first)||!Number.isFinite(last))throw Error('Missing valid chronology dates');
 const names=new Map(cols.map(c=>[c.id,c.title]));
 const decades=new Map();
 for(const r of sorted){const y=Math.floor(bounds(r)[0]/10)*10;if(!decades.has(y))decades.set(y,[]);decades.get(y).push(r);}
 const list=/<ol class="timeline-list">[\s\S]*?<\/ol>/;
 const old=h.match(list)?.[0];if(!old)throw Error('Missing chronological record list');
 const entries=[...old.matchAll(/<li>[\s\S]*?<\/li>/g)].map(m=>m[0]);
 if(entries.length!==sorted.length)throw Error('Chronology entry count mismatch');
 const next=entries.map((li,i)=>{const r=sorted[i],[a,b]=years[i];if(!li.includes('href="records/'+paths[r.id]+'.html"')||!li.includes('<span class="record-date">'+e(r.date)+'</span>')||!li.includes('<span class="record-date">'+e(r.date_type)+'</span>')||!li.includes('<p>'+e(names.get(r.collection))+'</p>'))throw Error('Chronology record mismatch '+r.id);return li.replace('<li>','<li id="timeline-'+e(paths[r.id])+'" data-start="'+a+'" data-end="'+b+'" data-collection="'+e(r.collection)+'" data-type="'+e(r.date_type)+'">');});
 const max=Math.max(...[...decades.values()].map(rs=>rs.length));
 const periods='<section class="chronology-directory" id="chronology-periods" aria-labelledby="period-title"><p class="eyebrow">Browse the recorded chronology</p><h2 id="period-title">Explore by decade</h2><p>Counts group records by their first recorded year. They reflect the archive’s coverage, not the frequency of historical events.</p><nav class="decade-grid" aria-label="Jump to a recorded decade">'+[...decades].map(([y,rs])=>'<a href="#timeline-'+e(paths[rs[0].id])+'"><strong>'+y+'s</strong><span>'+rs.length+' '+(rs.length===1?'record':'records')+'</span><meter min="0" max="'+max+'" value="'+rs.length+'" aria-label="'+y+'s: '+rs.length+' records"></meter></a>').join('')+'</nav></section>';
 const select=(id,label,values)=>'<div><label for="'+id+'">'+label+'</label><select id="'+id+'"><option value="">All</option>'+values.map(([v,t])=>'<option value="'+e(v)+'">'+e(t)+'</option>').join('')+'</select></div>';
 const types=[...new Set(sorted.map(r=>r.date_type))].sort();
 const filters='<section class="chronology-controls" aria-labelledby="chronology-filter-title" hidden><h2 id="chronology-filter-title">Refine the chronology</h2><div class="chronology-fields"><div class="chronology-keyword"><label for="timeline-query">Name or keyword</label><input type="search" id="timeline-query" placeholder="Search titles or date meanings"></div>'+select('timeline-collection','Collection',cols.filter(c=>sorted.some(r=>r.collection===c.id)).map(c=>[c.id,c.title]))+select('timeline-type','Date meaning',types.map(t=>[t,t]))+'<div><label for="timeline-from">From year</label><input type="number" min="'+first+'" max="'+last+'" id="timeline-from" placeholder="'+first+'" inputmode="numeric"></div><div><label for="timeline-to">To year</label><input type="number" min="'+first+'" max="'+last+'" id="timeline-to" placeholder="'+last+'" inputmode="numeric"></div><div class="chronology-reset"><button type="button" id="timeline-reset">Clear filters</button></div></div><p class="record-date">Year ranges match if they overlap your selected years; dates retain their original precision.</p><p id="timeline-count" role="status">'+sorted.length+' reviewed records</p></section>';
 const summary='<div class="chronology-summary"><div><strong>'+first+'–'+last+'</strong><span>Recorded date span</span></div><div><strong>'+sorted.length+'</strong><span>Reviewed records</span></div><div><strong>'+decades.size+'</strong><span>Decades represented by recorded start dates</span></div></div>';
 const begin='<!-- BEGIN CHRONOLOGY PRESENTATION -->',end='<!-- END CHRONOLOGY PRESENTATION -->';
 h=h.replace(/<!-- BEGIN CHRONOLOGY PRESENTATION -->[\s\S]*?<!-- END CHRONOLOGY PRESENTATION -->/g,'');
 h=h.replace(list,()=>begin+summary+periods+filters+'<h2 class="chronology-list-title">Recorded chronology</h2>'+end+'<ol class="timeline-list">'+next.join('')+'</ol>');
 h=h.replace(/<link rel="stylesheet" href="assets\/chronology.css">/g,'').replace('</head>',()=>'<link rel="stylesheet" href="assets/chronology.css"></head>');
 h=h.replace(/<script src="assets\/chronology.js" defer><\/script>/g,'').replace('</body>',()=>'<script src="assets/chronology.js" defer></script></body>');
 const restored=next.map(li=>li.replace(/<li id="timeline-[^"]+" data-start="\d+" data-end="\d+" data-collection="[^"]+" data-type="[^"]*">/,'<li>'));
 if(JSON.stringify(restored)!==JSON.stringify(entries))throw Error('Chronological evidence altered');
 return h;
}
module.exports={chronology};
