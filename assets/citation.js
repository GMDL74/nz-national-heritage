'use strict';
// Cite the public archive summary, not the historical document it describes.
const citationLine=v=>String(v??'').replace(/[\r\n\t]+/g,' ').trim();
function citationFormats({title,id,version,url,scope}){
 const clean=citationLine, bib=v=>clean(v).replace(/[\\{}%&#_$^~]/g,x=>({'\\':'\\textbackslash{}','^':'\\textasciicircum{}','~':'\\textasciitilde{}'}[x]??'\\'+x));
 if(!/^[A-Z0-9-]+$/.test(id)||!/^\d+\.\d+\.\d+$/.test(version)||!/^https:\/\/gmdl74\.github\.io\/nz-national-heritage\/records\/[a-f0-9]{24}\.html$/.test(url))throw Error('Invalid public citation metadata');
 const note='Reviewed archive summary; record '+id+'; dataset v'+version+'. Verification scope: '+clean(scope);
 return {ris:['TY  - ELEC','TI  - '+clean(title),'AU  - New Zealand National Heritage,','ID  - '+id,'ET  - '+version,'UR  - '+url,'N1  - '+note,'ER  - ',''].join('\r\n'),bib:'@misc{NZNH-'+id+',\n  author = {{New Zealand National Heritage}},\n  title = {'+bib(title)+'},\n  url = {'+url+'},\n  note = {'+bib(note)+'}\n}\n'};
}
function correctionMail(data){
 citationFormats(data);
 const subject='Historical record enquiry — '+data.id;
 const body=['Record: '+data.id,'Dataset version: '+data.version,'Public record URL: '+data.url,'','Concern or proposed correction:','','Public source reference and locator:','','Requested outcome:','','For privacy or rights concerns, describe the issue briefly and request a suitable transfer method. Do not include restricted evidence or unnecessary personal details.'].join('\n');
 return 'mailto:nznationalheritage@gmail.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
if(typeof module!=='undefined'&&module.exports)module.exports={citationFormats,correctionMail};
if(typeof document!=='undefined'){
 const b=document.getElementById('copy-citation'),c=document.getElementById('record-citation'),s=document.getElementById('copy-status');
 if(b&&c&&s){
  if(navigator.clipboard&&window.isSecureContext){b.hidden=false;b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(c.textContent.trim());s.textContent='Citation copied.';}catch{s.textContent='Copy unavailable. Select the citation text to copy it manually.';}});}
  try{
   const text=selector=>document.querySelector(selector)?.textContent.trim()||'';
   const data={title:text('h1[itemprop="name"]'),id:text('[itemprop="identifier"]'),version:text('[itemprop="version"]'),url:document.querySelector('link[rel="canonical"]')?.href,scope:text('#record-verification .notice')};
   if(!data.title||!data.scope)throw Error('Missing metadata');
   const formats=citationFormats(data),group=document.createElement('div');group.className='v2-citation-actions';
   const hint=document.createElement('p');hint.textContent='Export a citation for this reviewed summary, including its dataset version and verification scope. Cite the original historical source separately.';group.append(hint);
   for(const [key,label,mime] of [['ris','Download RIS','application/x-research-info-systems'],['bib','Download BibTeX','application/x-bibtex']]){
    const button=document.createElement('button');button.type='button';button.textContent=label;
    button.addEventListener('click',()=>{try{const url=URL.createObjectURL(new Blob([formats[key]],{type:mime+';charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='NZNH-'+data.id+'.'+key;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);s.textContent='Citation export prepared.';}catch{s.textContent='Export unavailable. Copy the visible citation instead.';}});
    group.append(button);
    }
   const related=document.createElement('p'),correction=document.createElement('a'),history=document.createElement('a');
   correction.href=correctionMail(data);correction.textContent='Prepare a record-specific correction email';
   history.href='../releases.html';history.textContent='Dataset release history';
   related.append(correction,document.createTextNode(' · '),history);group.append(related);s.before(group);
  }catch{/* Keep the original citation and copy control available. */}
 }
}
