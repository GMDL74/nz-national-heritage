/* Unified discovery: reviewed records and institutional finding aids stay distinct. */
(function(){
'use strict';
const normalize=v=>String(v??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,"'").replace(/\s+/g,' ').trim();
const militaryCategories=['service-memory','war-dead','military-families'];
const catalog=[
{id:'reviewed',label:'Reviewed historical records',kind:'reviewed',file:'data/records.json'},
{id:'forgotten-service',label:'Forgotten Service — proposed identifications',kind:'proposed',file:'data/forgotten-service-v1.json',categories:['war-dead','record-restoration','service-memory','military-families']},
{id:'ww1',label:'WWI Roll of Honour',kind:'name',file:'data/ww1-name-index-v1.json',categories:militaryCategories},
{id:'rnzaf',label:'RNZAF deceased personnel',kind:'name',file:'data/rnzaf-name-index-v1.json',categories:militaryCategories},
{id:'pow',label:'WWII prisoner-of-war register (surname and initials)',kind:'name',file:'data/pow-name-index-v1.json',categories:['service-memory','military-families']},
{id:'german-pow',label:'German captivity register',kind:'name',file:'data/german-pow-name-index-v1.json',categories:['service-memory','military-families']}
];
function matches(text,tokens){return tokens.every(t=>text.includes(t));}
function searchRows(source,data,query,collection,paths={}){
 const q=normalize(query),tokens=q.split(' '),out=[];
 if(q.length<2||q.length>150)return out;
 if(source.categories&&collection&&!source.categories.includes(collection))return out;
 if(source.kind==='reviewed'){
  for(const r of data){
   if(collection&&r.collection!==collection)continue;
   const stem=paths[r.id];if(typeof stem!=='string'||!/^[a-f0-9]{24}$/.test(stem))continue;
   if(matches(normalize([r.id,r.title,r.summary,r.date,r.date_type,...(r.sources||[]).flatMap(s=>[s.source_id,s.title,s.locator])].join(' ')),tokens))
    out.push({title:r.title,label:source.label,detail:[r.date_type,r.date].filter(Boolean).join(' · '),url:'records/'+stem+'.html',kind:'Reviewed record'});
  }
 }else if(source.kind==='proposed'){
  if(!data||!Array.isArray(data.records))throw Error('Invalid proposed research index');
  for(const r of data.records){
   if(!/^(FS-00[1-3])$/.test(r.id)||typeof r.page!=='string'||!/^forgotten-service\.html#fs-00[1-3]$/.test(r.page))throw Error('Invalid proposed record');
   if(matches(normalize([r.id,r.name,r.service_number,r.roll_entry,r.department,r.summary,r.status,...(r.aliases||[]),...(r.sources||[]).flatMap(x=>[x.title,x.locator])].join(' ')),tokens))
    out.push({title:r.name+' — '+r.service_number,label:source.label,detail:r.status,url:r.page,kind:'Original research (proposed)'});
  }
 }else{
  const rows=source.kind==='name'?data.rows:data.pairs;
  if(!Array.isArray(rows))throw Error('Invalid source index');
  const exact=q.toUpperCase();
  for(const r of rows){
   const [id,row,surname,given]=r;
   if(typeof id!=='string'||!/^C?[1-9][0-9]{0,9}$/.test(id)||!Number.isInteger(row))throw Error('Invalid reference');
   if(source.kind==='name'&&(typeof surname!=='string'||typeof given!=='string'))throw Error('Invalid name');
   if(id!==exact&&(source.kind!=='name'||!matches(normalize(surname+' '+given),tokens)))continue;
   out.push({title:source.kind==='name'?given+' '+surname:'Cenotaph '+id,label:source.label,detail:'Cenotaph '+id+' · source '+(source.id==='german-pow'?'CSV ordinal ':'worksheet row ')+row,url:'https://www.aucklandmuseum.com/war-memorial/online-cenotaph/record/'+encodeURIComponent(id),kind:'Institutional finding aid',identifier:id});
  }
 }return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports={normalize,searchRows,catalog};return;}
const $=id=>document.getElementById(id),root=$('unified-discovery-controls');if(!root)return;
const query=$('unified-discovery-query'),scope=$('unified-discovery-source'),collection=$('unified-discovery-collection'),status=$('unified-discovery-status'),list=$('unified-discovery-results'),prev=$('unified-discovery-prev'),next=$('unified-discovery-next');
const cache=new Map();let current=[],page=0,seq=0,failures=[],searched=[];
function load(path){if(!cache.has(path))cache.set(path,fetch(path,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json();}).catch(e=>{cache.delete(path);throw e;}));return cache.get(path);}
function draw(){
 list.replaceChildren();
 const offset=page*30;
 for(const r of current.slice(offset,offset+30)){
  const li=document.createElement('li'),a=document.createElement('a'),p=document.createElement('p');a.href=r.url;a.textContent=r.title;p.textContent=r.kind+' · '+r.label+(r.detail?' · '+r.detail:'');li.append(a,p);if(r.identifier){const evidence=document.createElement('a');evidence.href='search.html?evidence='+encodeURIComponent(r.identifier)+'#evidence-explorer';evidence.textContent='Compare evidence on this website';li.append(evidence);}list.append(li);
 }
 const reviewed=current.filter(r=>r.kind==='Reviewed record').length,proposed=current.filter(r=>r.kind==='Original research (proposed)').length,aid=current.length-reviewed-proposed;
 status.textContent=(current.length?'Showing '+(offset+1)+'–'+Math.min(offset+30,current.length)+' of '+current.length.toLocaleString()+' entries ('+reviewed.toLocaleString()+' reviewed; '+proposed.toLocaleString()+' proposed; '+aid.toLocaleString()+' finding-aid entries).':'No matches in successfully searched sources.')+' Searched: '+(searched.join('; ')||'none')+'.'+(failures.length?' Unavailable: '+failures.join('; ')+'. Results incomplete.':'');
 prev.disabled=page===0;next.disabled=offset+30>=current.length;
}
async function run(){
 const token=++seq,q=query.value.trim(),c=collection.value;
 list.replaceChildren();prev.disabled=next.disabled=true;
 if(q.length<2){status.textContent='Enter at least two characters.';return;}
 status.textContent='Searching selected sources…';
 const selected=catalog.filter(s=>(scope.value==='all'||scope.value===s.id)&&(!c||!s.categories||s.categories.includes(c)));
 if(!selected.length){status.textContent='No selected source covers this research category.';return;}
 const identifier=/^C?[1-9][0-9]{0,9}$/i.test(q);
 const active=selected.filter(s=>s.kind!=='reference'||identifier);
 if(!active.length){status.textContent='This collection currently supports exact Cenotaph identifier lookup only. Use the original dataset viewer for names.';return;}
 const jobs=await Promise.allSettled(active.map(async s=>searchRows(s,await load(s.file),q,c,s.kind==='reviewed'?await load('data/record-paths.json'):{})));
 if(seq!==token)return;
 current=[];failures=[];searched=[];page=0;
 jobs.forEach((r,i)=>{if(r.status==='fulfilled'){current.push(...r.value);searched.push(active[i].label);}else failures.push(active[i].label);});
 draw();
}
const requestedCollection=new URLSearchParams(location.search).get('research-collection');if(requestedCollection&&Array.from(collection.options).some(o=>o.value===requestedCollection))collection.value=requestedCollection;
root.hidden=false;$('unified-discovery-button').addEventListener('click',run);query.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();run();}});prev.addEventListener('click',()=>{if(page>0){page--;draw();}});next.addEventListener('click',()=>{if((page+1)*30<current.length){page++;draw();}});
})();
