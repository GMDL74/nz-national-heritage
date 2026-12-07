'use strict';
// Conservative, ordered projection of the shared stylesheet. Keep shared shell,
// mixed media rules and all research states. Never use initial-view CSS coverage
// as an automatic purge list. Re-audit each excluded page-specific section on edits.
const excluded=[
  [
    "/* Collection and open-data editorial layouts */",
    "/* Content navigation is distinct from the dark masthead. */"
  ],
  [
    "/* Thematic reading rooms and rights-cleared media */",
    "/* Evidence discovery paths */"
  ],
  [
    "/* Local evidence browsing and coordinate-grid projection */",
    "/* Prestige editorial system — 2026-12-06. Shared presentation only. */"
  ],
  [
    ".archive-pathways{padding:2.5rem 0;",
    ".menu-toggle{display:none}"
  ],
  [
    ".inspect-image{display:block;",
    "@media(min-width:761px) and (max-width:1050px){"
  ],
  [
    "/* Geographical evidence atlas: source-led, no external map tiles or inferred locations. */",
    "/* V2 public discovery and contribution pathways; existing visual system retained. */"
  ]
];
function searchStylesheet(css){
 for(const [start,end] of excluded){const a=css.indexOf(start),b=css.indexOf(end,a+start.length);if(a<0||b<0||css.indexOf(start,a+start.length)!==-1||css.indexOf(end,b+end.length)!==-1)throw Error('Search stylesheet boundary changed: '+start);css=css.slice(0,a)+css.slice(b);}
 return '/* Generated from assets/site.css by tools/search-style.cjs; do not edit directly. */\n'+css;
}
function searchStylesheetLink(html){const re=/<link rel="stylesheet" href="assets\/(?:site|search)\.css">/g;if([...html.matchAll(re)].length!==1)throw Error('Search stylesheet link missing or duplicated');return html.replace(re,'<link rel="stylesheet" href="assets/search.css">');}
module.exports={searchStylesheet,searchStylesheetLink};
