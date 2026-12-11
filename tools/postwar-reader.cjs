'use strict';
// A bounded historical synthesis of existing public evidence; no new dataset entries.
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const chapters=[
  {
    "id": "occupation-and-air-supply",
    "title": "Occupation and air supply, 1946–1948",
    "intro": "The end of the Second World War did not end overseas service. The reviewed accounts of Jayforce and the Berlin Airlift illustrate two different responsibilities: an occupation contingent in Japan and transport crews contributing to the supply of West Berlin. The arrival of a contingent and a year of airlift participation describe different kinds of evidence; neither is a complete service record.",
    "records": [
      "NZNH500-B01-001",
      "NZNH500-B01-002"
    ],
    "question": "Which occupation orders, personnel rolls and flight logs would establish an individual’s participation?"
  },
  {
    "id": "regional-conflicts",
    "title": "Regional conflicts and changing roles, 1948–1972",
    "intro": "The selected records distinguish the Malayan Emergency, Korea, Confrontation in Borneo and service in Vietnam. Read these as overlapping historical contexts rather than a single campaign. The evidence includes a conflict period, a withdrawal date, an involvement year, an engineering deployment date and a period of listed training-team command appointments. In Korea, withdrawal of Kayforce was not the end of New Zealand’s military liaison presence. In Vietnam, the government’s unit notes distinguish engineering and training roles.",
    "records": [
      "PR017-002",
      "PR029-012",
      "NZNH500-B01-003",
      "PR017-003",
      "NZNH500-B01-006"
    ],
    "question": "Compare the date labels. Which describe the conflict as a whole, which refer to New Zealand involvement, and which are limited to listed appointments?"
  },
  {
    "id": "monitoring-and-stabilisation",
    "title": "Monitoring and stabilisation, 1979–1999",
    "intro": "The Rhodesia, Sinai, Bougainville and East Timor entries provide evidence of different monitoring and stabilisation contributions. The Rhodesia medal history refers to a ceasefire and political transition; the Sinai account describes monitoring a peace settlement. The Bougainville memorial account distinguishes the New Zealand-led truce monitoring group from the Australian-led group that followed. The East Timor account connects the arrival of troops with the international stabilisation mission after the independence referendum. These accounts do not establish equivalent mandates or complete mission histories.",
    "records": [
      "NZNH500-B01-009",
      "NZNH500-B01-004",
      "NZNH500-B01-010",
      "NZNH500-B01-005"
    ],
    "question": "What additional mission agreements, deployment records and local historical accounts would be needed to compare responsibilities and outcomes?"
  }
];
const start='<!-- BEGIN POSTWAR READING ROOM -->',end='<!-- END POSTWAR READING ROOM -->';
const marker='<!-- BEGIN GENERATED COLLECTION RECORDS -->';
const link='<p class="room-actions"><a href="collections/forgotten-conflicts.html#postwar-reading-room">Read New Zealand overseas service after 1945</a> — eleven source-linked readings and historical research questions.</p>';
function postwarReader(h,rows,paths,scope){
 const byId=new Map(rows.map(r=>[r.id,r])),seen=new Set();
 const body=chapters.map(c=>{
  const items=c.records.map(id=>{
   const r=byId.get(id);
   if(seen.has(id)||!r||r.collection!=='forgotten-conflicts'||r.status!=='Reviewed factual summary'||!r.summary||!r.attribution||!r.reuse_notice||!(/^[a-f0-9]{24}$/.test(paths[id]))||typeof scope[id]!=='string'||!scope[id].trim()||!Array.isArray(r.sources)||!r.sources.length)throw Error('Missing or duplicate postwar evidence '+id);
   seen.add(id);
   const sources=r.sources.map(s=>{
    if(!s.source_id||!s.title||!s.locator||typeof s.url!=='string')throw Error('Invalid postwar source '+id);
    const u=new URL(s.url);if(u.protocol!=='https:'||u.username||u.password)throw Error('Unsafe postwar source '+id);
    return '<li><a href="'+e(s.url)+'">'+e(s.title)+'</a><p>'+e(s.locator)+' · '+e(s.source_id)+'</p></li>';
   }).join('');
   const href='../records/'+e(paths[id])+'.html';
   return '<article class="feature-record"><h4><a href="'+href+'">'+e(r.title)+'</a></h4><p class="record-date">'+e(r.date)+' · '+e(r.date_type)+'</p><p>'+e(r.summary)+'</p><p><strong>Verification limits:</strong> '+e(scope[id])+'</p><p><strong>Original source references</strong></p><ul>'+sources+'</ul><p>'+e(r.attribution)+'</p><p>'+e(r.reuse_notice)+'</p><p><a href="'+href+'#record-cite">Cite this record</a></p></article>';
  }).join('');
  return '<section aria-labelledby="postwar-'+e(c.id)+'"><h3 id="postwar-'+e(c.id)+'">'+e(c.title)+'</h3><p>'+e(c.intro)+'</p><div class="feature-grid">'+items+'</div><p class="notice"><strong>Research question:</strong> '+e(c.question)+'</p></section>';
 }).join('');
 const existing=h.indexOf(start),finish=h.indexOf(end);
 if((existing===-1)!==(finish===-1)||existing>finish)throw Error('Invalid reading-room markers');
 if(existing!==-1)h=h.slice(0,existing)+h.slice(finish+end.length);
 if(h.split(marker).length!==2)throw Error('Missing collection insertion point');
 const intro='<section class="section-block" aria-labelledby="postwar-reading-room"><p class="eyebrow">Evidence reading room · '+seen.size+' reviewed records</p><h2 id="postwar-reading-room">New Zealand overseas service after 1945</h2><p class="lead">From occupation and air supply to regional conflicts and international monitoring: read selected evidence of New Zealand’s overseas service from 1946 to 1999.</p><p>This is a thematic synthesis of existing reviewed summaries, not a complete history of these conflicts or a nominal roll. Dates retain their original meanings. AI-assisted editorial arrangement; original evidence and specialist review remain essential.</p><nav aria-label="Post-war reading room chapters"><ul>'+chapters.map(c=>'<li><a href="#postwar-'+e(c.id)+'">'+e(c.title)+'</a></li>').join('')+'</ul></nav>'+body+'<p><a href="#postwar-reading-room">Back to reading room contents</a> · <a href="../guides/primary-source.html">Work with original evidence</a> · <a href="../corrections.html">Suggest a correction</a></p></section>';
 return h.replace(marker,()=>start+intro+end+marker);
}
function postwarExhibition(h){
 const anchor='<h2 id="exhibit-forgotten-conflicts">';
 h=h.replace(link,'');
 const a=h.indexOf(anchor);if(a<0||h.indexOf(anchor,a+anchor.length)>=0)throw Error('Missing or duplicate forgotten conflicts exhibition');
 const b=h.indexOf('</h2>',a)+5;
 return h.slice(0,b)+link+h.slice(b);
}
module.exports={postwarReader,postwarExhibition,chapters};
