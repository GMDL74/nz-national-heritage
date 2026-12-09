'use strict';
// Editorial stories reuse only reviewed public inputs and preserve source limits.
const e=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const stories=[
  {
    "id": "letters-across-wars",
    "title": "Letters across distance",
    "intro": "Correspondence connects wartime experiences with the communities at home. Read these published descriptions as evidence of communication, rather than as a complete record of any person's experience.",
    "records": [
      [
        "PR030-001",
        "A published letter: the request for newspapers from home."
      ],
      [
        "PR030-007",
        "A newspaper report: the recovery and intended distribution of correspondence."
      ],
      [
        "PR029-011",
        "Wartime postal controls: the reported extension of censorship in December 1914."
      ],
      [
        "PR029-010",
        "Mail logistics: a published account of mail dispatches and parcel delivery difficulties in 1915."
      ]
    ],
    "reflection": "Compare a reported personal letter, a newspaper report and later institutional historical accounts. These records concern different occasions and conflicts; they do not establish a single continuous chain of events. The mailbag total refers to dispatches to New Zealand forces in the Middle East, not proven deliveries to individuals at Gallipoli.",
    "next": "guides/lost-voices-south-african-war.html",
    "nextLabel": "Explore the South African War source guide"
  },
  {
    "id": "care-across-conflicts",
    "title": "Care across conflicts",
    "intro": "Medical service appears in different forms of surviving evidence: photographic credits, published historical accounts and oral-history metadata. These selected records offer starting points for further research into care during wartime.",
    "records": [
      [
        "PR029-008",
        "A published photograph caption: nursing staff at Mooi River."
      ],
      [
        "PR029-009",
        "A published historical account: a post-service gratuity for New Zealand nurses."
      ],
      [
        "PR029-007",
        "An interview description: Wellington Hospital nursing during the Second World War."
      ],
      [
        "PR029-006",
        "An interview reference: dental service with Kayforce during the Korean War."
      ]
    ],
    "reflection": "These records identify different people, roles and periods. Do not assume that the nurses in the photograph received individual payments, that the interviews were heard, or that the summaries establish complete service histories. Original interview recordings have not been reproduced and their restrictions must be respected.",
    "next": "guides/oral-history-care.html",
    "nextLabel": "Learn about ethical oral history research"
  },
  {
    "id": "photographs-with-questions",
    "title": "Photographs with unanswered questions",
    "intro": "A photograph can preserve a moment while leaving important questions unresolved. Catalogue descriptions and collection credits help researchers formulate questions without guessing identities or locations.",
    "records": [
      [
        "PR029-003",
        "A catalogued group portrait with a stated place, photographer and month."
      ],
      [
        "PR029-004",
        "A catalogued negative with unidentified soldiers and location."
      ],
      [
        "AR16-003",
        "A catalogued album with a stated service association and an unknown photographer for one image."
      ]
    ],
    "reflection": "The archive reviewed catalogue descriptions, not the underlying images or album pages for these records. A stated association does not establish the identity of every depicted person. Keep uncertain fields unresolved, and consult original items and item-specific rights conditions before attempting identification or reuse.",
    "next": "guides/photograph.html",
    "nextLabel": "Use the photograph research and attribution guide"
  }
];
function featuredStories(h,rows,paths,scope){
 const byId=new Map(rows.map(r=>[r.id,r]));
 const ids=new Set();
 const marker='<section class="exhibit-section reading-room" aria-labelledby="exhibit-lost-voices">';
 if(h.includes('id="featured-stories"')||!h.includes(marker))throw Error('Unexpected featured story insertion point');
 const section='<section class="room-directory" aria-labelledby="featured-stories"><p class="eyebrow">Cross-collection stories</p><h2 id="featured-stories">Three journeys through the evidence</h2><p>Curated readings of existing reviewed summaries, not new findings or complete accounts. Each record retains its original source attribution and verification limits. No archival images, audio or original letters are reproduced in these stories.</p><nav aria-label="Featured stories"><ul>'+stories.map(s=>'<li><a href="#story-'+e(s.id)+'">'+e(s.title)+'</a></li>').join('')+'</ul></nav></section>'+stories.map(s=>{
  if(ids.has(s.id))throw Error('Duplicate story '+s.id);ids.add(s.id);
  const entries=s.records.map(([id,caption])=>{
   const r=byId.get(id);if(!r||r.status!=='Reviewed factual summary'||typeof scope[id]!=='string'||!paths[id])throw Error('Missing public evidence '+id);
   return '<li><p><strong><a href="records/'+e(paths[id])+'.html">'+e(r.title)+'</a></strong> — '+e(caption)+'</p><p class="record-date">'+e(r.date_type)+' · '+e(r.date)+'</p><p>'+e(r.summary)+'</p><p><strong>Verification limits:</strong> '+e(scope[id])+'</p></li>';
  }).join('');
  return '<section class="exhibit-section" aria-labelledby="story-'+e(s.id)+'"><div class="room-intro"><div class="room-copy"><p class="eyebrow">Featured story · '+s.records.length+' linked records</p><h2 id="story-'+e(s.id)+'">'+e(s.title)+'</h2><p class="lead">'+e(s.intro)+'</p></div></div><ol>'+entries+'</ol><div class="notice"><h3>Read with care</h3><p>'+e(s.reflection)+'</p></div><p><a href="'+e(s.next)+'">'+e(s.nextLabel)+'</a> · <a href="#featured-stories">Back to featured stories</a></p></section>';
 }).join('');
 return h.replace(marker,()=>section+marker);
}
module.exports={featuredStories};
