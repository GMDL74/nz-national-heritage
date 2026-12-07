'use strict';
// Cite the public archive summary, not the historical document it describes.
const citationLine=v=>String(v??'').replace(/[\r\n\t]+/g,' ').trim();
function citationFormats({title,id,version,url,scope}){
 const clean=citationLine, bib=v=>clean(v).replace(/[\\{}%&#_$^~]/g,x=>({'\\':'\\textbackslash{}','^':'\\textasciicircum{}','~':'\\textasciitilde{}'}[x]??'\\'+x));
 if(!/^[A-Z0-9-]+$/.test(id)||!/^\d+\.\d+\.\d+$/.test(version)||!/^https:\/\/gmdl74\.github\.io\/nz-national-heritage\/records\/[a-f0-9]{24}\.html$/.test(url))throw Error('Invalid public citation metadata');
 const note='Reviewed archive summary; record '+id+'; dataset v'+version+'. Verification scope: '+clean(scope);
 return {ris:['TY  - ELEC','TI  - '+clean(title),'AU  - New Zealand National Heritage,','ID  - '+id,'ET  - '+version,'UR  - '+url,'N1  - '+note,'ER  - ',''].join('\r\n'),bib:'@misc{NZNH-'+id+',\n  author = {{New Zealand National Heritage}},\n  title = {'+bib(title)+'},\n  url = {'+url+'},\n  note = {'+bib(note)+'}\n}\n'};
}
// Portable public evidence snapshot. No source downloads or private research storage.
function evidenceSnapshot(data,sources){
 citationFormats(data);
 if(![data.title,data.scope,data.summary,data.citation,data.attribution,data.reuse_notice].every(v=>typeof v==='string'&&v.trim())||!Array.isArray(sources)||!sources.length)throw Error('Missing public evidence metadata');
 const refs=sources.map(s=>{
  if(!s||![s.source_id,s.title,s.locator,s.url].every(v=>typeof v==='string'&&v.trim())||!/^[A-Za-z0-9-]+$/.test(s.source_id))throw Error('Invalid public source reference');
  const u=new URL(s.url);if(u.protocol!=='https:'||u.username||u.password)throw Error('Unsafe public source URL');
  return {source_id:s.source_id,title:s.title,locator:s.locator,url:s.url};
 });
 return {schema_version:'1.0.0',type:'public-record-evidence-snapshot',dataset_version:data.version,record_id:data.id,record_url:data.url,title:data.title,summary:data.summary,verification_scope:data.scope,citation:data.citation,attribution:data.attribution,reuse_notice:data.reuse_notice,sources:refs,limitations:'Reviewed public summary and source locators only. Not original source files, a full archival transcription or independent verification. Original source rights apply.'};
}
function evidenceSources(doc){
 return [...doc.querySelectorAll('#record-evidence .source-list > li')].map(li=>{
  const a=li.querySelector('a[itemprop="citation"]'),p=li.querySelector('.source-locator'),id=p?.querySelector('.record-date');
  if(!a||!p||!id||!id.textContent.startsWith('Source ID: '))throw Error('Missing public source markup');
  const locator=[];for(const n of p.childNodes){if(n===id||n.nodeName==='BR')break;locator.push(n.textContent);}
  return {source_id:id.textContent.slice(11).trim(),title:a.textContent.trim(),locator:locator.join('').trim(),url:a.getAttribute('href')};
 });
}
function correctionMail(data){
 citationFormats(data);
 const subject='Historical record enquiry — '+data.id;
 const body=['Record: '+data.id,'Dataset version: '+data.version,'Public record URL: '+data.url,'','Concern or proposed correction:','','Public source reference and locator:','','Requested outcome:','','For privacy or rights concerns, describe the issue briefly and request a suitable transfer method. Do not include restricted evidence or unnecessary personal details.'].join('\n');
 return 'mailto:nznationalheritage@gmail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}

// Opt-in, local-only record history. No titles, timestamps, queries or personal notes are stored.
const recentKey='nz-national-heritage.recent-records.v1',recentOptInKey='nz-national-heritage.recent-enabled.v1';
function normaliseRecent(ids){
 return Array.isArray(ids)?[...new Set(ids.filter(id=>typeof id==='string'&&/^[A-Z0-9-]{1,80}$/.test(id)))].slice(0,12):[];
}
function rememberRecord(storage,id){
 try{
  if(storage.getItem(recentOptInKey)!=='yes'||typeof id!=='string'||!(/^[A-Z0-9-]{1,80}$/.test(id)))return false;
  let old=[];try{old=normaliseRecent(JSON.parse(storage.getItem(recentKey)||'[]'));}catch{}
  storage.setItem(recentKey,JSON.stringify(normaliseRecent([id,...old])));
  return true;
 }catch{return false;}
}
if(typeof module!=='undefined'&&module.exports)module.exports={citationFormats,correctionMail,normaliseRecent,rememberRecord,recentKey,recentOptInKey,evidenceSnapshot,evidenceSources};
if(typeof document!=='undefined'){
 const b=document.getElementById('copy-citation'),c=document.getElementById('record-citation'),s=document.getElementById('copy-status');
 if(b&&c&&s){
  if(navigator.clipboard&&window.isSecureContext){b.hidden=false;b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(c.textContent.trim());s.textContent='Citation copied.';}catch{s.textContent='Copy unavailable. Select the citation text to copy it manually.';}});}
  try{
   const text=selector=>document.querySelector(selector)?.textContent.trim()||'';
   const data={title:text('h1[itemprop="name"]'),id:text('[itemprop="identifier"]'),version:text('[itemprop="version"]'),url:document.querySelector('link[rel="canonical"]')?.href,scope:text('#record-verification .notice')};
   if(!data.title||!data.scope)throw Error('Missing metadata');
   const formats=citationFormats(data);try{rememberRecord(window.localStorage,data.id);}catch{}
   const group=document.createElement('div');group.className='v2-citation-actions';
   const hint=document.createElement('p');hint.textContent='Export a citation for this reviewed summary, including its dataset version and verification scope. Cite the original historical source separately.';group.append(hint);
   for(const [key,label,mime] of [['ris','Download RIS','application/x-research-info-systems'],['bib','Download BibTeX','application/x-bibtex']]){
    const button=document.createElement('button');button.type='button';button.textContent=label;
    button.addEventListener('click',()=>{try{const url=URL.createObjectURL(new Blob([formats[key]],{type:mime+';charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='NZNH-'+data.id+'.'+key;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);s.textContent='Citation export prepared.';}catch{s.textContent='Export unavailable. Copy the visible citation instead.';}});
    group.append(button);
    }
   // Optional extra export: incomplete evidence does not disable existing citations.
   try{
    const snapshot=evidenceSnapshot({...data,summary:text('p[itemprop="description"]'),citation:c.textContent.trim(),attribution:text('#record-rights > p:nth-of-type(1)'),reuse_notice:text('#record-rights > p:nth-of-type(2)')},evidenceSources(document));
    const button=document.createElement('button');button.type='button';button.textContent='Download evidence snapshot (JSON)';
    button.addEventListener('click',()=>{try{const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)+'\n'],{type:'application/json;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='NZNH-'+data.id+'-v'+data.version+'-evidence.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);s.textContent='Public evidence snapshot prepared.';}catch{s.textContent='Evidence export unavailable. Use the visible sources and citation instead.';}});
    group.append(button);
   }catch{/* Never create an incomplete evidence snapshot. */}
   const related=document.createElement('p'),correction=document.createElement('a'),history=document.createElement('a');
   correction.href=correctionMail(data);correction.textContent='Prepare a record-specific correction email';
   history.href='../releases.html';history.textContent='Dataset release history';
   const resume=document.createElement('a');resume.href='../search.html#recently-viewed';resume.textContent='Recently viewed records';
   related.append(correction,document.createTextNode(' · '),history,document.createTextNode(' · '),resume);group.append(related);s.before(group);
  }catch{/* Keep the original citation and copy control available. */}
 }
}
