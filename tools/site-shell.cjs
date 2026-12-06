'use strict';
const primary=[['index.html','Home'],['collections.html','Collections'],['search.html','Search'],['exhibitions.html','Stories'],['research-directory.html','Research'],['learning.html','Learning'],['about.html','About']];
const extra=[['people.html','People'],['maps.html','Places'],['timelines.html','Chronology'],['visual-archive.html','Visual archive']];
const groups=[
['Explore',[primary[1],...extra,primary[3]]],
['Research',[primary[4],primary[5],['sources.html','Source catalogue'],['datasets.html','Datasets'],['coverage.html','Coverage'],['releases.html','Release history']]],
['About &amp; contact',[primary[6],['publications.html','Publications'],['public-benefit.html','Public benefit'],['methodology.html','Methodology'],['rights.html','Rights and privacy'],['corrections.html','Corrections and contact'],['accessibility.html','Accessibility']]]
];
function siteShell(p,h){
 const prefix=p==='404.html'?'/nz-national-heritage/':p.includes('/')?'../':'';
 const links=items=>items.map(([u,t])=>'<a'+(p===u?' aria-current="page"':'')+' href="'+prefix+u+'">'+t+'</a>').join('');
 const header='<header><div class="wrap mast nav-enhanced"><a class="brand" href="'+prefix+'index.html">New Zealand<br><strong>National Heritage</strong></a><nav aria-label="Main navigation">'+links(primary)+'</nav><!-- BEGIN MOBILE NAV --><details class="mobile-menu"><summary class="menu-toggle">Menu</summary><nav id="primary-navigation" aria-label="Mobile navigation">'+links([...primary,...extra])+'</nav></details><!-- END MOBILE NAV --></div></header>';
 const foot='<footer class="'+(p==='index.html'?'home-footer ':'')+'site-footer"><div class="wrap foot"><div><strong>New Zealand National Heritage</strong><p>Independent digital heritage initiative. No official affiliation or endorsement.</p><p>AI-assisted research; original evidence and human review remain essential.</p><p><a href="mailto:nznationalheritage@gmail.com">Email the project</a></p></div>'+groups.map(([t,ls])=>'<div class="footer-group"><h2>'+t+'</h2>'+links(ls)+'</div>').join('')+'</div><div class="wrap footer-bottom"><span>Free public access · Evidence before conclusions</span><a href="#main">Back to main content ↑</a></div></footer>';
 const hdr=/<header><div class="wrap mast(?: nav-enhanced)?">[\s\S]*?<\/header>/;
 const ftr=/<footer(?:\s[^>]*)?>[\s\S]*?<\/footer>/;
 if(!hdr.test(h)||!ftr.test(h)||!h.includes('</body>'))throw Error('Missing site shell: '+p);
 return h.replace(hdr,()=>header).replace(ftr,()=>foot).replace(/<script src="(?:\.\.\/|\/nz-national-heritage\/)?assets\/menu.js" defer><\/script>/g,'').replace('</body>',()=>'<script src="'+prefix+'assets/menu.js" defer></script></body>');
}
module.exports={siteShell};
