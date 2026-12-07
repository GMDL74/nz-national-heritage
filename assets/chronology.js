'use strict';
(()=>{
 const panel=document.querySelector('.chronology-controls'),list=document.querySelector('.timeline-list');if(!panel||!list)return;
 const q=document.getElementById('timeline-query'),col=document.getElementById('timeline-collection'),type=document.getElementById('timeline-type'),from=document.getElementById('timeline-from'),to=document.getElementById('timeline-to'),status=document.getElementById('timeline-count'),periods=document.getElementById('chronology-periods'),reset=document.getElementById('timeline-reset');
 const norm=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim(),entries=[...list.children].map(el=>({el,text:norm(el.textContent),a:Number(el.dataset.start),b:Number(el.dataset.end)}));
 function apply(){const terms=norm(q.value).split(/\s+/).filter(Boolean),lo=from.value?Number(from.value):-Infinity,hi=to.value?Number(to.value):Infinity;
  const invalid=!from.validity.valid||!to.validity.valid||lo>hi;
  if(invalid){status.textContent='Enter valid years in ascending order within the recorded date span.';return;}
  let count=0;
  for(const r of entries){const visible=terms.every(t=>r.text.includes(t))&&(!col.value||r.el.dataset.collection===col.value)&&(!type.value||r.el.dataset.type===type.value)&&r.b>=lo&&r.a<=hi;r.el.hidden=!visible;if(visible)count++;}
  periods.hidden=!!(q.value.trim()||col.value||type.value||from.value||to.value);
  status.textContent=count+' of '+entries.length+' reviewed records'+(count?'':' — try clearing a filter.');
 }
 for(const el of [q,col,type,from,to])el.addEventListener(el===q||el===from||el===to?'input':'change',apply);
 reset.addEventListener('click',()=>{for(const el of [q,col,type,from,to])el.value='';apply();q.focus();});
 panel.hidden=false;apply();
})();
