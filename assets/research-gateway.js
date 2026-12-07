/* Directory HTML is the single source of truth. No unsolicited network requests. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const q=$('gateway-query'), category=$('gateway-category'), status=$('gateway-status');
const normal=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const groups=[...document.querySelectorAll('ul.resource-list')].map(list=>{
 const heading=list.previousElementSibling, items=[...list.querySelectorAll('li[id^="resource-"]')];
 const option=document.createElement('option');option.value=heading.id;option.textContent=heading.textContent;category.append(option);
 return {list,heading,items};
});
let visible=[];
function render(){
 const words=normal(q.value.trim()).split(/\s+/).filter(Boolean);visible=[];
 for(const group of groups){
  let count=0;
  for(const item of group.items){
   const hay=normal(group.heading.textContent+' '+item.textContent+' '+item.querySelector('a').hostname);
   const show=(!category.value||category.value===group.heading.id)&&words.every(w=>hay.includes(w));
   item.hidden=!show;if(show){count++;visible.push({item,group});}
  }
  group.heading.hidden=group.list.hidden=count===0;
  const nav=document.querySelector('nav[aria-label="Research directory sections"] a[href="#'+group.heading.id+'"]');
  if(nav)nav.parentElement.hidden=count===0;
 }
 status.textContent=visible.length+' of '+groups.reduce((n,g)=>n+g.items.length,0)+' resources'+(visible.length?'':'. Try a different term or clear filters.');
}
function clear(){q.value='';category.value='';render();}
q.addEventListener('input',render);category.addEventListener('change',render);
$('gateway-clear').addEventListener('click',()=>{clear();q.focus();});
function reveal(){const t=$(location.hash.slice(1));if(t&&(t.hidden||t.closest('[hidden]'))){clear();t.scrollIntoView();}}
window.addEventListener('hashchange',reveal);
const csv=v=>'"'+String(v).replace(/^[=+@\-\t\r]/,m=>"'"+m).replace(/"/g,'""')+'"';
$('gateway-export').addEventListener('click',()=>{
 const rows=[['resource_id','subject','resource','url','description','reuse_note'],...visible.map(({item,group})=>[item.id,group.heading.textContent,item.querySelector('a').textContent,item.querySelector('a').href,item.querySelector('p').textContent,'External resource; check item-specific rights'])];
 const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(csv).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='nz-national-heritage-research-resources.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
const ext=$('gateway-external-query');
function links(){const term=ext.value.trim();for(const [id,base,key] of [['gateway-papers','https://paperspast.natlib.govt.nz/newspapers','query'],['gateway-teara','https://teara.govt.nz/en/search/teara','keys']]){const url=new URL(base);if(term)url.searchParams.set(key,term);$(id).href=url.href;}}
ext.addEventListener('input',links);$('gateway-controls').hidden=false;$('gateway-external').hidden=false;render();links();reveal();
})();
