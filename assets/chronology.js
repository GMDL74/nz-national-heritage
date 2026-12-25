'use strict';
// Share recorded-date filters only after explicit user action. Fragments stay local.
const chronologyPrefix='#chronology?',chronologyLimit=250;
function chronologyYears(from,to,min,max){
 const valid=v=>v===''||(/^\d{4}$/.test(v)&&Number(v)>=min&&Number(v)<=max);
 return valid(from)&&valid(to)&&(!from||!to||Number(from)<=Number(to));
}
function chronologyState(hash,collections,types,min,max){
 if(!hash.startsWith(chronologyPrefix))return null;
 const p=new URLSearchParams(hash.slice(chronologyPrefix.length)),one=k=>p.getAll(k).length===1?p.get(k):'';
 const from=one('from'),to=one('to'),years=chronologyYears(from,to,min,max);
 return {q:one('q').slice(0,chronologyLimit),collection:collections.includes(one('collection'))?one('collection'):'',type:types.includes(one('type'))?one('type'):'',from:years?from:'',to:years?to:''};
}
function chronologyLink(href,state,collections,types,min,max){
 const u=new URL(href);u.search='';u.hash='';const p=new URLSearchParams();
 if(state.q.trim())p.set('q',state.q.trim().slice(0,chronologyLimit));
 if(state.collection&&collections.includes(state.collection))p.set('collection',state.collection);
 if(state.type&&types.includes(state.type))p.set('type',state.type);
 if(!chronologyYears(state.from,state.to,min,max))throw Error('Invalid recorded-year range');
 if(state.from)p.set('from',state.from);if(state.to)p.set('to',state.to);
 if(p.size)u.hash='chronology?'+p.toString();return u.href;
}
if(typeof module!=='undefined'&&module.exports)module.exports={chronologyYears,chronologyState,chronologyLink};
if(typeof document!=='undefined')(()=>{
 const panel=document.querySelector('.chronology-controls'),list=document.querySelector('.timeline-list');if(!panel||!list)return;
 const q=document.getElementById('timeline-query'),col=document.getElementById('timeline-collection'),type=document.getElementById('timeline-type'),from=document.getElementById('timeline-from'),to=document.getElementById('timeline-to'),status=document.getElementById('timeline-count'),periods=document.getElementById('chronology-periods'),reset=document.getElementById('timeline-reset');
 const norm=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim(),entries=[...list.children].map(el=>({el,text:norm(el.textContent),a:Number(el.dataset.start),b:Number(el.dataset.end)}));
 const collections=[...col.options].map(o=>o.value),types=[...type.options].map(o=>o.value),min=Number(from.min),max=Number(to.max),fields=[q,col,type,from,to];
 const button=document.createElement('button'),output=document.createElement('div'),label=document.createElement('label'),field=document.createElement('input'),hint=document.createElement('p');
 button.type='button';button.textContent='Create shareable chronology link';output.hidden=true;
 label.htmlFor='timeline-share-link';label.textContent='Shareable chronology link';field.id=label.htmlFor;field.type='text';field.readOnly=true;
 hint.textContent='Copy this link to share the selected recorded-date filters. It includes your search terms; avoid private information.';
 output.append(label,field,hint);panel.append(button,output);q.maxLength=chronologyLimit;
 function state(){return {q:q.value,collection:col.value,type:type.value,from:from.value,to:to.value};}
 function clearLink(){output.hidden=true;field.value='';}
 function apply(){clearLink();const terms=norm(q.value).split(/\s+/).filter(Boolean),lo=from.value?Number(from.value):-Infinity,hi=to.value?Number(to.value):Infinity;
  const invalid=!from.validity.valid||!to.validity.valid||!chronologyYears(from.value,to.value,min,max);
  button.disabled=invalid;
  if(invalid){for(const r of entries)r.el.hidden=true;periods.hidden=true;status.textContent='Enter valid years in ascending order within the recorded date span. No records displayed until corrected.';return;}
  let count=0;
  for(const r of entries){const visible=terms.every(t=>r.text.includes(t))&&(!col.value||r.el.dataset.collection===col.value)&&(!type.value||r.el.dataset.type===type.value)&&r.b>=lo&&r.a<=hi;r.el.hidden=!visible;if(visible)count++;}
  periods.hidden=!!(q.value.trim()||col.value||type.value||from.value||to.value);
  status.textContent=count+' of '+entries.length+' reviewed records'+(count?'':' — try clearing a filter.');
 }
 function clear(){for(const el of fields)el.value='';apply();}
 let hadFilters=false;
 const nativeTarget=hash=>/^#timeline-[a-f0-9]{24}$/.test(hash)?document.getElementById(hash.slice(1)):null;
 function restore(){const saved=chronologyState(location.hash,collections,types,min,max),target=nativeTarget(location.hash),wasHidden=!!target?.hidden;
  if(saved){[q.value,col.value,type.value,from.value,to.value]=[saved.q,saved.collection,saved.type,saved.from,saved.to];apply();}
  else if(hadFilters)clear();
  hadFilters=!!saved;
  if(!saved&&wasHidden){if(target.hidden)clear();target.scrollIntoView();}
 }
 document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const a=event.target.closest?.('a[href^="#timeline-"]');if(!a||a.hasAttribute('download')||(a.getAttribute('target')&&!/^_self$/i.test(a.getAttribute('target'))))return;
  const target=nativeTarget(a.getAttribute('href'));if(target?.hidden){clear();target.scrollIntoView();}
 });
 button.addEventListener('click',()=>{if(button.disabled)return;field.value=chronologyLink(location.href,state(),collections,types,min,max);output.hidden=false;field.focus();field.select();});
 for(const el of fields)el.addEventListener(el===q||el===from||el===to?'input':'change',apply);
 reset.addEventListener('click',()=>{clear();q.focus();});
 window.addEventListener('hashchange',restore);panel.hidden=false;apply();restore();
})();
