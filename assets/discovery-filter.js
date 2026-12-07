'use strict';
// Explicit, portable filter links: fragments are not sent in HTTP requests.
// Typing/filtering never changes the URL or stores a visitor's research.
const discoveryNormalise=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const discoveryTerms=v=>discoveryNormalise(v).split(/\s+/).filter(Boolean);
const discoveryMatches=(text,group,query,kind)=>discoveryTerms(query).every(t=>text.includes(t))&&(!kind||group===kind);
const filterPrefix='#filters?',queryLimit=250;
function filterState(hash,allowed=[]){
 if(!hash.startsWith(filterPrefix))return null;
 const p=new URLSearchParams(hash.slice(filterPrefix.length));
 const q=p.getAll('q'),k=p.getAll('kind');
 return {q:q.length===1?q[0].slice(0,queryLimit):'',kind:k.length===1&&allowed.includes(k[0])?k[0]:''};
}
function filterLink(href,q,kind,allowed=[]){
 const u=new URL(href);u.search='';u.hash='';
 const p=new URLSearchParams();
 if(q.trim())p.set('q',q.trim().slice(0,queryLimit));
 if(kind&&allowed.includes(kind))p.set('kind',kind);
 if(p.size)u.hash='filters?'+p.toString();
 return u.href;
}
function initialiseDiscovery(doc,win){
 doc.querySelectorAll('[data-filter-panel]').forEach(panel=>{
  const list=panel.parentElement.querySelector('[data-filter-list]'),q=panel.querySelector('[data-filter-query]'),kind=panel.querySelector('[data-filter-kind]'),count=panel.querySelector('[data-filter-count]');
  if(!list||!q||!count)return;
  const entries=[...list.querySelectorAll('article')],texts=entries.map(el=>discoveryNormalise(el.textContent));
  const allowed=kind?[...kind.options].map(o=>o.value):[];
  const share=doc.createElement('div'),button=doc.createElement('button'),output=doc.createElement('div'),label=doc.createElement('label'),field=doc.createElement('input'),hint=doc.createElement('p');
  button.type='button';button.textContent='Create shareable filter link';
  output.hidden=true;field.type='text';field.readOnly=true;field.id=q.id+'-share-link';label.htmlFor=field.id;label.textContent='Shareable link';
  hint.textContent='Copy this link to share your current public filters. It contains your search terms; avoid including private information.';
  output.append(label,field,hint);share.append(button,output);panel.append(share);
  const hideLink=()=>{output.hidden=true;field.value='';};
  const apply=()=>{let n=0;const terms=discoveryTerms(q.value),group=kind?kind.value:'';
   entries.forEach((el,i)=>{el.hidden=!(terms.every(t=>texts[i].includes(t))&&(!group||el.dataset.evidenceGroup===group));if(!el.hidden)n++;});
   count.textContent=n+' of '+entries.length+' entries';hideLink();
  };
  let hadFilter=false;
  const restore=()=>{const state=filterState(win.location.hash,allowed);
   if(state||hadFilter){q.value=state?state.q:'';if(kind)kind.value=state?state.kind:'';apply();}
   hadFilter=!!state;
   // A direct group link takes precedence over a filter that hides that group.
   if(!state&&win.location.hash.startsWith('#connection-')){const target=entries.find(el=>el.id===win.location.hash.slice(1));if(target&&target.hidden){q.value='';if(kind)kind.value='';apply();target.scrollIntoView();}}
  };
  button.addEventListener('click',()=>{field.value=filterLink(win.location.href,q.value,kind?kind.value:'',allowed);output.hidden=false;field.focus();field.select();});
  // Native place links must still work when a filter has hidden their target.
  if(list.classList.contains('geo-cards'))doc.addEventListener('click',event=>{const a=event.target.closest('a[href^="#place-"]');if(!a)return;const target=doc.getElementById(a.getAttribute('href').slice(1));if(target&&target.hidden){q.value='';if(kind)kind.value='';apply();}});
  q.maxLength=queryLimit;q.addEventListener('input',apply);if(kind)kind.addEventListener('change',apply);
  win.addEventListener('hashchange',restore);restore();panel.hidden=false;apply();
 });
}
if(typeof module!=='undefined'&&module.exports)module.exports={discoveryNormalise,discoveryMatches,filterState,filterLink,initialiseDiscovery};
if(typeof document!=='undefined'&&typeof window!=='undefined')initialiseDiscovery(document,window);
