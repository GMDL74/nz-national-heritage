'use strict';
document.querySelectorAll('[data-filter-panel]').forEach(panel=>{
 const list=panel.parentElement.querySelector('[data-filter-list]'),q=panel.querySelector('[data-filter-query]'),kind=panel.querySelector('[data-filter-kind]'),count=panel.querySelector('[data-filter-count]');
 if(!list||!q||!count)return;
 const entries=[...list.querySelectorAll('article')],normalise=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const texts=entries.map(el=>normalise(el.textContent));
 const apply=()=>{const terms=normalise(q.value).split(/\s+/).filter(Boolean);let n=0;
 entries.forEach((el,i)=>{el.hidden=!(terms.every(t=>texts[i].includes(t))&&(!kind||!kind.value||el.dataset.evidenceGroup===kind.value));if(!el.hidden)n++;});
 count.textContent=n+' of '+entries.length+' entries';
 };
 // Native place links must still work when a filter has hidden their target.
 if(list.classList.contains('geo-cards'))document.addEventListener('click',event=>{const a=event.target.closest('a[href^="#place-"]');if(!a)return;const target=document.getElementById(a.getAttribute('href').slice(1));if(target&&target.hidden){q.value='';if(kind)kind.value='';apply();}});
 q.addEventListener('input',apply);if(kind)kind.addEventListener('change',apply);panel.hidden=false;apply();
});
