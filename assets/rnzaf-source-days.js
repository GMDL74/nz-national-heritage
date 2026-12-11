/* Institutional source dates, not verified historical events. All searches stay local. */
(function(){
'use strict';
const norm=v=>String(v??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
function join(d,n){
 if(d.rows.length!==3433||n.rows.length!==3965)throw Error('Unexpected source coverage');
 const index=new Map(n.rows.map(r=>[r[0]+'|'+r[1],r]));
 return d.rows.map(r=>{const name=index.get(r[0]+'|'+r[1]);return {id:r[0],ordinal:r[1],date:r[2],name:name?name[3]+' '+name[2]:'Name not reproduced'};}).sort((a,b)=>a.date.localeCompare(b.date)||a.ordinal-b.ordinal);
}
function filter(rows,year,q){const term=norm(q);return rows.filter(r=>(!year||r.date.slice(0,4)===year)&&(!term||(/^c?[1-9][0-9]{0,9}$/.test(term)?norm(r.id)===term:norm(r.name).includes(term))));}
if(typeof module!=='undefined'&&module.exports){module.exports={join,filter};return;}
const $=id=>document.getElementById(id),root=$('rnzaf-days-controls');if(!root)return;
let data=null,pending=null,rows=[],page=0,seq=0;const status=$('rnzaf-days-status'),year=$('rnzaf-days-year'),query=$('rnzaf-days-query'),list=$('rnzaf-days-results'),prev=$('rnzaf-days-prev'),next=$('rnzaf-days-next');
function render(){list.replaceChildren();for(const r of rows.slice(page*30,page*30+30)){const li=document.createElement('li'),strong=document.createElement('strong'),p=document.createElement('p'),a=document.createElement('a');strong.textContent=r.date+' — '+r.name;p.textContent='Source-listed death date · worksheet row '+r.ordinal+' · '+r.id+(r.date<'1939'?' · earlier entry: historical review required':'');a.textContent='Compare archival evidence';a.href='search.html?evidence='+encodeURIComponent(r.id)+'#evidence-explorer';li.append(strong,p,a);list.append(li);}status.textContent=rows.length?'Showing '+(page*30+1)+'–'+Math.min(rows.length,(page+1)*30)+' of '+rows.length.toLocaleString()+' source-listed dates.':'No matching source-listed dates.';prev.disabled=page===0;next.disabled=(page+1)*30>=rows.length;}
async function load(){
 if(data)return data;
 if(!pending)pending=(async()=>{
  const [d,n]=await Promise.all(['data/rnzaf-source-days-v1.json','data/rnzaf-name-index-v1.json'].map(p=>fetch(p,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json();})));
  const joined=join(d,n),options=document.createDocumentFragment();
  for(const y of Object.keys(d.year_counts).sort()){const o=document.createElement('option');o.value=y;o.textContent=y+' ('+d.year_counts[y].toLocaleString()+')';options.append(o);}
  year.append(options);data=joined;return data;
 })().finally(()=>{pending=null;});
 return pending;
}
async function run(){const token=++seq;status.textContent='Loading source dates…';prev.disabled=next.disabled=true;list.replaceChildren();try{await load();if(token!==seq)return;year.disabled=false;rows=filter(data,year.value,query.value.slice(0,100));page=0;render();}catch(e){if(token===seq)status.textContent='Source date index unavailable. Consult the original dataset.';}}
root.hidden=false;year.disabled=true;status.textContent='Select Search dates to load the source-listed dates, or enter a name or identifier first.';$('rnzaf-days-search').addEventListener('click',run);year.addEventListener('change',run);query.addEventListener('keydown',e=>{if(e.key==='Enter')run();});prev.addEventListener('click',()=>{if(page>0){page--;render();}});next.addEventListener('click',()=>{if((page+1)*30<rows.length){page++;render();}});
// Explicit deep links retain immediate access; ordinary chronology visits do not fetch the two indexes.
function openSourceDates(){if(location.hash==='#rnzaf-source-days'&&!data&&!pending)run();}
window.addEventListener('hashchange',openSourceDates);openSourceDates();
})();
