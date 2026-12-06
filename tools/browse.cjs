'use strict';
// Page-level, idempotent presentation enhancements; no change to evidence or stable URLs.
function browsePresentation(p,h){
 if(!['index.html','visual-archive.html'].includes(p))return h;
 const home=p==='index.html';
 const root='https://gmdl74.github.io/nz-national-heritage/';
 const title=home?'New Zealand National Heritage — Preserving our past':'Visual archive | New Zealand National Heritage';
 const description=home?'Explore the people, documents and histories of Aotearoa New Zealand. Independent, evidence-led, open access.':'Explore source-attributed archival photographs and artwork.';
 // Existing rights-cleared image with worldwide public-domain dedication.
 const meta='<!-- BEGIN BROWSE SOCIAL METADATA --><meta property="og:type" content="website"><meta property="og:site_name" content="New Zealand National Heritage"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+description+'"><meta property="og:url" content="'+root+(home?'':p)+'"><meta property="og:image" content="'+root+'assets/photos/scott-base-2006.jpg"><meta property="og:image:alt" content="Scott Base from the air, January 2006; Andrew Mandemaker, via Wikimedia Commons."><meta name="twitter:card" content="summary_large_image"><!-- END BROWSE SOCIAL METADATA -->';
 h=h.replace(/<!-- BEGIN BROWSE SOCIAL METADATA -->[\s\S]*?<!-- END BROWSE SOCIAL METADATA -->/g,'').replace('</head>',()=>meta+'</head>');
 h=h.replace(/<script src="assets\/browse.js" defer><\/script>/g,'').replace('</body>',()=>'<script src="assets/browse.js" defer></script></body>');
 // Native details is rendered before first paint, including when JavaScript is disabled.
 h=h.replace(/<!-- BEGIN MOBILE NAV -->[\s\S]*?<!-- END MOBILE NAV -->/g,'').replace('class="wrap mast nav-enhanced"','class="wrap mast"');
 h=h.replace(/<header><div class="wrap mast">([\s\S]*?)<nav aria-label="Main navigation">([\s\S]*?)<\/nav><\/div><\/header>/,(_m,brand,links)=>'<header><div class="wrap mast nav-enhanced">'+brand+'<nav aria-label="Main navigation">'+links+'</nav><!-- BEGIN MOBILE NAV --><details class="mobile-menu"><summary class="menu-toggle">Menu</summary><nav id="primary-navigation" aria-label="Mobile navigation">'+links+'</nav></details><!-- END MOBILE NAV --></div></header>');
 if(home){
  const marker='</section><section class="wrap content">';
  const section='<section class="archive-pathways" aria-labelledby="pathways-title"><div class="wrap"><div class="pathways-intro"><p class="eyebrow">Discover your history</p><h2 id="pathways-title">Explore the archive your way</h2></div><div class="pathway-grid">'+[
   ['people.html','People','Names, lives and service','person'],
   ['maps.html','Places','Geographical evidence','place'],
   ['timelines.html','Chronology','Explore by date','time'],
   ['visual-archive.html','Visual archive','Photographs and artwork','image'],
   ['exhibitions.html','Stories','Thematic reading rooms','book']
  ].map(([url,title,desc,icon])=>'<a class="pathway" href="'+url+'"><span class="pathway-icon pathway-'+icon+'" aria-hidden="true"></span><span class="pathway-text"><strong>'+title+'</strong><span>'+desc+'</span></span><span class="pathway-arrow" aria-hidden="true">↗</span></a>').join('')+'</div></div></section>';
  h=h.replace(/<section class="archive-pathways"[\s\S]*?<\/section>/g,'');
  const anchor=/<section class="archive-metrics"[\s\S]*?<\/section>/;
  if(!anchor.test(h))throw Error('Missing homepage metrics');
  h=h.replace(anchor,m=>m+section);
 }
 return h;
}
module.exports={browsePresentation};
