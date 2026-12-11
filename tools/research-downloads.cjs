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
  },
  {
    "id": "postwar-overseas-service-v1",
    "title": "New Zealand overseas service after 1945: a source-linked research reader",
    "description": "Eleven reviewed historical summaries on occupation, air supply, regional conflicts and international monitoring, 1946–1999.",
    "intro": "Three connected historical readings based on the reviewed post-war collection. The selection is not a complete service history, nominal roll or independently verified account of every mission. Keep the meaning of each recorded date distinct.",
    "sections": [
      [
        "Occupation and air supply, 1946–1948",
        "The end of the Second World War did not end overseas service. The reviewed accounts of Jayforce and the Berlin Airlift illustrate two different responsibilities: an occupation contingent in Japan and transport crews contributing to the supply of West Berlin. The arrival of a contingent and a year of airlift participation describe different kinds of evidence; neither is a complete service record. Research question: Which occupation orders, personnel rolls and flight logs would establish an individual’s participation?",
        "collections/forgotten-conflicts.html#postwar-occupation-and-air-supply"
      ],
      [
        "Regional conflicts and changing roles, 1948–1972",
        "The selected records distinguish the Malayan Emergency, Korea, Confrontation in Borneo and service in Vietnam. Read these as overlapping historical contexts rather than a single campaign. The evidence includes a conflict period, a withdrawal date, an involvement year, an engineering deployment date and a period of listed training-team command appointments. In Korea, withdrawal of Kayforce was not the end of New Zealand’s military liaison presence. In Vietnam, the government’s unit notes distinguish engineering and training roles. Research question: Compare the date labels. Which describe the conflict as a whole, which refer to New Zealand involvement, and which are limited to listed appointments?",
        "collections/forgotten-conflicts.html#postwar-regional-conflicts"
      ],
      [
        "Monitoring and stabilisation, 1979–1999",
        "The Rhodesia, Sinai, Bougainville and East Timor entries provide evidence of different monitoring and stabilisation contributions. The Rhodesia medal history refers to a ceasefire and political transition; the Sinai account describes monitoring a peace settlement. The Bougainville memorial account distinguishes the New Zealand-led truce monitoring group from the Australian-led group that followed. The East Timor account connects the arrival of troops with the international stabilisation mission after the independence referendum. These accounts do not establish equivalent mandates or complete mission histories. Research question: What additional mission agreements, deployment records and local historical accounts would be needed to compare responsibilities and outcomes?",
        "collections/forgotten-conflicts.html#postwar-monitoring-and-stabilisation"
      ]
    ],
    "records": [
      "NZNH500-B01-001",
      "NZNH500-B01-002",
      "PR017-002",
      "PR029-012",
      "NZNH500-B01-003",
      "PR017-003",
      "NZNH500-B01-006",
      "NZNH500-B01-009",
      "NZNH500-B01-004",
      "NZNH500-B01-010",
      "NZNH500-B01-005"
    ],
    "reflection": "The eleven records concern distinct periods, deployments, institutional sources and mandates. A conflict period is not a person's service period; an official account is not a complete operational record. Preserve the exact inspection limits. Use the original sources to investigate unresolved questions, and seek permission before reproducing archival material.",
    "include_source_ids": true
  },
  {
    "id": "merchant-navy-service-v1",
    "title": "Merchant Navy service and remembrance: a source-linked research reader",
    "description": "Seventeen reviewed individual records covering captivity, repatriation, maritime loss, transport service and hospital ship work.",
    "intro": "This reader brings together a bounded selection of existing reviewed individual maritime service records. It is not a complete Merchant Navy roll, a crew list, a casualty enumeration, an authenticated transcription or a claim to have verified original service files.",
    "sections": [
      [
        "Hauraki, captivity and repatriation",
        "The reviewed roll entries describe former Hauraki crew members Brodie, Todd, Holland, Hughes and Creese. The Maritime Museum’s account of Gratton J. (Colin) Grey provides a different type of source and reports his repatriation in September 1945. The roll’s inclusion note also describes Australian steward Aherne’s service on a New Zealand-operated ship; it does not establish that he was a Hauraki crew member. Keep each recorded date and source attribution distinct.",
        "collections/service-memory.html"
      ],
      [
        "Turakina and individual remembrance",
        "The reviewed entries for James Boyd Laird and John Michael Moloney connect personal histories to the reported loss of Turakina in August 1940. Laird’s museum entry was accessible only as indexed text; Moloney’s roll and ship-history accounts may share underlying evidence. Neither set of citations is equivalent to a primary crew agreement, civil certificate or a full service file.",
        "collections/service-memory.html"
      ],
      [
        "Other maritime and transport service",
        "The other roll entries describe service and loss across merchant ships and the US Army Transport Service. These records refer to different employers, vessels, roles and reported dates; they are not a complete national roll. The date of loss must not be confused with a separately established death date, and a burial location does not establish the circumstances of death. Dewi Browne’s published recollections provide an attributed account of hospital ship work during the Normandy landings, rather than an independently authenticated interview recording.",
        "collections/service-memory.html"
      ]
    ],
    "records": [
      "PR015-001",
      "PR015-002",
      "PR015-003",
      "PR015-004",
      "PR027-007",
      "PR015-006",
      "PR015-005",
      "SM021-001",
      "SM021-002",
      "PR027-001",
      "PR027-002",
      "PR027-003",
      "PR027-004",
      "PR027-005",
      "PR027-006",
      "PR027-008",
      "AR06-006"
    ],
    "reflection": "Separate the person, vessel, role, employer, reported date and meaning of that date. Identify which sources share underlying evidence. Seek crew agreements, service or captivity records and original registrations where appropriate; retain uncertainty when unavailable. Do not infer nationality, citizenship, ship association or official commemoration from a name alone. No claim of missing commemoration or new identity is made.",
    "include_source_ids": true
  }
];
function researchDownloads(rows,scope,paths,release){
 const byId=new Map(rows.map(r=>[r.id,r])),out={};
 for(const ed of editions){
  const lines=["NEW ZEALAND NATIONAL HERITAGE",ed.title,"Edition 1.0 | Research review candidate","Source dataset: "+release.dataset_version,"","Free to read and download for review. AI-assisted preparation; independent editorial or specialist review outstanding. No official endorsement or new historical findings claimed. No blanket open licence is granted.","",ed.intro,""];
  for(const [title,body,guide] of ed.sections)lines.push(title,body,"Related project guide: "+release.site_url+guide,"");
  for(const id of ed.records){const r=byId.get(id);if(!r||r.status!=="Reviewed factual summary"||typeof scope[id]!=="string"||!paths[id]||!Array.isArray(r.sources)||!r.sources.length)throw Error("Missing reviewed reader input "+id);
   lines.push(r.title,"Record: "+id,"Recorded date: "+r.date+" ("+r.date_type+")",r.summary,"Verification limits: "+scope[id],"Attribution: "+r.attribution,"Reuse: "+r.reuse_notice,"Stable record: "+release.site_url+"records/"+paths[id]+".html","Sources:");
   for(const s of r.sources){if(ed.include_source_ids&&!s.source_id)throw Error("Missing reader source ID "+id);lines.push("- "+s.title+" | "+s.locator+" | "+s.url+(ed.include_source_ids?" | Source ID: "+s.source_id:""));}
   lines.push("");
  }
  lines.push("READ WITH CARE",ed.reflection,"","Research directory: "+release.site_url+"research-directory.html","Methodology: "+release.site_url+"methodology.html","Rights and privacy: "+release.site_url+"rights.html","Corrections: "+release.site_url+"corrections.html","Learning resources: "+release.site_url+"learning.html","","No original source scans, audio, unpublished archival items or personal research registers are supplied.","");
  out["data/"+ed.id+".txt"]=lines.join("\n");
 }
 return out;
}
module.exports={researchDownloads,editions};
