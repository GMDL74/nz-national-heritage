/* Source-row evidence views: no inferred biographies or identity merges. */
(function(){
'use strict';
const DIR='data/nominal-personnel-v1/';
const numberKey=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ /g,'');
const validKey=k=>typeof k==='string'&&/^[a-z]$/.test(k);
function referenceParams(shard,ordinal){if(!validKey(shard)||!Number.isSafeInteger(ordinal)||ordinal<2||ordinal>124631)return null;return 'search.html?personnel-shard='+shard+'&personnel-row='+ordinal+'#personnel-evidence';}
function validRow(r){return Array.isArray(r)&&r.length===8&&r.slice(0,3).every(Number.isSafeInteger)&&r[0]>=1&&r[0]<=16&&r[1]>=1&&r[2]>=2&&r[2]<=124631&&r.slice(3).every(x=>typeof x==='string');}
function relatedRows(selected,rows){if(!validRow(selected)||!selected[5])return [];return rows.filter(r=>validRow(r)&&r[2]!==selected[2]&&numberKey(r[5])===numberKey(selected[5])).sort((a,b)=>a[2]-b[2]);}
function citation(r){return 'New Zealand Army, 2nd Expeditionary Force; Government Printer; Auckland War Memorial Museum (hosting institution). 2NZEF nominal rolls, volume '+r[0]+', page '+r[1]+', logical CSV record '+r[2]+'. DOI: 10.5281/zenodo.3530901. Source-listed transcription, CC BY 4.0.';}
if(typeof module!=='undefined'&&module.exports){module.exports={referenceParams,validRow,relatedRows,citation};return;}
const root=document.getElementById('personnel-evidence');if(!root)return;
const status=document.getElementById('personnel-evidence-status'),body=document.getElementById('personnel-evidence-body');
const params=new URLSearchParams(location.search);const shard=params.get('personnel-shard'),raw=params.get('personnel-row');
if(!raw||!/^\d{1,6}$/.test(raw)||!referenceParams(shard,Number(raw)))return;
root.hidden=false;const ordinal=Number(raw);
function el(tag,t){const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;}
function link(t,href){const a=el('a',t);a.href=href;return a;}
const cache=new Map();
function load(file){if(!/^(manifest|army-number-shards|surname-[a-z])\.json$/.test(file))throw Error('Invalid file');if(!cache.has(file))cache.set(file,fetch(DIR+file,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json();}));return cache.get(file);}
async function run(){
 status.textContent='Loading original source entry…';
 try{
  const m=await load('manifest.json');if(m.included!==104461||!m.shards.some(s=>s.key===shard))throw Error('Unknown projection');
  const r=(await load('surname-'+shard+'.json')).find(x=>validRow(x)&&x[2]===ordinal);
  if(!r){status.textContent='Source row not found in the public projection.';return;}
  body.replaceChildren();body.append(el('h3',r[4]+' '+r[3]),el('p','Source-listed historical entry — not an independently verified biography.'));
  const dl=el('dl');
  for(const [label,v] of [['Surname',r[3]],['Given name',r[4]],['Army number',r[5]],['Rank',r[6]],['Unit',r[7]],['Original volume',r[0]],['Original page',r[1]],['Logical CSV record',r[2]]]){dl.append(el('dt',label),el('dd',String(v||'Not reproduced')));}
  body.append(dl,el('h3','Citation'),el('p',citation(r)));
  const p=el('p');p.append(link('Original dataset and attribution','https://zenodo.org/records/3530901'),document.createTextNode(' · '),link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'),document.createTextNode(' · '),link('Report a correction','corrections.html'));body.append(p);
  status.textContent='Original source row '+ordinal+' loaded.';
  body.append(el('h3','Other entries sharing this army number'));
  if(!r[5]){body.append(el('p','No reproduced army number; related entries cannot be searched by number.'));return;}
  const index=await load('army-number-shards.json'),k=numberKey(r[5]);
  const keys=Object.hasOwn(index,k)&&Array.isArray(index[k])?index[k]:[];
  if(!keys.includes(shard)||keys.some(x=>!validKey(x)||!m.shards.some(s=>s.key===x)))throw Error('Incomplete number index');
  const groups=await Promise.all(keys.map(async x=>({key:x,rows:await load('surname-'+x+'.json')})));
  const lookup=new Map(groups.flatMap(g=>g.rows.map(x=>[x[2],g.key])));
  const others=relatedRows(r,groups.flatMap(g=>g.rows));
  body.append(el('p','Shared source-listed army numbers are research leads only. They may reflect duplicate entries, transcription errors or different people; no identity merge is made.'));
  if(!others.length){body.append(el('p','No other reproduced entries share this number.'));return;}
  const ol=el('ol');for(const other of others){const li=el('li');li.append(link(other[4]+' '+other[3],referenceParams(lookup.get(other[2]),other[2])),document.createTextNode(' — '+(other[6]||'Rank not reproduced')+' · '+(other[7]||'Unit not reproduced')+' · volume '+other[0]+', page '+other[1]));ol.append(li);}body.append(ol);
 }catch(e){status.textContent='Evidence view incomplete or unavailable. Retry or consult the original source.';}
}
run();
})();
