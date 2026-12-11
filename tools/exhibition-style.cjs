'use strict';
// Retain shared shell, reading rooms, typography and source presentation.
// Exclude only reviewed map/gallery and search-specific blocks not used here.
// This is an ordered projection, not automatic initial-viewport CSS purging.
const excluded=[
  [
    "/* Local evidence browsing and coordinate-grid projection */",
    "/* Premium, documentary-first editorial visuals */"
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
function exhibitionStylesheet(css,room){
 for(const [start,end] of excluded){const a=css.indexOf(start),b=css.indexOf(end,a+start.length);if(a<0||b<0||css.indexOf(start,a+start.length)!==-1||css.indexOf(end,b+end.length)!==-1)throw Error('Exhibition stylesheet boundary changed: '+start);css=css.slice(0,a)+css.slice(b);}
 return "/* Generated from assets/site.css and assets/exhibitions.css by tools/exhibition-style.cjs. */\n"+css+'\n'+room;
}
function exhibitionStylesheetLink(html){
 const a='<link rel="stylesheet" href="assets/site.css"><link rel="stylesheet" href="assets/exhibitions.css">';if(html.split(a).length!==2)throw Error('Exhibition stylesheet order changed');
 return html.replace(a,'<link rel="stylesheet" href="assets/exhibition-bundle.css">');
}
module.exports={exhibitionStylesheet,exhibitionStylesheetLink};
