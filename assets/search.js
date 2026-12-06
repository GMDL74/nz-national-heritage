'use strict';
// Search core shared with the private benchmark. No network or DOM in these functions.
const norm = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const collator = new Intl.Collator('en-NZ');
const validText = v => typeof v === 'string';
// Manifest and chunks are strictly validated; no partial results after a failed chunk.
const collectionIds = new Set(['lost-voices','service-memory','gallantry','record-restoration','war-dead','lifesaving','document-recovery','education','military-families','oral-history','photographs','forgotten-conflicts','antarctic']);
function validateManifest(m) {
  if (!m || Object.keys(m).sort().join(',')!=='format,shards,total' || ![1,2].includes(m.format) || !Number.isSafeInteger(m.total) || m.total<0 || !Array.isArray(m.shards)) throw Error('Invalid index manifest');
  const seen=new Set(); let total=0;
  for(const s of m.shards){if(!s || Object.keys(s).sort().join(',')!=='collection,count,file' || !collectionIds.has(s.collection) || typeof s.file!=='string' || !new RegExp('^'+s.collection+'-[0-9]{5}\\.json$').test(s.file) || seen.has(s.file) || !Number.isInteger(s.count) || s.count<1 || s.count>1000) throw Error('Invalid shard');seen.add(s.file);total+=s.count;}
  if(total!==m.total)throw Error('Index count mismatch');return m;
}
function unpack(rows,shard,format=1){
  if(!Array.isArray(rows)||rows.length!==shard.count)throw Error('Shard count mismatch');
  return rows.map(r=>{if(!Array.isArray(r)||r.length!==(format===2?13:10)||!r.slice(10).every(validText)||!r.slice(0,9).every(validText)||!Array.isArray(r[9])||!r[9].length||r[9].length%2||!r[9].every(v=>validText(v)&&v.trim()))throw Error('Invalid compact row');
    const sources=[];for(let i=0;i<r[9].length;i+=2)sources.push({source_id:r[9][i],locator:r[9][i+1]});
    return {id:r[0],title:r[1],summary:r[2],status:r[3],collection:shard.collection,path:'records/'+r[4]+'.html',metadata:{author_display:r[5],conflict:r[6],record_date:r[7],locality:r[8],record_type:r[10]||'',date_type:r[11]||'',source_titles:r[12]||''},sources};});
}
// A loader instance shares successful/in-flight shards across collection changes.
// Failures are evicted so the visitor can retry; no partial result is returned.
function createLoader(get){
  let manifestPromise; const cache=new Map();
  const manifest=()=>manifestPromise||(manifestPromise=Promise.resolve().then(()=>get('data/search-index.json')).then(validateManifest).catch(e=>{manifestPromise=undefined;throw e;}));
  function chunk(s,format){if(!cache.has(s.file)){cache.set(s.file,Promise.resolve().then(()=>get('data/search/'+s.file)).then(rows=>unpack(rows,s,format)).catch(e=>{cache.delete(s.file);throw e;}));}return cache.get(s.file);}
  async function load(collection=''){
    if(collection&&!collectionIds.has(collection))throw Error('Unknown collection');
    const m=await manifest(), shards=m.shards.filter(s=>!collection||s.collection===collection), rows=[];
    for(let i=0;i<shards.length;i+=4){for(const batch of await Promise.all(shards.slice(i,i+4).map(s=>chunk(s,m.format))))rows.push(...batch);}
    return {...prepare(rows),total:m.total};
  }
  return {load};
}
async function loadIndex(get){return createLoader(get).load();}
function prepare(data) {
  if (!Array.isArray(data)) throw Error('Invalid search index');
  const seen = new Set(), paths = new Set();
  const rows = data.map(r => {
    if (!r || !['id','title','summary','status','collection','path'].every(k => validText(r[k]) && r[k].trim()) || !/^records\/[a-f0-9]{24}\.html$/.test(r.path) || !r.metadata || typeof r.metadata !== 'object' || Array.isArray(r.metadata) || !Object.values(r.metadata).every(validText) || !Array.isArray(r.sources) || !r.sources.length || !r.sources.every(s => s && validText(s.source_id) && validText(s.locator))) throw Error('Invalid record');
    if (seen.has(r.id) || paths.has(r.path)) throw Error('Duplicate record');
    seen.add(r.id); paths.add(r.path);
    return {...r,search:norm([r.id,r.title,r.summary,r.status,...Object.values(r.metadata),...r.sources.flatMap(s=>[s.source_id,s.locator])].join(' '))};
  });
  const title = rows.slice().sort((a,b)=>collator.compare(a.title,b.title)||collator.compare(a.id,b.id));
  const date = rows.slice().sort((a,b)=>(a.metadata.record_date||'9999').localeCompare(b.metadata.record_date||'9999')||collator.compare(a.title,b.title)||collator.compare(a.id,b.id));
  return {title,date};
}
function find(index,q='',collection='',conflict='',sort='title',from='',to='',type='') {
 const terms=norm(q).trim().split(/\s+/).filter(Boolean);
 const found=(sort==='date'?index.date:index.title).filter(r=>{const recordDate=r.metadata.record_date||'',year=Number(recordDate.slice(0,4)),end=/^\d{4}–\d{4}$/.test(recordDate)?Number(recordDate.slice(-4)):year;return (!collection||r.collection===collection)&&(!conflict||r.metadata.conflict===conflict)&&(!type||r.metadata.record_type===type)&&(!from||(year>0&&end>=Number(from)))&&(!to||(year>0&&year<=Number(to)))&&terms.every(t=>r.search.includes(t));});
 if(sort==='relevance'&&terms.length){const score=r=>terms.reduce((n,t)=>n+(norm(r.title).includes(t)?4:0)+(norm(r.id).includes(t)?2:0),0);found.sort((a,b)=>score(b)-score(a)||collator.compare(a.title,b.title));}return found;
}
if (typeof module !== 'undefined' && module.exports) module.exports={prepare,find,norm,validateManifest,unpack,loadIndex,createLoader};
if (typeof document !== 'undefined') {
  const $=id=>document.getElementById(id), make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
  const limit=25; let index, visible=limit, ready=false, generation=0;
  const loader=createLoader(async path=>{const res=await fetch(path);if(!res.ok)throw Error('load');return res.json();});
  function render(append=false){if(!ready)return;
    const found=find(index,$('q').value,$('collection').value,$('conflict').value,$('sort').value,$('from').value,$('to').value,$('type').value);
 const url=new URL(location.href);for(const id of ['q','collection','conflict','sort','from','to','type']){const v=$(id).value;if(v)url.searchParams.set(id,v);else url.searchParams.delete(id);}if(url.href!==location.href)history.replaceState(null,'',url);
    $('count').textContent=`${found.length} of ${index.title.length} reviewed records in scope · showing ${Math.min(visible,found.length)}`;
    if(!append)$('results').replaceChildren();
    if(!found.length)$('results').append(make('p',index.total===0?'No reviewed public records are available in this preview.':index.title.length?'No records match these filters. Try a shorter name or clear a filter.':'No reviewed records in this collection.'));
    const start=append?Math.max(0,visible-limit):0;let firstNew=null;const fragment=document.createDocumentFragment();
    for(const r of found.slice(start,visible)){const a=make('article',''),h=make('h2',''),link=make('a',r.title);link.href=r.path;h.append(link);a.append(h,make('p',r.summary),make('p',[r.metadata.author_display,r.metadata.conflict,r.metadata.record_date,r.metadata.date_type,r.metadata.record_type,r.metadata.locality,r.status].filter(Boolean).join(' · ')));fragment.append(a);if(!firstNew)firstNew=link;}
    $('results').append(fragment);
    $('more').hidden=found.length<=visible;if(append&&firstNew)firstNew.focus();
  }
  async function changeScope(){const token=++generation;ready=false;visible=limit;$('count').textContent='Loading reviewed records…';$('results').setAttribute('aria-busy','true');$('results').replaceChildren();$('more').hidden=true;$('retry').hidden=true;$('conflict').disabled=true;$('type').disabled=true;
    try{const next=await loader.load($('collection').value);if(token!==generation)return;index=next;
      const selected=$('conflict').value||new URLSearchParams(location.search).get('conflict')||'';$('conflict').replaceChildren(make('option','All conflicts'));$('conflict').firstChild.value='';
      for(const c of [...new Set(index.title.map(r=>r.metadata.conflict).filter(Boolean))].sort()){const o=make('option',c);o.value=c;$('conflict').append(o);}if([...$('conflict').options].some(o=>o.value===selected))$('conflict').value=selected;
      const selectedType=$('type').value||new URLSearchParams(location.search).get('type')||'';$('type').replaceChildren(make('option','All record types'));$('type').firstChild.value='';for(const t of [...new Set(index.title.map(r=>r.metadata.record_type).filter(Boolean))].sort()){const o=make('option',t.replaceAll('-',' '));o.value=t;$('type').append(o);}if([...$('type').options].some(o=>o.value===selectedType))$('type').value=selectedType;
      ready=true;$('conflict').disabled=false;$('type').disabled=false;render();
    }catch(e){if(token!==generation)return;$('count').textContent='Search unavailable';$('results').replaceChildren(make('p','The search index could not be loaded. Retry or browse collection pages.'));$('retry').hidden=false;}
    finally{if(token===generation)$('results').setAttribute('aria-busy','false');}}
  const params=new URLSearchParams(location.search);for(const id of ['q','sort','from','to']){const v=params.get(id);if(v!==null)$(id).value=v;}const param=params.get('collection');if([...$('collection').options].some(o=>o.value===param))$('collection').value=param;
  for(const id of ['q','collection','sort','clear','from','to'])$(id).disabled=false;
  for(const id of ['q','conflict','sort','from','to','type'])$(id).addEventListener(id==='q'?'input':'change',()=>{visible=limit;render();});
  $('collection').addEventListener('change',changeScope);
  $('clear').addEventListener('click',()=>{$('q').value='';$('collection').value='';$('conflict').value='';$('sort').value='relevance';$('from').value='';$('to').value='';$('type').value='';history.replaceState(null,'',location.pathname);changeScope();$('q').focus();});
  $('retry').addEventListener('click',()=>{changeScope();$('q').focus();});
  $('more').addEventListener('click',()=>{visible+=limit;render(true);});changeScope();
}
