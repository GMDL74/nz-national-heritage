'use strict';
const primary=[['index.html','Home'],['collections.html','Collections'],['search.html','Search'],['exhibitions.html','Stories'],['research-directory.html','Research'],['learning.html','Learning'],['about.html','About']];
const extra=[['people.html','People'],['maps.html','Places'],['timelines.html','Chronology'],['visual-archive.html','Visual archive']];
const groups=[
['Explore',[primary[1],...extra,primary[3]]],
['Research',[primary[4],primary[5],['sources.html','Source catalogue'],['datasets.html','Datasets'],['coverage.html','Coverage'],['releases.html','Release history']]],
['About &amp; contact',[primary[6],['publications.html','Publications'],['public-benefit.html','Public benefit'],['methodology.html','Methodology'],['rights.html','Rights and privacy'],['corrections.html','Corrections and contact'],['accessibility.html','Accessibility']]]
];
const typographyPages=new Set(['index.html','exhibitions.html','people.html','timelines.html','maps.html','visual-archive.html']);
function siteShell(p,h){
 // A cloned discovery page must not inherit another page's optional font allowance.
 h=h.replace(/<link rel="stylesheet" href="assets\/typography.css"(?: media="\(min-width: 761px\)")?>/g,'').replace(/ font-src 'self';/g,'');
 if(typographyPages.has(p)){
  if(!h.includes("img-src 'self';"))throw Error('Unexpected font CSP: '+p);
  h=h.replace("img-src 'self';","img-src 'self'; font-src 'self';").replace('</head>',()=>'<link rel="stylesheet" href="assets/typography.css"'+(['index.html','exhibitions.html','timelines.html'].includes(p)?' media="(min-width: 761px)"':'')+'></head>');
 }
 h=h.replace(/<link rel="stylesheet" href="assets\/learning.css">/g,'');
 if(['learning.html','teaching.html','teaching-antarctic.html','teaching-gallantry.html'].includes(p))h=h.replace('</head>','<link rel="stylesheet" href="assets/learning.css"></head>');
 const prefix=p==='404.html'?'/nz-national-heritage/':p.includes('/')?'../':'';
 const links=items=>items.map(([u,t])=>'<a'+(p===u?' aria-current="page"':'')+' href="'+prefix+u+'">'+t+'</a>').join('');
 const header='<header><div class="wrap mast nav-enhanced"><a class="brand" href="'+prefix+'index.html">New Zealand<br><strong>National Heritage</strong></a><nav aria-label="Main navigation">'+links(primary)+'</nav><!-- BEGIN MOBILE NAV --><details class="mobile-menu"><summary class="menu-toggle">Menu</summary><nav id="primary-navigation" aria-label="Mobile navigation">'+links([...primary,...extra])+'</nav></details><!-- END MOBILE NAV --></div></header>';
 const foot='<footer class="'+(p==='index.html'?'home-footer ':'')+'site-footer"><div class="wrap foot"><div><strong>New Zealand National Heritage</strong><p>Independent digital heritage initiative. No official affiliation or endorsement.</p><p>AI-assisted research; original evidence and human review remain essential.</p><p><a href="mailto:nznationalheritage@gmail.com">Email the project</a></p></div>'+groups.map(([t,ls])=>'<div class="footer-group"><h2>'+t+'</h2>'+links(ls)+'</div>').join('')+'</div><div class="wrap footer-bottom"><span>Free public access · Evidence before conclusions</span><a href="#main">Back to main content ↑</a></div></footer>';
 const hdr=/<header><div class="wrap mast(?: nav-enhanced)?">[\s\S]*?<\/header>/;
 const ftr=/<footer(?:\s[^>]*)?>[\s\S]*?<\/footer>/;
 if(!hdr.test(h)||!ftr.test(h)||!h.includes('</body>'))throw Error('Missing site shell: '+p);
 h=h.replace(hdr,()=>header).replace(ftr,()=>foot).replace(/<script src="(?:\.\.\/|\/nz-national-heritage\/)?assets\/menu.js" defer><\/script>/g,'').replace('</body>',()=>'<script src="'+prefix+'assets/menu.js" defer></script></body>');
 return require('./social-presentation.cjs').socialPresentation(p,h);
}
module.exports={siteShell};
