'use strict';
function personnelResearchLinks(p,h){
 const prefix=p.startsWith('collections/')?'../':'';
 const old='<p>For the other military collections, use the <a href="'+prefix+'research-directory.html#nominal-roll-finding-aid">2NZEF nominal roll finding aid</a>, <a href="'+prefix+'research-directory.html#pow-reference-index">WWII prisoner-of-war register</a> and <a href="'+prefix+'research-directory.html#german-pow-reference-index">German captivity register</a>, or <a href="'+prefix+'research-directory.html#military-dataset-library">search original provider datasets locally</a>. These licensed institutional indexes are research leads, not additional reviewed biographies; a shared name does not establish identity.</p>';
 const next='<p>Explore <a href="'+prefix+'search.html#nominal-personnel">104,461 2NZEF source-listed personnel entries by name, army number, rank or unit</a>, <a href="'+prefix+'search.html#nominal-unit-heading">browse original military unit labels</a>, or search the <a href="'+prefix+'search.html#pow-name-search">WWII POW names</a> and <a href="'+prefix+'search.html#german-pow-name-search">German captivity names</a>. Individual evidence views preserve archival references and original source citations. These institutional finding aids are research leads, not verified biographies; a shared identifier or name does not establish identity. For all source entries, use the <a href="'+prefix+'research-directory.html#nominal-roll-finding-aid">original nominal-roll finding aid</a> and <a href="'+prefix+'research-directory.html#military-dataset-library">provider dataset library</a>.</p>';
 if(p==='research-directory.html'){
  const marker='<h2 id="nominal-roll-heading">Second New Zealand Expeditionary Force nominal rolls — archival finding aid</h2>';
  const panel='<p id="nominal-personnel-pathway"><a href="search.html#nominal-personnel">Search 104,461 personnel entries and open individual evidence views</a> · <a href="search.html#nominal-unit-heading">Browse military unit labels</a> · <a href="data/nominal-personnel-v1/manifest.json">Personnel dataset manifest</a> · <a href="data/nominal-personnel-v1/unit-directory.json">Unit and rank research index</a>. The original volume/page finder below covers all 124,630 source entries, including those not reproduced in the personnel projection.</p>';
  if(!h.includes(marker))throw Error('Missing nominal-roll heading');
  return h.includes(panel)?h:h.replace(marker,marker+panel);
 }
 if(!h.includes(old)&&!h.includes(next))throw Error('Missing personnel research navigation: '+p);
 return h.split(old).join(next);
}
module.exports={personnelResearchLinks};
