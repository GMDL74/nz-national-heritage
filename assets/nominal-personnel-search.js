/* Nominal-roll evidence: source-listed fields, not verified individual biographies. */
(function(){
'use strict';
const DIR='data/nominal-personnel-v1/';
const norm=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
const key=s=>{const c=norm(s).replace(/^[ .'’\-]+/,'')[0];return c&&/^[a-z]$/.test(c)?c:'other';};
const numberKey=s=>norm(s).replace(/ /g,'');
const validKey=k=>/^(?:[a-z]|other)$/.test(k);
function selectKeys(manifest,mode,query,index={}){
 const keys=new Set(manifest.shards.map(s=>s.key));
 if(mode==='number'){const k=numberKey(query);return Object.hasOwn(index,k)&&Array.isArray(index[k])?index[k].filter(v=>validKey(v)&&keys.has(v)):[];}
 const k=key(query);return keys.has(k)?[k]:[];
}
function searchRows(rows,mode,query,given='',rank='',unit=''){
 const q=norm(query),g=norm(given),r=norm(rank),u=norm(unit);
 return rows.filter(x=>Array.isArray(x)&&x.length===8&&(mode==='number'?numberKey(x[5])===numberKey(query):mode==='unit'?x[7]===query:norm(x[3]).startsWith(q))&&(!g||norm(x[4]).includes(g))&&(!r||norm(x[6]).includes(r))&&(!u||norm(x[7]).includes(u)));
}
if(typeof module!=='undefined'&&module.exports){module.exports={key,numberKey,selectKeys,searchRows};return;}
const $=id=>document.getElementById(id),root=$('nominal-personnel-controls');if(!root)return;
const status=$('nominal-personnel-status'),list=$('nominal-personnel-results'),prev=$('nominal-personnel-prev'),next=$('nominal-personnel-next');
let rows=[],page=0,seq=0;const cache=new Map();
function load(file){if(!/^(manifest|unit-directory|army-number-shards|surname-(?:[a-z]|other))\.json$/.test(file))throw Error('Invalid file');if(!cache.has(file))cache.set(file,fetch(DIR+file,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json();}).catch(e=>{cache.delete(file);throw e;}));return cache.get(file);}
function render(){
 list.replaceChildren();
 for(const [v,p,ordinal,surname,given,number,rank,unit] of rows.slice(page*30,page*30+30)){
  const li=document.createElement('li'),h=document.createElement('strong'),details=document.createElement('p'),ref=document.createElement('p'),a=document.createElement('a');
  h.textContent=given+' '+surname;details.textContent='Army number: '+(number||'Not reproduced')+' · Rank: '+(rank||'Not reproduced')+' · Unit: '+(unit||'Not reproduced');
  ref.textContent='Original volume '+v+', page '+p+' · logical CSV record '+ordinal+'. ';a.href='https://zenodo.org/records/3530901';a.textContent='Original nominal rolls and licence';ref.append(a);const local=document.createElement('a');local.href='search.html?personnel-shard='+encodeURIComponent(key(surname))+'&personnel-row='+ordinal+'#personnel-evidence';local.textContent='View source entry and related army-number evidence';li.append(h,details,ref,local);list.append(li);
 }
 status.textContent=rows.length?'Showing '+(page*30+1)+'–'+Math.min(rows.length,(page+1)*30)+' of '+rows.length.toLocaleString()+' source entries. Repeated entries do not establish distinct people.':'No matching entries in the eligible projection. Other source rows remain available in the original rolls.';
 prev.disabled=page===0;next.disabled=(page+1)*30>=rows.length;
}
async function run(){
 const token=++seq,mode=$('nominal-personnel-mode').value,q=mode==='unit'?$('nominal-unit-select').value:$('nominal-personnel-query').value.trim(),g=$('nominal-personnel-given').value.trim(),rank=$('nominal-personnel-rank').value.trim(),unit=$('nominal-personnel-unit').value.trim();
 list.replaceChildren();prev.disabled=next.disabled=true;
 if(!q||q.length>(mode==='unit'?120:100)||(mode==='surname'&&norm(q).length<2)||(mode==='number'&&!/^[A-Za-z0-9 /.-]{1,32}$/.test(q))){status.textContent='Enter a surname prefix, exact source-listed army number, or select a source-listed unit.';return;}
 status.textContent='Searching the personnel dataset…';
 try{const m=await load('manifest.json');if(m.included!==104461||!Array.isArray(m.shards))throw Error('Invalid manifest');
 const i=mode==='number'?await load('army-number-shards.json'):{};const directory=mode==='unit'?await load('unit-directory.json'):null;const entry=directory?.units.find(u=>u.label===q);const keys=mode==='unit'?(entry?.shards??[]).filter(k=>validKey(k)&&m.shards.some(s=>s.key===k)):selectKeys(m,mode,q,i);const all=await Promise.all(keys.map(k=>load('surname-'+k+'.json')));
 if(token!==seq)return;rows=searchRows(all.flat(),mode,q,g,rank,unit);page=0;render();
 }catch(e){if(token===seq)status.textContent='Personnel index unavailable. No incomplete results shown. Retry or consult the original source.';}
}
root.hidden=false;
const unitSelect=$('nominal-unit-select'),unitStatus=$('nominal-unit-status'),modeSelect=$('nominal-personnel-mode');
async function showUnits(){try{const d=await load('unit-directory.json');if(d.source_rows!==104461||!Array.isArray(d.units))throw Error('Invalid directory');unitSelect.replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent='Select a source-listed unit';unitSelect.append(empty);for(const u of d.units){const o=document.createElement('option');o.value=u.label;o.textContent=u.label+' ('+u.entries.toLocaleString()+' entries)';unitSelect.append(o);}unitStatus.textContent=d.units.length.toLocaleString()+' original unit labels; '+d.without_unit.toLocaleString()+' entries without a reproduced unit. Variants are not combined.';}catch(e){unitStatus.textContent='Unit directory unavailable; retry.';}}
$('nominal-unit-load').addEventListener('click',showUnits);$('nominal-unit-browse').addEventListener('click',()=>{modeSelect.value='unit';run();});
$('nominal-personnel-button').addEventListener('click',run);root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();run();}});prev.addEventListener('click',()=>{if(page>0){page--;render();}});next.addEventListener('click',()=>{if((page+1)*30<rows.length){page++;render();}});
})();
