'use strict';
// Only already approved public inputs may enter this generator.
function generate(rows,cols,scope,paths,release,pages){
 const out={},e=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"),j=v=>JSON.stringify(v,null,2)+"\n";
 const req=(ok,msg)=>{if(!ok)throw Error(msg)},keys=(a,b)=>Object.keys(a).sort().join("|")===b.slice().sort().join("|"),str=v=>typeof v==="string"&&v.trim().length>0;
 const base=release.site_url,name=release.site_identity,version=release.dataset_version;
 req(base==="https://gmdl74.github.io/nz-national-heritage/"&&name==="New Zealand National Heritage"&&/^\d+\.\d+\.\d+$/.test(version),"Invalid release metadata");
 const ids=rows.map(r=>r.id),names=new Map(cols.map(c=>[c.id,c.title])),groups=new Map(cols.map(c=>[c.id,[]])),counts=new Map();
 for(const r of rows)if(groups.has(r.collection))groups.get(r.collection).push(r);
 for(const [id,group] of groups)counts.set(id,group.length);
 req(new Set(ids).size===ids.length&&names.size===cols.length&&keys(paths,ids)&&keys(scope,ids)&&new Set(Object.values(paths)).size===ids.length,"Duplicate IDs or missing stable paths");
 const allowed=["attribution","collection","date","date_type","id","metadata","record_type","reuse_notice","sources","status","summary","title"];
 for(const col of cols)req(keys(col,["id","scope","title"])&&/^[a-z][a-z0-9-]+$/.test(col.id)&&str(col.title)&&str(col.scope),"Invalid collection");
 for(const r of rows){
 req(keys(r,allowed)&&allowed.filter(k=>!["metadata","sources"].includes(k)).every(k=>str(r[k]))&&r.status==="Reviewed factual summary"&&names.has(r.collection),"Invalid row "+r.id);
 req(/^[A-Z0-9-]+$/.test(r.id)&&/^[a-f0-9]{24}$/.test(paths[r.id])&&str(scope[r.id]),"Invalid path/scope "+r.id);
 req((/^\d{4}–\d{4}$/.test(r.date)&&Number(r.date.slice(0,4))<=Number(r.date.slice(-4)))||(/^\d{4}(?:-\d{2}-\d{2})?$/.test(r.date)&&(!r.date.includes("-")||(!Number.isNaN(Date.parse(r.date))&&new Date(r.date).toISOString().slice(0,10)===r.date))),"Invalid date "+r.id);
 req(r.metadata&&typeof r.metadata==="object"&&!Array.isArray(r.metadata)&&Object.keys(r.metadata).every(k=>["author_display","conflict","locality"].includes(k)&&typeof r.metadata[k]==="string"),"Unexpected public metadata "+r.id);
 req(Array.isArray(r.sources)&&r.sources.length&&r.sources.every(s=>keys(s,["locator","source_id","title","url"])&&Object.values(s).every(str)&&/^https:\/\/[a-zA-Z0-9.-]+(?::[0-9]+)?(?:[/?#][^\s]*|$)$/.test(s.url)),"Invalid source "+r.id);
 }
 const nav=p=>`<header><div class="wrap mast"><a class="brand" href="${p}index.html">New Zealand<br><strong>National Heritage</strong></a><nav aria-label="Main navigation">${[["index.html","Home"],["collections.html","Collections"],["search.html","Search"],["research-directory.html","Research"],["learning.html","Learning"],["about.html","About"]].map(([u,t])=>`<a href="${p}${u}">${t}</a>`).join("")}</nav></div></header>`;
 const foot=p=>`<footer><div class="wrap foot"><div><strong>New Zealand National Heritage</strong><p>Independent digital heritage initiative. No official affiliation or endorsement.</p><p>AI-assisted research; original evidence and human review remain essential.</p></div><div class="footer-links">${[["methodology.html","Methodology"],["rights.html","Rights and privacy"],["corrections.html","Corrections and contact"],["accessibility.html","Accessibility"],["releases.html","Release history"],["datasets.html","Datasets"],["coverage.html","Collection coverage"],["timelines.html","Chronology"]].map(([u,t])=>`<a href="${p}${u}">${t}</a>`).join("")}</div></div></footer>`;
 const link=(r,p="")=>`${p}records/${paths[r.id]}.html`,label=r=>e(r.record_type.replaceAll("-"," "));
 const list=(rs,p="")=>rs.map(r=>`<li><a href="${link(r,p)}">${e(r.title)}</a> — ${e(r.date)} <span class="record-date">(${e(r.date_type)})</span></li>`).join("");
 for(const r of rows){
 const url=base+link(r),related=groups.get(r.collection).slice(0,5).filter(x=>x.id!==r.id).slice(0,4);
 const sources=r.sources.map(s=>`<li><a itemprop="citation" href="${e(s.url)}">${e(s.title)}</a><p class="source-locator">${e(s.locator)}<br><span class="record-date">Source ID: ${e(s.source_id)}</span></p></li>`).join("");
 const meta=Object.entries(r.metadata).map(([k,v])=>`<dt>${e({author_display:"Author",conflict:"Conflict",locality:"Locality"}[k])}</dt><dd>${e(v)}</dd>`).join("");
 out[link(r)]=`<!doctype html>
<html lang="en-NZ"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(r.title)} | ${name}</title><meta name="description" content="${e(r.summary)}"><link rel="canonical" href="${url}"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'"><link rel="stylesheet" href="../assets/site.css"><meta property="og:title" content="${e(r.title)}"><meta property="og:description" content="${e(r.summary)}"><meta property="og:type" content="article"><meta property="og:url" content="${url}"><meta property="og:site_name" content="${name}"><meta name="twitter:card" content="summary"></head><body><a class="skip" href="#main">Skip to main content</a>${nav("../")}<main id="main" tabindex="-1"><div class="wrap content"><nav class="crumbs" aria-label="Breadcrumb"><a href="../index.html">Home</a> / <a href="../collections.html">Collections</a> / <a href="../collections/${r.collection}.html">${e(names.get(r.collection))}</a></nav><article class="record-layout" itemscope itemtype="https://schema.org/CreativeWork"><header class="record-heading"><p class="eyebrow">${label(r)}</p><h1 itemprop="name">${e(r.title)}</h1><p class="lead" itemprop="description">${e(r.summary)}</p><p class="status">${e(r.status)}</p></header><div class="record-columns"><div class="record-body"><section><h2>Evidence and sources</h2><ul class="source-list">${sources}</ul></section><section><h2>Verification scope</h2><div class="notice"><p>${e(scope[r.id])}</p></div></section><section><h2>Attribution and reuse</h2><p>${e(r.attribution)}</p><p>${e(r.reuse_notice)}</p><p><a href="../rights.html">Rights and privacy policy</a></p></section><section><h2>Cite this record</h2><p class="citation" id="record-citation">${name}. ${e(r.title)}. Record ${e(r.id)}, v${version}. ${url}</p><button class="copy-action" id="copy-citation" type="button" hidden>Copy citation</button><p role="status" id="copy-status"></p></section></div><aside class="record-facts"><h2>Record details</h2><dl><dt>Permanent identifier</dt><dd itemprop="identifier">${e(r.id)}</dd><dt>Record date</dt><dd>${e(r.date)}</dd><dt>Date meaning</dt><dd>${e(r.date_type)}</dd><dt>Record type</dt><dd>${label(r)}</dd><dt>Collection</dt><dd><a href="../collections/${r.collection}.html">${e(names.get(r.collection))}</a></dd><dt>Dataset version</dt><dd itemprop="version">${version}</dd>${meta}</dl><p><a href="../corrections.html">Suggest a correction</a></p><p><a href="../datasets.html">Download the reviewed dataset</a></p></aside></div></article>${related.length?`<section class="record-related"><h2>More from this collection</h2><ul>${list(related,"../")}</ul><p>Listed together by collection, not a claim of a historical relationship.</p></section>`:""}</div></main>${foot("../")}<script src="../assets/citation.js" defer></script></body></html>\n`;
 }
 const manifest={format:2,total:rows.length,shards:[]};
 for(const col of cols){const rs=groups.get(col.id);for(let i=0;i<rs.length;i+=1000){const batch=rs.slice(i,i+1000),file=col.id+"-"+String(i/1000).padStart(5,"0")+".json";manifest.shards.push({collection:col.id,count:batch.length,file});out["data/search/"+file]=j(batch.map(r=>[r.id,r.title,r.summary,r.status,paths[r.id],r.metadata.author_display||"",r.metadata.conflict||"",r.date,r.metadata.locality||"",r.sources.flatMap(s=>[s.source_id,s.locator]),r.record_type,r.date_type,r.sources.map(s=>s.title).join(" · ")]));}}
 out["data/search-index.json"]=j(manifest);
 const rep=(h,re,v)=>{req(re.test(h),"Missing generated region "+re);return h.replace(re,()=>v)};
 const total=rows.length;
 let h=pages["coverage.html"];h=rep(h,/<p>\d+ records across \d+ of \d+ developing collections\.[\s\S]*?<\/p>/,`<p>${total} records across ${cols.filter(c=>counts.get(c.id)>0).length} of ${cols.length} developing collections. Zero means no reviewed public records in this release, not an absence of historical evidence.</p>`);h=rep(h,/<ul class="coverage-list">[\s\S]*?<\/ul>/,`<ul class="coverage-list">${cols.map(c=>`<li><a href="collections/${c.id}.html">${e(c.title)}</a><span>${counts.get(c.id)} records</span></li>`).join("")}</ul>`);out["coverage.html"]=h;
 h=pages["timelines.html"];h=rep(h,/<ol class="timeline-list">[\s\S]*?<\/ol>/,`<ol class="timeline-list">${rows.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)).map(r=>`<li><span class="record-date">${e(r.date)}</span><span class="record-date">${e(r.date_type)}</span><h3><a href="${link(r)}">${e(r.title)}</a></h3><p>${e(names.get(r.collection))}</p></li>`).join("")}</ol>`);out["timelines.html"]=h;
 h=pages["search.html"];h=rep(h,/<p id="count" role="status">[\s\S]*?<\/p>/,`<p id="count" role="status">${total} reviewed records</p>`);h=rep(h,/<details class="search-fallback">[\s\S]*?<\/details>/,`<details class="search-fallback"><summary>Browse all reviewed records without interactive search</summary><ul>${list(rows)}</ul></details>`);out["search.html"]=h;
 h=pages["index.html"];h=rep(h,/<p class="big">\d+<\/p><p>Reviewed public records<\/p>/,`<p class="big">${total}</p><p>Reviewed public records</p>`);h=rep(h,/<p class="big">\d+<\/p><p>Research initiatives in development<\/p>/,`<p class="big">${cols.length}</p><p>Research initiatives in development</p>`);h=rep(h,/All \d+ collections/,`All ${cols.length} collections`);h=rep(h,/<div class="feature-grid"><article class="collection">[\s\S]*?<\/div>/,`<div class="feature-grid">${["gallantry","antarctic","lost-voices","service-memory"].map(id=>cols.find(c=>c.id===id)).filter(Boolean).map(c=>`<article class="collection"><p class="eyebrow">${counts.get(c.id)?counts.get(c.id)+" reviewed records":"Research in development"}</p><h3><a href="collections/${c.id}.html">${e(c.title)}</a></h3><p>${e(c.scope)}</p></article>`).join("")}</div>`);h=rep(h,/<div class="feature-grid"><article class="feature-record">[\s\S]*?<\/div>/,`<div class="feature-grid">${cols.filter(c=>counts.get(c.id)).map(c=>groups.get(c.id)[0]).slice(0,4).map(r=>`<article class="feature-record"><p class="eyebrow">${e(names.get(r.collection))}</p><h3><a href="${link(r)}">${e(r.title)}</a></h3><p class="record-date">${e(r.date_type)} · ${e(r.date)}</p><p>${e(r.summary)}</p><p class="status">${e(r.status)}</p></article>`).join("")}</div>`);out["index.html"]=h;
 h=pages["collections.html"];h=rep(h,/<div class="grid">[\s\S]*?<\/div>/,`<div class="grid">${cols.map(c=>`<article class="collection"><p class="eyebrow">${counts.get(c.id)?counts.get(c.id)+" reviewed records":"Research in development"}</p><h2><a href="collections/${c.id}.html">${e(c.title)}</a></h2><p>${e(c.scope)}</p><span class="status">In development</span></article>`).join("")}</div>`);out["collections.html"]=h;
 out["data/public-coverage.json"]=j({dataset_version:version,total,collections:cols.map(c=>({id:c.id,count:counts.get(c.id)}))});return out;
}
function militaryEvidenceNav(id){
 return ['service-memory','war-dead','military-families'].includes(id)?`<section class="notice"><h2>Search and compare archival evidence</h2><p><a href="../search.html?research-collection=${id}#unified-discovery">Search relevant historical names and reviewed records</a> · <a href="../search.html#evidence-explorer">Compare related source references</a>. Institutional finding aids are research pathways, not verified biographies or independent proof of identity.</p></section>`:'';
}
function collectionPage(html,id,rows,paths){
 const nav=militaryEvidenceNav(id);if(nav)html=html.replace(nav,'');
 const e=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
 const records=rows.filter(r=>r.collection===id),n=records.length;
 const region=`<!-- BEGIN GENERATED COLLECTION RECORDS --><section class="collection-records" aria-labelledby="collection-records-heading"><div class="section-heading"><div><p class="eyebrow">Published evidence</p><h2 id="collection-records-heading">Reviewed records (${n})</h2></div><a class="editorial-link" href="../search.html?collection=${id}">Search this collection</a></div>${n?`<p>These reviewed summaries link to their source references, verification limits and item-specific rights. The collection is not a complete historical register.</p><div class="feature-grid">${records.map(r=>`<article class="feature-record"><p class="eyebrow">${e(r.record_type.replaceAll("-"," "))}</p><h3><a href="../records/${paths[r.id]}.html">${e(r.title)}</a></h3><p class="record-date">${e(r.date_type)} · ${e(r.date)}</p><p>${e(r.summary)}</p><p class="status">${e(r.status)}</p></article>`).join("")}</div>`:`<div class="notice"><strong>Research in development</strong><p>No reviewed public records have been released for this collection yet. This does not mean that relevant historical evidence is absent. Use the external research guidance below to begin exploring.</p></div>`}</section><!-- END GENERATED COLLECTION RECORDS -->`;
 const marked=/<!-- BEGIN GENERATED COLLECTION RECORDS -->[\s\S]*?<!-- END GENERATED COLLECTION RECORDS -->/;
 if(marked.test(html))return html.replace(marked,()=>region);
 const old=/<p class="lead">[\s\S]*?<\/p>([\s\S]*?)(?=<p><a href="\.\.\/search\.html\?collection=)/;
 if(!old.test(html))throw Error("Collection block not found: "+id);
 let next=html.replace(old,(all,between)=>all.slice(0,all.length-between.length)+region);
 next=next.replace(/<section class="wrap content">/,`<section class="wrap content collection-page"><nav class="crumbs" aria-label="Breadcrumb"><a href="../index.html">Home</a> / <a href="../collections.html">Collections</a></nav>`);
 next=next.replace(/<p><a href="\.\.\/search\.html\?collection=[^"]+">Search this collection<\/a> · <a href="\.\.\/collections\.html">All collections<\/a><\/p>/,'<p class="collection-back"><a href="../collections.html">Browse all collections</a> · <a href="../coverage.html">Research coverage and limitations</a></p>');
 return next;
}
function datasetPage(html,rows,release){
 const e=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
 const region=`<!-- BEGIN GENERATED DATASET --><section class="wrap content" itemscope itemtype="https://schema.org/Dataset"><p class="eyebrow">Open research · Version ${e(release.dataset_version)}</p><h1 itemprop="name">New Zealand National Heritage — reviewed historical records dataset</h1><p class="lead" itemprop="description">Evidence-linked New Zealand historical summaries covering military service, correspondence, gallantry, remembrance and other heritage collections, with original source references and verification limits for research, education and responsible reuse.</p><p>Published by <span itemprop="publisher" itemscope itemtype="https://schema.org/Organization"><a itemprop="url" href="index.html"><span itemprop="name">New Zealand National Heritage</span></a></span>, an independent digital heritage initiative. Free public access.</p><meta itemprop="isAccessibleForFree" content="true"><meta itemprop="inLanguage" content="en-NZ"><meta itemprop="keywords" content="New Zealand history, historical records, military history, historical correspondence, genealogy, heritage research, source references"><link itemprop="url" href="https://gmdl74.github.io/nz-national-heritage/datasets.html"><div class="dataset-overview"><div><p class="eyebrow">Reviewed public records</p><p class="dataset-total">${rows.length}</p></div><div><p class="eyebrow">Dataset version</p><p class="dataset-total" itemprop="version">${e(release.dataset_version)}</p></div></div><h2>Download the reviewed data</h2><p>Use the JSON format for structured research and the CSV format for spreadsheet analysis. The private evidence library is not a public download.</p><div class="feature-grid"><article class="collection" itemprop="distribution" itemscope itemtype="https://schema.org/DataDownload"><h3><a itemprop="contentUrl" href="data/records.json" download>Download JSON</a></h3><meta itemprop="encodingFormat" content="application/json"><p>Structured records and source references.</p></article><article class="collection" itemprop="distribution" itemscope itemtype="https://schema.org/DataDownload"><h3><a itemprop="contentUrl" href="data/records.csv" download>Download CSV</a></h3><meta itemprop="encodingFormat" content="text/csv"><p>Spreadsheet-compatible reviewed summaries.</p></article></div><h2>Educational supplement — Lost Voices 1.2.0</h2><p>Thirteen source-guide examples: <a href="data/lv01-source-guide-v1.2.0.json">JSON</a> · <a href="data/lv01-source-guide-v1.2.0.csv">CSV</a> · <a href="guides/lost-voices-south-african-war.html">read the guide</a>. Separate from the historical record dataset.</p><h2>Educational supplement — Lost Voices 1.1.0 (preserved)</h2><p>Eleven source-guide examples: <a href="data/lv01-source-guide-v1.1.0.json">JSON</a> · <a href="data/lv01-source-guide-v1.1.0.csv">CSV</a> · <a href="guides/lost-voices-south-african-war.html">read the guide</a>. Separate from the historical record dataset.</p><h2>Educational supplement — Lost Voices 1.0.0 (preserved)</h2><p>Nine source-guide examples, separate from the historical record dataset: <a href="data/lv01-source-guide-v1.json">JSON</a> · <a href="data/lv01-source-guide-v1.csv">CSV</a> · <a href="guides/lost-voices-south-african-war.html">read the guide</a>.</p><h2>Citation and reproducibility</h2><p>See the <a href="data/verification-scope.json">verification scope register</a>, <a href="docs/data-dictionary.md">data dictionary</a>, <a href="data/release.json">version metadata</a>, <a href="data/public-coverage.json">coverage data</a> and <a href="releases.html">release history</a>. Cite the precise dataset version, record ID and original source locator.</p><h2>Rights and preservation</h2><p>Each record includes attribution and reuse notices. Third-party material retains its original rights; no blanket licence is asserted. See the <a href="rights.html">rights policy</a> and <a href="docs/preservation.md">preservation and deposit procedure</a>. A DOI will be listed only after successful registration.</p></section><!-- END GENERATED DATASET -->`;
 const mark=/<!-- BEGIN GENERATED DATASET -->[\s\S]*?<!-- END GENERATED DATASET -->/;
 if(mark.test(html))return html.replace(mark,()=>region);
 if(!/<main id="main" tabindex="-1">[\s\S]*?<\/main>/.test(html))throw Error("Dataset main missing");
 return html.replace(/<main id="main" tabindex="-1">[\s\S]*?<\/main>/,()=>`<main id="main" tabindex="-1">${region}</main>`);
}
function makeSitemap(staticPages,cols,rows,paths,release){
 const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
 const all=[...new Set(["",...staticPages.filter(p=>p!=="index.html"&&p!=="404.html"),...cols.map(c=>"collections/"+c.id+".html"),...rows.map(r=>"records/"+paths[r.id]+".html")])].sort();
 return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map(p=>`  <url><loc>${esc(release.site_url+p)}</loc></url>`).join("\n")}\n</urlset>\n`;
}
function exhibitPage(rows,cols,paths,release){
 const e=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
 const groups=cols.map(col=>({col,records:rows.filter(r=>r.collection===col.id)})).filter(g=>g.records.length);
 const nav=[["index.html","Home"],["collections.html","Collections"],["search.html","Search"],["research-directory.html","Research"],["learning.html","Learning"],["about.html","About"]].map(([u,t])=>`<a href="${u}">${t}</a>`).join("");
 const sections=groups.map(({col,records})=>`<section class="exhibit-section" aria-labelledby="exhibit-${e(col.id)}"><div class="section-heading"><div><p class="eyebrow">${records.length} reviewed records</p><h2 id="exhibit-${e(col.id)}">${e(col.title)}</h2></div><a href="collections/${e(col.id)}.html">Collection scope</a></div><p class="lead">${e(col.scope)}</p><div class="feature-grid">${records.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)).map(r=>`<article class="feature-record"><p class="eyebrow">${e(r.record_type.replaceAll("-"," "))}</p><h3><a href="records/${paths[r.id]}.html">${e(r.title)}</a></h3><p class="record-date">${e(r.date_type)} · ${e(r.date)}</p><p>${e(r.summary)}</p><p class="status">${e(r.status)}</p><p><a href="records/${paths[r.id]}.html">Evidence, verification and sources</a></p></article>`).join("")}</div></section>`).join("");
 return `<!doctype html>
<html lang="en-NZ"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Stories from the archive | New Zealand National Heritage</title><meta name="description" content="Thematic reading rooms presenting reviewed historical records with original sources and verification limits."><link rel="canonical" href="${release.site_url}exhibitions.html"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'"><link rel="stylesheet" href="assets/site.css"><meta property="og:title" content="Stories from the archive"><meta property="og:description" content="Read reviewed records with original-source references."><meta property="og:url" content="${release.site_url}exhibitions.html"></head><body><a class="skip" href="#main">Skip to main content</a><header><div class="wrap mast"><a class="brand" href="index.html">New Zealand<br><strong>National Heritage</strong></a><nav aria-label="Main navigation">${nav}</nav></div></header><main id="main" tabindex="-1"><section class="hero"><div class="wrap"><p class="eyebrow">Thematic reading rooms</p><h1>Stories from the archive</h1><p class="lead">Explore selected themes through the published historical evidence. These reading rooms reuse the reviewed archive summaries; they are not complete exhibitions or new biographical findings.</p><p><a class="secondary" href="collections.html">Browse collections</a></p></div></section><div class="wrap content">${sections||'<p>No reviewed records are available for a reading room yet.</p>'}<section class="notice"><h2>Read the evidence critically</h2><p>Each record identifies its original source and the limits of inspection. A document’s publication date or an honours announcement is not necessarily the date of the events it describes. Compare sources, follow locators and retain uncertainty.</p><p><a href="guides/primary-source.html">Primary-source worksheet</a> · <a href="methodology.html">Research methodology</a></p></section></div></main><footer><div class="wrap foot"><div><strong>New Zealand National Heritage</strong><p>Independent digital heritage initiative. No official affiliation or endorsement.</p><p>AI-assisted research; original evidence and human review remain essential.</p></div><div class="footer-links"><a href="methodology.html">Methodology</a><a href="rights.html">Rights and privacy</a><a href="corrections.html">Corrections and contact</a><a href="accessibility.html">Accessibility</a><a href="datasets.html">Datasets</a><a href="coverage.html">Collection coverage</a></div></div></footer></body></html>\n`;
}
const fs=require('node:fs'),path=require('node:path');
const {validateMedia,renderMedia}=require('./media.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const pages=Object.fromEntries(['coverage.html','timelines.html','search.html','index.html','collections.html'].map(p=>[p,read(p)]));
const outputs=generate(json('data/records.json'),json('data/collections.json'),json('data/verification-scope.json'),json('data/record-paths.json'),json('data/release.json'),pages);
const publicRows=json('data/records.json'),publicPaths=json('data/record-paths.json');
for(const col of json('data/collections.json')){const p='collections/'+col.id+'.html';outputs[p]=collectionPage(read(p),col.id,publicRows,publicPaths);}
outputs['datasets.html']=datasetPage(read('datasets.html'),json('data/records.json'),json('data/release.json'));
const staticPages=[...fs.readdirSync(root).filter(p=>p.endsWith('.html')&&!/^google[a-f0-9]+\.html$/i.test(p)),...fs.readdirSync(path.join(root,'guides')).filter(p=>p.endsWith('.html')).map(p=>'guides/'+p)];
outputs['sitemap.xml']=makeSitemap([...staticPages,'visual-archive.html','education/index.html','collections/forgotten-gallantry.html'],json('data/collections.json'),json('data/records.json'),json('data/record-paths.json'),json('data/release.json'));
outputs['exhibitions.html']=exhibitPage(publicRows,json('data/collections.json'),publicPaths,json('data/release.json'));
const media=validateMedia(json('data/media.json'),publicRows,root);
for(const r of publicRows){const p='records/'+publicPaths[r.id]+'.html',content=renderMedia(media,r.id);if(content)outputs[p]=outputs[p].replace('</div></article>',()=>content+'</div></article>');}
const {discovery}=require('./discovery.cjs');
Object.assign(outputs,discovery(publicRows,json('data/collections.json'),publicPaths,json('data/release.json'),json('data/places.json'),read('maps.html')));
const {learningResources}=require('./learning.cjs');
Object.assign(outputs,learningResources(publicRows,json('data/verification-scope.json'),publicPaths,json('data/release.json'),read('learning.html')));
const {relationshipResources}=require('./relationships.cjs');
Object.assign(outputs,relationshipResources(publicRows,json('data/places.json'),publicPaths,json('data/release.json'),read('maps.html')));
const {galleryMarkup,validateGallery}=require('./gallery.cjs');
const gallery=validateGallery(json('data/photograph-gallery.json'),json('data/places.json'),root);
outputs['maps.html']=outputs['maps.html'].replace('</section></main>',()=>galleryMarkup(gallery)+'</section></main>');
const {mapPresentation}=require('./map-presentation.cjs');
outputs['maps.html']=mapPresentation(outputs['maps.html'],json('data/places.json'));
const {validateEditorial,validateResponsive,editorialOutputs}=require('./editorial.cjs');
const visuals=validateEditorial(json('data/editorial-visuals.json'),publicRows,json('data/collections.json'),root);
const variants=validateResponsive(json('data/responsive-visuals.json'),[...visuals,...gallery],root);
editorialOutputs(outputs,visuals,gallery,publicRows,json('data/collections.json'),publicPaths,json('data/release.json'),read,variants);
// Add approved images already displayed on the visual archive to the existing sitemap.
// Keep the page URL count unchanged; no unapproved media or external source URLs.
{
 const site=json('data/release.json').site_url;
 const imageFiles=[...new Set([...visuals,...gallery].filter(p=>p.publication_status==='approved').map(p=>p.file))].sort();
 const landing=outputs['visual-archive.html'];
 for(const file of imageFiles){
  if(!/^assets\/(?:editorial|photos)\/[a-z0-9-]+\.jpg$/.test(file)||!landing.includes('src="'+file+'"'))throw Error('Image sitemap: missing or unsafe approved image '+file);
 }
 const target='<url><loc>'+site+'visual-archive.html</loc></url>';
 const xml=outputs['sitemap.xml'];
 if(!xml.includes(target))throw Error('Image sitemap: missing visual archive URL');
 outputs['sitemap.xml']=xml.replace('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">').replace(target,'<url><loc>'+site+'visual-archive.html</loc>'+imageFiles.map(f=>'<image:image><image:loc>'+site+f+'</image:loc></image:image>').join('')+'</url>');
}

const {recordPresentation}=require('./record-presentation.cjs');
for(const r of publicRows){const p='records/'+publicPaths[r.id]+'.html';outputs[p]=recordPresentation(outputs[p],r,publicPaths[r.id]);}
const {peopleDirectory}=require('./people-directory.cjs');
outputs['people.html']=peopleDirectory(outputs['people.html'],publicRows,publicPaths,json('data/collections.json'),visuals,variants);
const {chronology}=require('./chronology.cjs');
outputs['timelines.html']=chronology(outputs['timelines.html'],publicRows,json('data/collections.json'),publicPaths);
const {readingRooms}=require('./reading-rooms.cjs');
outputs['exhibitions.html']=readingRooms(outputs['exhibitions.html'],publicRows,json('data/collections.json'),visuals,gallery,variants);
const {featuredStories}=require('./featured-stories.cjs');
outputs['exhibitions.html']=featuredStories(outputs['exhibitions.html'],publicRows,publicPaths,json('data/verification-scope.json'));
// Owner-authorised, separate public research feature; not part of reviewed record totals.
outputs['exhibitions.html']=outputs['exhibitions.html'].replace('<section class="room-directory" aria-labelledby="room-directory-title">',()=>"<section class=\"room-directory\" aria-labelledby=\"long-tan-feature\"><p class=\"eyebrow\">Independent research feature · Vietnam War</p><h2 id=\"long-tan-feature\"><a href=\"long-tan.html\">New Zealand at Long Tan — 18 August 1966</a></h2><p>Explore the three named New Zealand observation-party members, the wider contribution of 161 Field Battery, original sources and six bounded research summaries with downloadable data. Based on Gary Mitchell’s ongoing research.</p></section><section class=\"room-directory\" aria-labelledby=\"room-directory-title\">");
const {publicationLibrary}=require('./publications.cjs');
outputs['publications.html']=publicationLibrary(read('publications.html'),json('data/publication-projects.json'),publicRows,publicPaths,json('data/collections.json'),visuals,variants,json('data/lv01-source-guide-v1.json'));
const {researchDownloads}=require('./research-downloads.cjs');
Object.assign(outputs,researchDownloads(publicRows,json('data/verification-scope.json'),publicPaths,json('data/release.json')));
function addIcon(p,h){if(/<link\b[^>]*\brel=["']icon["']/i.test(h))return h;if(!h.includes("</head>"))throw Error("No HTML head: "+p);const prefix=p==="404.html"?"/nz-national-heritage/":p.includes("/")?"../":"";return h.replace("</head>",`<link rel="icon" type="image/svg+xml" href="${prefix}assets/heritage-icon.svg"></head>`);}
for(const p of new Set([...staticPages,...Object.keys(outputs).filter(p=>p.endsWith('.html'))])) outputs[p]=addIcon(p,outputs[p]??read(p));
const {browsePresentation}=require('./browse.cjs');
for(const p of ['index.html','visual-archive.html']) outputs[p]=browsePresentation(p,outputs[p]);
const {siteShell}=require('./site-shell.cjs');
for(const p of Object.keys(outputs).filter(p=>p.endsWith('.html'))) outputs[p]=siteShell(p,outputs[p]);
const {searchStylesheet,searchStylesheetLink}=require('./search-style.cjs');
outputs['search.html']=searchStylesheetLink(outputs['search.html']);
outputs['assets/search.css']=searchStylesheet(read('assets/site.css'));
// Military institutional finding aids are navigation, not reviewed historical records.
for (const [id,block] of [["service-memory","<div class=\"notice\"><p>Search by name: <a href=\"search.html#ww1-name-search\">WWI Roll of Honour name search</a> (7,196 source-listed entries) · <a href=\"search.html#rnzaf-name-search\">RNZAF deceased personnel name search</a> (3,965 entries).</p><p>For the other military collections, use the <a href=\"research-directory.html#nominal-roll-finding-aid\">2NZEF nominal roll finding aid</a>, <a href=\"research-directory.html#pow-reference-index\">WWII prisoner-of-war register</a> and <a href=\"research-directory.html#german-pow-reference-index\">German captivity register</a>, or <a href=\"research-directory.html#military-dataset-library\">search original provider datasets locally</a>. These licensed institutional indexes are research leads, not additional reviewed biographies; a shared name does not establish identity.</p></div>"],["war-dead","<div class=\"notice\"><p>Research pathways: <a href=\"search.html#ww1-name-search\">WWI Roll of Honour name search</a> (7,196 source-listed entries) · <a href=\"search.html#rnzaf-name-search\">RNZAF deceased personnel name search</a> (3,965 entries). These licensed institutional indexes are research leads, not additional reviewed biographies; a shared name does not establish identity. Inclusion does not establish a memorial omission.</p></div>"],["military-families","<div class=\"notice\"><p>Search by name: <a href=\"search.html#ww1-name-search\">WWI Roll of Honour name search</a> (7,196 source-listed entries) · <a href=\"search.html#rnzaf-name-search\">RNZAF deceased personnel name search</a> (3,965 entries).</p><p>For the other military collections, use the <a href=\"research-directory.html#nominal-roll-finding-aid\">2NZEF nominal roll finding aid</a>, <a href=\"research-directory.html#pow-reference-index\">WWII prisoner-of-war register</a> and <a href=\"research-directory.html#german-pow-reference-index\">German captivity register</a>, or <a href=\"research-directory.html#military-dataset-library\">search original provider datasets locally</a>. These licensed institutional indexes are research leads, not additional reviewed biographies; a shared name does not establish identity.</p></div>"]]) {
 const html=outputs['exhibitions.html'];const start=html.indexOf('id="exhibit-'+id+'"');const at=html.indexOf('<h3 class="room-subhead">Selected records</h3>',start);
 if(start<0||at<0)throw Error('Missing military reading room '+id);
 outputs['exhibitions.html']=html.slice(0,at)+block+html.slice(at);
}
for(const id of ['service-memory','war-dead','military-families']){
 const p='collections/'+id+'.html',marker='<!-- BEGIN GENERATED COLLECTION RECORDS -->';
 if(!outputs[p].includes(marker))throw Error('Missing collection marker '+id);
 outputs[p]=outputs[p].replace(marker,militaryEvidenceNav(id)+marker);
}
const {personnelResearchLinks}=require('./personnel-research-links.cjs');
for(const p of ["people.html","datasets.html","exhibitions.html","collections/service-memory.html","collections/military-families.html","research-directory.html"]) outputs[p]=personnelResearchLinks(p,outputs[p]);
// Keep the independently authored Forgotten Gallantry landing page discoverable without changing dataset counts.
for (const [p,anchor,block,position] of [
  [
    "index.html",
    "<p>Research the evidence behind New Zealand-associated gallantry and bravery awards.</p>",
    "<p><a href=\"collections/forgotten-gallantry.html\">Explore the New Zealand Forgotten Gallantry Project</a> — new research programme.</p>",
    "after"
  ],
  [
    "collections.html",
    "<div class=\"grid\"><article class=\"collection\">",
    "<section aria-labelledby=\"forgotten-gallantry-programme\"><h2 id=\"forgotten-gallantry-programme\">New research programme</h2><article class=\"collection\"><p class=\"eyebrow\">Gallantry and Bravery Archive · In development</p><h3><a href=\"collections/forgotten-gallantry.html\">The New Zealand Forgotten Gallantry Project</a></h3><p>Recovering acts of military courage that never received recognition, were overlooked or have disappeared from public memory.</p><p class=\"status\">No reviewed cases published yet</p></article></section>",
    "before"
  ],
  [
    "collections/gallantry.html",
    "<!-- BEGIN EDITORIAL VISUAL -->",
    "<section aria-labelledby=\"forgotten-gallantry-link\"><p class=\"eyebrow\">Related research programme</p><h2 id=\"forgotten-gallantry-link\"><a href=\"forgotten-gallantry.html\">The New Zealand Forgotten Gallantry Project</a></h2><p>Recover documented acts of military courage beyond awarded-medal records, including unresolved recognition outcomes and overlooked accounts.</p></section>",
    "before"
  ]
]) {
 const clean=outputs[p].replace(block,'');
 if(!clean.includes(anchor))throw Error('Missing Forgotten Gallantry navigation anchor: '+p);
 outputs[p]=clean.replace(anchor,()=>position==='after'?anchor+block:block+anchor);
}
const check=process.argv.includes('--check');const expected=new Set(Object.keys(outputs));
for(const dir of ['records','data/search']) for(const file of fs.readdirSync(path.join(root,dir))) if((dir==='records'?file.endsWith('.html'):file.endsWith('.json'))&&!expected.has(dir+'/'+file)) throw Error('Stale generated file; review withdrawal/redirect before removing: '+dir+'/'+file);
for(const [p,v] of Object.entries(outputs)){const target=path.join(root,p);if(check){if(!fs.existsSync(target)||read(p)!==v)throw Error('Generated output differs: '+p);}else {fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,v);}}
console.log((check?'PASS: deterministic public output verified: ':'Generated public output: ')+expected.size+' files');
