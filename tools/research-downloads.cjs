'use strict';
// Deterministic text-only publications; reviewed public inputs only.
const editions=[
  {
    "id": "research-handbook-v1",
    "title": "A practical handbook for historical research",
    "description": "An offline guide to source discovery, identity testing, citation, cultural safeguards and corrections.",
    "intro": "A general research guide derived from the project's public research skills pages. This is not a professional standard or legal clearance.",
    "sections": [
      [
        "1. Define the question",
        "Identify a specific person, place, event or document and a bounded time period. Record alternative names, spellings and dates. Distinguish the date of a document from the date of an event it describes. A present-day address or boundary may not describe its historical counterpart.",
        "guides/local-history.html"
      ],
      [
        "2. Discover the evidence",
        "Start with the national research gateway and the relevant institution. Use catalogues, maps, newspapers and other finding aids to locate items. Record the precise search terms, filters, repository and date. A search with no results describes only the scope searched; it does not prove that evidence never existed.",
        "guides/research-log.html"
      ],
      [
        "3. Inspect and distinguish",
        "Record whether you inspected an original, page image, transcription, OCR text, published description or catalogue metadata. Keep a source's statement separate from your interpretation. Compare OCR with original images when available; do not claim an original was examined when only its catalogue was read.",
        "guides/primary-source.html"
      ],
      [
        "4. Establish identity",
        "Keep alternative candidates open. Compare names, dates, locations, occupations, identifiers and explicit relationship evidence. A matching name is not sufficient. Distinguish independent sources from copies of the same record. Preserve contradictions and identify what would resolve them.",
        "guides/civilian-family-history.html"
      ],
      [
        "5. Build a retraceable citation",
        "Include creator or issuing body, title, recorded date, repository, collection or series, item identifier, exact locator, stable URL, access date, version and inspected scope. Mark unknown fields as unknown. Citation does not confer reproduction permission.",
        "guides/citation.html"
      ],
      [
        "6. Protect testimony and cultural knowledge",
        "Agree on recording, transcription, quotation, online access and deposit separately. For existing recordings consult the custodian. Respect participant preferences, privacy, tikanga and appropriate iwi, hapū and kaitiaki guidance; respect Moriori and Māori cultural authority in Rēkohu / Wharekauri. Do not publish private or restricted material. Seek item-specific permission for the intended use.",
        "guides/oral-history-care.html"
      ],
      [
        "7. Review, preserve and correct",
        "Maintain private search, evidence, rights and correction registers. Test each proposed public statement against its source and verification limits. Document uncertainties, review decisions and changes. Do not preserve harmful private information in a public change log. Maintain access-controlled backups and contact the designated corrections channel using minimum necessary detail.",
        "guides/research-toolkit.html"
      ]
    ],
    "records": [],
    "reflection": "Keep completed registers private. This handbook is AI-assisted general guidance; independent specialist review remains outstanding. It does not constitute a rights clearance, legal advice, curriculum endorsement or institutional affiliation."
  },
  {
    "id": "letters-across-distance-v1",
    "title": "Letters across distance: a source-linked research reader",
    "description": "Four existing summaries on South African War correspondence and First World War postal history.",
    "intro": "This selection explores communication between wartime service and home through two newspaper reports and two institutional historical accounts. It is an evidence reader, not an authenticated collection of original letters or a complete history of military mail.",
    "sections": [],
    "records": [
      "PR030-001",
      "PR030-007",
      "PR029-011",
      "PR029-010"
    ],
    "reflection": "The records concern different occasions and conflicts. They do not establish a single continuous chain of events. The mailbag total describes dispatches to New Zealand forces in the Middle East, not confirmed individual deliveries at Gallipoli. Newspaper OCR is not the original page or manuscript. Compare the source descriptions and record the date meaning before drawing conclusions."
  },
  {
    "id": "care-across-conflicts-v1",
    "title": "Care across conflicts: a source-linked research reader",
    "description": "Four existing summaries on nursing, medical service and oral-history references.",
    "intro": "This selection brings together published descriptions of nursing and medical service across the South African War, Second World War and Korean War. It is not a comprehensive service history or a transcription of testimony.",
    "sections": [],
    "records": [
      "PR029-008",
      "PR029-009",
      "PR029-007",
      "PR029-006"
    ],
    "reflection": "The records describe different people, roles and periods. The photograph credit does not identify every individual or establish a precise photograph date; the gratuity account does not establish an individual payment to anyone depicted. The original interviews were not heard, and their reuse restrictions must be respected."
  }
];
function researchDownloads(rows,scope,paths,release){
 const byId=new Map(rows.map(r=>[r.id,r])),out={};
 for(const ed of editions){
  const lines=["NEW ZEALAND NATIONAL HERITAGE",ed.title,"Edition 1.0 | Research review candidate","Source dataset: "+release.dataset_version,"","Free to read and download for review. AI-assisted preparation; independent editorial or specialist review outstanding. No official endorsement or new historical findings claimed. No blanket open licence is granted.","",ed.intro,""];
  for(const [title,body,guide] of ed.sections)lines.push(title,body,"Related project guide: "+release.site_url+guide,"");
  for(const id of ed.records){const r=byId.get(id);if(!r||r.status!=="Reviewed factual summary"||typeof scope[id]!=="string"||!paths[id]||!Array.isArray(r.sources)||!r.sources.length)throw Error("Missing reviewed reader input "+id);
   lines.push(r.title,"Record: "+id,"Recorded date: "+r.date+" ("+r.date_type+")",r.summary,"Verification limits: "+scope[id],"Attribution: "+r.attribution,"Reuse: "+r.reuse_notice,"Stable record: "+release.site_url+"records/"+paths[id]+".html","Sources:");
   for(const s of r.sources)lines.push("- "+s.title+" | "+s.locator+" | "+s.url);
   lines.push("");
  }
  lines.push("READ WITH CARE",ed.reflection,"","Research directory: "+release.site_url+"research-directory.html","Methodology: "+release.site_url+"methodology.html","Rights and privacy: "+release.site_url+"rights.html","Corrections: "+release.site_url+"corrections.html","Learning resources: "+release.site_url+"learning.html","","No original source scans, audio, unpublished archival items or personal research registers are supplied.","");
  out["data/"+ed.id+".txt"]=lines.join("\n");
 }
 return out;
}
module.exports={researchDownloads,editions};
