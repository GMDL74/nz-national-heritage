(() => {
'use strict';
const root=document.getElementById('rnzaf-reference-controls');if(!root)return;
const $=id=>document.getElementById(id);
const q=$('rnzaf-reference-query'),status=$('rnzaf-reference-status'),list=$('rnzaf-reference-results'),prev=$('rnzaf-reference-prev'),next=$('rnzaf-reference-next'),search=$('rnzaf-reference-search'),reset=$('rnzaf-reference-reset');
let rows=[],filtered=[],page=0;const size=50;
function draw(){list.replaceChildren();const first=page*size;for(const [id,row] of filtered.slice(first,first+size)){const li=document.createElement('li'),a=document.createElement('a');a.href='https://www.aucklandmuseum.com/war-memorial/online-cenotaph/record/'+encodeURIComponent(id);a.textContent='Cenotaph '+id;li.append(a,document.createTextNode(' — original worksheet row '+row));list.append(li);}status.textContent=filtered.length?('Showing '+(first+1)+'–'+Math.min(first+size,filtered.length)+' of '+filtered.length.toLocaleString()+' source references.'):'No matching source reference.';prev.disabled=page===0;next.disabled=(page+1)*size>=filtered.length;}
function find(){const term=q.value.trim().toUpperCase();filtered=term?rows.filter(([id,row])=>id===term||String(row)===term):rows;page=0;draw();}
root.hidden=false;search.disabled=reset.disabled=prev.disabled=next.disabled=true;
fetch('data/rnzaf-reference-locators-v1.json',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json();}).then(d=>{if(!Array.isArray(d.pairs)||d.pairs.length!==3966||d.pairs.some(p=>!Array.isArray(p)||p.length!==2||typeof p[0]!=='string'||!/^C?[1-9][0-9]{0,9}$/.test(p[0])||!Number.isInteger(p[1])))throw Error('Invalid data');rows=d.pairs;search.disabled=reset.disabled=false;find();}).catch(()=>{status.textContent='Reference index unavailable. Use the original source or download the CSV.';});
search.addEventListener('click',find);reset.addEventListener('click',()=>{q.value='';find();});q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();find();}});prev.addEventListener('click',()=>{if(page>0){page--;draw();}});next.addEventListener('click',()=>{if((page+1)*size<filtered.length){page++;draw();}});
})();
