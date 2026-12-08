'use strict';
// Explicit, conservative page projection. Keep shared shell, homepage visual
// and pathway rules, mixed responsive/print rules and V2 discovery cards.
// Do not automatically purge based on a single viewport's CSS coverage.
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
    "/* Printable learning activities */",
    "/* Premium, documentary-first editorial visuals */"
  ],
  [
    ".inspect-image{display:block;",
    "@media(min-width:761px) and (max-width:1050px){"
  ],
  [
    "/* Geographical evidence atlas: source-led, no external map tiles or inferred locations. */",
    "/* V2 public discovery and contribution pathways; existing visual system retained. */"
  ],
  [
    "/* Private browser-local research shortlist. */",
    "/* Print the historical title, evidence and attribution; omit interactive navigation. */"
  ]
];
function homeStylesheet(css){
 for(const [start,end] of excluded){const a=css.indexOf(start),b=css.indexOf(end,a+start.length);if(a<0||b<0||css.indexOf(start,a+start.length)!==-1||css.indexOf(end,b+end.length)!==-1)throw Error('Homepage stylesheet boundary changed: '+start);css=css.slice(0,a)+css.slice(b);}
 return '/* Generated from assets/site.css by tools/home-style.cjs; do not edit directly. */\n'+css;
}
function homeStylesheetLink(html){
 const re=/<link href="assets\/(?:site|home)\.css" rel="stylesheet"\/>/g;
 if([...html.matchAll(re)].length!==1)throw Error('Homepage stylesheet link missing or duplicated');
 return html.replace(re,'<link href="assets/home.css" rel="stylesheet"/>');
}
module.exports={homeStylesheet,homeStylesheetLink};
