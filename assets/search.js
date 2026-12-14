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
    if(!/^[A-Z0-9-]+$/.test(r[0])||!r[1].trim()||!r[2].trim()||!r[3].trim()||!/^[a-f0-9]{24}$/.test(r[4]))throw Error('Invalid compact record identity or path');
    const sources=[];for(let i=0;i<r[9].length;i+=2)sources.push({source_id:r[9][i],locator:r[9][i+1]});
    return {id:r[0],title:r[1],summary:r[2],status:r[3],collection:shard.collection,path:'records/'+r[4]+'.html',metadata:{author_display:r[5],conflict:r[6],record_date:r[7],locality:r[8],record_type:r[10]||'',date_type:r[11]||'',source_titles:r[12]||''},sources};});
}
// A loader instance shares successful/in-flight shards across collection changes.
// Failures are evicted so the visitor can retry; no partial result is returned.
function createLoader(get,yieldTask=async()=>{}){
  let manifestPromise; const cache=new Map(),prepared=new Map();
  const manifest=()=>manifestPromise||(manifestPromise=Promise.resolve().then(()=>get('data/search-index.json')).then(validateManifest).catch(e=>{manifestPromise=undefined;throw e;}));
  function chunk(s,format){if(!cache.has(s.file)){cache.set(s.file,Promise.resolve().then(()=>get('data/search/'+s.file)).then(rows=>unpack(rows,s,format)).catch(e=>{cache.delete(s.file);throw e;}));}return cache.get(s.file);}
  async function load(collection=''){
    if(collection&&!collectionIds.has(collection))throw Error('Unknown collection');
    if(prepared.has(collection))return prepared.get(collection);
    const task=(async()=>{
      const m=await manifest(), shards=m.shards.filter(s=>!collection||s.collection===collection), rows=[],used=new Map();
      // A small archive can fetch its compact shards in one bounded wave. Larger
      // scopes retain batches of four to avoid unbounded requests and parsing.
      const small=shards.length<=12&&shards.reduce((n,s)=>n+s.count,0)<=1000;
      const batchSize=small?12:4;
      for(let i=0;i<shards.length;i+=batchSize){
        // Drain this wave before reporting failure, so an immediate retry does
        // not overlap unfinished requests from the failed wave.
        const requests=shards.slice(i,i+batchSize).map(s=>{const promise=chunk(s,m.format);used.set(s.file,promise);return promise;});
        const settled=await Promise.allSettled(requests);
        const failed=settled.find(x=>x.status==='rejected');if(failed)throw failed.reason;
        for(const batch of settled)rows.push(...batch.value);
        if(i+batchSize<shards.length)await yieldTask();
      }
      await yieldTask();
      let index;
      try{index=prepare(rows);}
      catch(e){
        // A cross-shard inconsistency can survive individual chunk validation.
        // Evict only the exact promises used by this failed scope, not replacements
        // started concurrently. A visitor can retry against corrected public files.
        for(const [file,promise] of used)if(cache.get(file)===promise)cache.delete(file);
        throw e;
      }
      index.total=m.total;return index;
    })().catch(e=>{prepared.delete(collection);throw e;});
    prepared.set(collection,task);return task;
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
  // Most visitors use relevance or title order. Defer the second sort until
  // date ordering is actually requested; stable sorting retains title/ID ties.
  let date;
  return {title,get date(){return date??=(title.slice().sort((a,b)=>(a.metadata.record_date||'9999').localeCompare(b.metadata.record_date||'9999')));}};
}
function validYears(from,to){
 const valid=v=>v===''||(/^\d{1,4}$/.test(String(v))&&Number(v)>=1&&Number(v)<=9999);
 return valid(from)&&valid(to)&&(!from||!to||Number(from)<=Number(to));
}
function recordedYears(r){
 const d=r.metadata.record_date||'',start=Number(d.slice(0,4)),end=/^\d{4}–\d{4}$/.test(d)?Number(d.slice(-4)):start;
 return [start,end];
}
function browsingFacets(index){
 const dates=new Map(),sources=new Map(),decades=new Map(),places=new Map(),add=(map,key)=>{if(key)map.set(key,(map.get(key)||0)+1);};
 for(const r of index.title){
  add(dates,r.metadata.date_type);add(places,r.metadata.locality);for(const id of new Set(r.sources.map(s=>s.source_id)))add(sources,id);
  const [a,b]=recordedYears(r);if(a>=1&&b>=a&&b<=9999)for(let y=Math.floor(a/10)*10;y<=b;y+=10)add(decades,String(y));
 }
 return {places:[...places].sort((a,b)=>collator.compare(a[0],b[0])),dates:[...dates].sort((a,b)=>collator.compare(a[0],b[0])),sources:[...sources].sort((a,b)=>collator.compare(a[0],b[0])),decades:[...decades].sort((a,b)=>Number(a[0])-Number(b[0]))};
}
function find(index,q='',collection='',conflict='',sort='title',from='',to='',type='',dateMeaning='',sourceId='',locality='') {
 if(!validYears(from,to))return [];
 const terms=norm(q).trim().split(/\s+/).filter(Boolean);
 const found=(sort==='date'||sort==='date-desc'?index.date:index.title).filter(r=>{const [year,end]=recordedYears(r);return (!collection||r.collection===collection)&&(!conflict||r.metadata.conflict===conflict)&&(!type||r.metadata.record_type===type)&&(!dateMeaning||r.metadata.date_type===dateMeaning)&&(!locality||r.metadata.locality===locality)&&(!sourceId||r.sources.some(s=>s.source_id===sourceId))&&(!from||(year>0&&end>=Number(from)))&&(!to||(year>0&&year<=Number(to)))&&terms.every(t=>r.search.includes(t));});
 if(sort==='date-desc')found.sort((a,b)=>{const x=a.metadata.record_date||'',y=b.metadata.record_date||'';return (!x)-(!y)||y.localeCompare(x)||collator.compare(a.title,b.title)||collator.compare(a.id,b.id);});
 else if(sort==='title-desc')found.reverse();
 if(sort==='relevance'&&terms.length){
  // Compute relevance once per matching record rather than repeatedly inside the sort comparator.
  const scores=new Map(found.map(r=>{const title=norm(r.title),id=norm(r.id);return [r.id,terms.reduce((n,t)=>n+(title.includes(t)?4:0)+(id.includes(t)?2:0),0)];}));
  found.sort((a,b)=>scores.get(b.id)-scores.get(a.id)||collator.compare(a.title,b.title));
 }return found;
}

// Suggestions are deliberately separate from exact results; they never assert identity or aliases.
const nameWords=s=>norm(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean);
function oneEdit(a,b){
 if(Math.abs(a.length-b.length)>1)return false;
 if(a.length===b.length){let d=[];for(let i=0;i<a.length;i++)if(a[i]!==b[i])d.push(i);return d.length===1||(d.length===2&&d[1]===d[0]+1&&a[d[0]]===b[d[1]]&&a[d[1]]===b[d[0]]);}
 if(a.length>b.length)[a,b]=[b,a];
 let i=0,j=0,skips=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;}else{if(++skips>1)return false;j++;}}return true;
}
function suggest(index,q,collection='',conflict='',from='',to='',type='',dateMeaning='',sourceId='',locality=''){
 const terms=nameWords(q);
 if(!terms.length||terms.length>6||terms.join('').length<4||terms.some(t=>/\d/.test(t)))return [];
 const candidates=find(index,'',collection,conflict,'title',from,to,type,dateMeaning,sourceId,locality);
 return candidates.map(r=>{
   const words=nameWords(r.title);
   // Assign query terms to distinct title words; repeated initials cannot match one word twice.
   const match=(t,w)=>w===t||(t.length===1&&w.startsWith(t))||(t.length>=4&&w.length>=4&&oneEdit(t,w));
   const assigned=new Map();
   function assign(i,seen){for(let j=0;j<words.length;j++){if(seen.has(j)||!match(terms[i],words[j]))continue;seen.add(j);if(!assigned.has(j)||assign(assigned.get(j),seen)){assigned.set(j,i);return true;}}return false;}
   if(!terms.every((_,i)=>assign(i,new Set())))return null;
   if(!terms.some(t=>t.length>=3))return null;
   const score=terms.reduce((n,t)=>n+(words.includes(t)?3:0),0);
   return {r,score};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||collator.compare(a.r.title,b.r.title)).slice(0,5).map(x=>x.r);
}

// Persist only explicitly saved public record IDs; never store queries, summaries or private notes.
const shortlistLimit=100, shortlistKey='nz-national-heritage.shortlist.v1';
function normaliseShortlist(value){
 if(!Array.isArray(value))return [];
 return [...new Set(value.filter(v=>typeof v==='string'&&/^[A-Z0-9-]{1,80}$/.test(v)))].slice(0,shortlistLimit);
}
function readShortlist(storage){
 try{return normaliseShortlist(JSON.parse(storage.getItem(shortlistKey)||'[]'));}catch{return [];}
}
function writeShortlist(storage,ids){
 try{const clean=normaliseShortlist(ids);if(clean.length)storage.setItem(shortlistKey,JSON.stringify(clean));else storage.removeItem(shortlistKey);return true;}catch{return false;}
}

// Research-folder exports use only the current public projection, not cached shortlist titles.
const archiveRoot='https://gmdl74.github.io/nz-national-heritage/';
function researchFolder(ids,records,scopes,paths,release,index){
 if(!release||release.site_url!==archiveRoot||!(/^\d+\.\d+\.\d+$/.test(release.dataset_version))||!Array.isArray(records)||!scopes||!paths||!index||!Array.isArray(index.title))throw Error('Invalid public release');
 const byId=new Map(records.map(r=>[r.id,r])), indexed=new Map(index.title.map(r=>[r.id,r]));
 if(byId.size!==records.length||indexed.size!==index.title.length||byId.size!==indexed.size||Object.keys(scopes).length!==byId.size||Object.keys(paths).length!==byId.size)throw Error('Public exports disagree');
 const selected=[],unavailable=[];
 const nonempty=v=>typeof v==='string'&&v.trim().length>0;
 for(const id of normaliseShortlist(ids)){
  const r=byId.get(id),i=indexed.get(id);
  if(!r&&!i){unavailable.push(id);continue;}
  if(!r||!i||!(/^[a-f0-9]{24}$/.test(paths[id]))||i.path!=='records/'+paths[id]+'.html'||r.title!==i.title||r.summary!==i.summary||r.collection!==i.collection||r.date!==i.metadata.record_date||r.date_type!==i.metadata.date_type||r.record_type!==i.metadata.record_type||r.status!==i.status||!nonempty(scopes[id])||!nonempty(r.attribution)||!nonempty(r.reuse_notice)||!Array.isArray(r.sources)||!r.sources.length||JSON.stringify(r.sources.map(s=>[s.source_id,s.locator]))!==JSON.stringify(i.sources.map(s=>[s.source_id,s.locator])))throw Error('Public record versions disagree');
  const sources=r.sources.map(s=>{const u=new URL(s.url);if(u.protocol!=='https:'||u.username||u.password||![s.source_id,s.title,s.locator].every(nonempty))throw Error('Invalid public source');return {source_id:s.source_id,title:s.title,url:s.url,locator:s.locator};});
  const url=archiveRoot+i.path,version=release.dataset_version;
  selected.push({id,title:r.title,collection:r.collection,date:r.date,date_type:r.date_type,record_type:r.record_type,status:r.status,summary:r.summary,verification_scope:scopes[id],attribution:r.attribution,reuse_notice:r.reuse_notice,url,citation:'New Zealand National Heritage. '+r.title+'. Record '+id+', dataset v'+version+'. '+url,sources});
 }
 return {format:'nznh-research-folder-v1',dataset_version:release.dataset_version,site_url:archiveRoot,notice:'Personal selection of reviewed public summaries, not original archival items. Retain verification limits and item-specific reuse notices. Recheck the live archive before citing or sharing; records may be corrected or withdrawn.',records:selected,unavailable_count:unavailable.length};
}
function folderText(folder){
 const out=['NEW ZEALAND NATIONAL HERITAGE — PERSONAL RESEARCH FOLDER','Dataset version: '+folder.dataset_version,'Selected available records: '+folder.records.length,'Unavailable saved IDs omitted: '+folder.unavailable_count,folder.notice,''];
 for(const r of folder.records){out.push('='.repeat(56),r.title,'Record ID: '+r.id,'Collection: '+r.collection,'Recorded date: '+r.date+' ('+r.date_type+')','Type: '+r.record_type,'Status: '+r.status,r.url,'','Reviewed summary',r.summary,'','Verification scope',r.verification_scope,'','Attribution: '+r.attribution,'Reuse: '+r.reuse_notice,'','Citation: '+r.citation,'','Original source references');for(const s of r.sources)out.push(s.title+' ['+s.source_id+']',s.url,'Locator: '+s.locator,'');}
 return out.join('\n')+'\n';
}

// Spreadsheet-safe, lossless-in-JSON companion export. Prefix potentially executable
// formula cells; quote every field and preserve original sources as JSON.
function folderCsv(folder){
 const cell=value=>{let text=String(value??'');if(/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';};
 const fields=['dataset_version','unavailable_count','id','title','collection','date','date_type','record_type','status','summary','verification_scope','attribution','reuse_notice','url','citation','sources_json','notice'];
 return '\uFEFF'+[fields.map(cell).join(','),...folder.records.map(r=>fields.map(k=>cell(k==='dataset_version'?folder.dataset_version:k==='unavailable_count'?folder.unavailable_count:k==='notice'?folder.notice:k==='sources_json'?JSON.stringify(r.sources):r[k])).join(','))].join('\r\n')+'\r\n';
}

// A single evidence-resolution path for exports and explicit comparisons.
async function loadPublicFolder(ids,get){
 const before=await get('data/release.json');
 const [records,scopes,paths,all]=await Promise.all([get('data/records.json'),get('data/verification-scope.json'),get('data/record-paths.json'),createLoader(get).load()]);
 const after=await get('data/release.json');
 if(JSON.stringify(before)!==JSON.stringify(after))throw Error('Release changed');
 return researchFolder(ids,records,scopes,paths,after,all);
}
function comparisonPair(first,second,saved){
 const ids=normaliseShortlist(saved);
 return first!==second&&ids.includes(first)&&ids.includes(second)?[first,second]:[];
}

// Same versioned storage contract as the record-page citation script.
const recentKey='nz-national-heritage.recent-records.v1',recentOptInKey='nz-national-heritage.recent-enabled.v1';
function recentState(storage){
 try{
  const enabled=storage.getItem(recentOptInKey)==='yes';
  let ids=[];if(enabled){try{ids=normaliseShortlist(JSON.parse(storage.getItem(recentKey)||'[]')).slice(0,12);}catch{}}
  return {enabled,ids,available:true};
 }catch{return {enabled:false,ids:[],available:false};}
}
function setRecentEnabled(storage,enabled){
 try{
  if(enabled){storage.removeItem(recentKey);storage.setItem(recentOptInKey,'yes');}
  else{storage.removeItem(recentOptInKey);storage.removeItem(recentKey);}
  return true;
 }catch{return false;}
}
function clearRecent(storage){try{storage.removeItem(recentKey);return true;}catch{return false;}}
if (typeof module !== 'undefined' && module.exports) module.exports={prepare,find,norm,validateManifest,unpack,loadIndex,createLoader,suggest,oneEdit,normaliseShortlist,readShortlist,writeShortlist,shortlistKey,researchFolder,folderText,folderCsv,loadPublicFolder,comparisonPair,browsingFacets,validYears,recentState,setRecentEnabled,clearRecent};
if (typeof document !== 'undefined') {
  const $=id=>document.getElementById(id), make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
  // Keep the full index and ranking; reduce only the initial/mobile presentation batch.
  // Pin the batch size for this document so resizing cannot skip or duplicate results.
  const limit=window.matchMedia('(max-width: 760px)').matches?10:25; let index, visible=limit, ready=false, generation=0;
  const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
  const loader=createLoader(async path=>{const res=await fetch(path);if(!res.ok)throw Error('load');return res.json();},yieldTask);
  const collectionLabels=new Map([...$('collection').options].map(o=>[o.value,o.textContent]));
  const shortlist=$('research-shortlist'), shortlistItems=$('shortlist-items'), shortlistStatus=$('shortlist-status');
  let storage;try{storage=window.localStorage;}catch{}
  let saved=readShortlist(storage), shortlistGeneration=0, exporting=false;
  const freshGet=async p=>{const response=await fetch(p,{cache:'no-store'});if(!response.ok)throw Error('Public data unavailable');return response.json();};
  const comparePanel=$('compare-workspace'), compareFirst=$('compare-first'), compareSecond=$('compare-second'), compareRun=$('compare-run'), compareStatus=$('compare-status'), compareResults=$('compare-results');
  let comparisonGeneration=0;
  const currentPair=()=>comparisonPair(compareFirst.value,compareSecond.value,saved);
  function invalidateComparison(){
   comparisonGeneration++;compareResults.replaceChildren();compareResults.removeAttribute('aria-busy');compareStatus.textContent='';compareRun.disabled=currentPair().length!==2;
  }
  function refreshCompareOptions(byId){
   const oldA=compareFirst.value,oldB=compareSecond.value,available=saved.filter(id=>byId.has(id));
   for(const field of [compareFirst,compareSecond]){
    field.replaceChildren();for(const id of available){const o=make('option',byId.get(id).title+' — '+id);o.value=id;field.append(o);}
   }
   compareFirst.value=available.includes(oldA)?oldA:available[0]||'';
   compareSecond.value=available.includes(oldB)?oldB:available.find(id=>id!==compareFirst.value)||'';
   comparePanel.hidden=available.length<2;invalidateComparison();
  }
  function compareCard(r,version){
   const card=make('article','');card.className='compare-record';
   const h=make('h3',''),link=make('a',r.title);link.href=r.url;h.append(link);card.append(h,make('p',r.id+' · Dataset v'+version));
   const dl=make('dl','');
   for(const [label,value] of [['Collection',r.collection],['Recorded date',r.date+' ('+r.date_type+')'],['Record type',r.record_type],['Review status',r.status],['Reviewed summary',r.summary],['Verification scope',r.verification_scope]]){
    dl.append(make('dt',label),make('dd',value));
   }
   card.append(dl,make('h4','Original source references'));const sources=make('ul','');
   for(const s of r.sources){const li=make('li',''),a=make('a',s.title);a.href=s.url;li.append(a,make('p',s.source_id+' · '+s.locator));sources.append(li);}
   card.append(sources,make('h4','Attribution and reuse'),make('p',r.attribution),make('p',r.reuse_notice),make('h4','Archive citation'),make('p',r.citation));return card;
  }
  async function runComparison(){
   const selected=currentPair();if(selected.length!==2)return;
   const token=++comparisonGeneration;compareRun.disabled=true;compareResults.replaceChildren();compareResults.setAttribute('aria-busy','true');compareStatus.textContent='Loading current public evidence…';
   try{
    const folder=await loadPublicFolder(selected,freshGet);
    if(token!==comparisonGeneration)return;
    if(JSON.stringify(selected)!==JSON.stringify(currentPair())||folder.records.length!==2)throw Error('Comparison unavailable');
    const fragment=document.createDocumentFragment();for(const r of folder.records)fragment.append(compareCard(r,folder.dataset_version));compareResults.append(fragment);
    compareStatus.textContent='Two records compared from dataset v'+folder.dataset_version+'. No relationship or identity inferred.';
   }catch{if(token===comparisonGeneration)compareStatus.textContent='Comparison unavailable. Records or public data may have changed. Retry or reopen your shortlist.';}
   finally{if(token===comparisonGeneration){compareResults.removeAttribute('aria-busy');compareRun.disabled=currentPair().length!==2;}}
  }
  const buttons=()=>{for(const b of document.querySelectorAll('button[data-save-record]')){const on=saved.includes(b.dataset.saveRecord);b.setAttribute('aria-pressed',String(on));}};
  function updateCount(){$('shortlist-count').textContent=String(saved.length);$('shortlist-clear').hidden=!saved.length;$('folder-actions').hidden=!saved.length;buttons();}
  async function showShortlist(focusAfter=false){
   const token=++shortlistGeneration;updateCount();invalidateComparison();comparePanel.hidden=true;
   if(!shortlist.open)return;
   shortlistItems.replaceChildren();
   if(!saved.length){shortlistItems.removeAttribute('aria-busy');shortlistItems.append(make('li','No saved records yet.'));if(focusAfter)shortlist.querySelector('summary').focus();return;}
   shortlistItems.setAttribute('aria-busy','true');
   try{
    const all=await loader.load();if(token!==shortlistGeneration)return;
    const byId=new Map(all.title.map(r=>[r.id,r]));refreshCompareOptions(byId);
    for(const id of saved){const li=make('li',''),r=byId.get(id);
     if(r){const a=make('a',r.title);a.href=r.path;li.append(a,make('span',' · '+id));}
     else li.append(make('span',id+' — no longer in the current public index.'));
     const remove=make('button','Remove');remove.type='button';remove.setAttribute('aria-label','Remove '+(r?r.title:id)+' from shortlist');remove.addEventListener('click',()=>{saved=saved.filter(x=>x!==id);persist('Record removed.',true);});li.append(remove);shortlistItems.append(li);
    }
   }catch{if(token===shortlistGeneration)shortlistItems.append(make('li','Saved IDs retained; the public index is unavailable. Close and reopen the shortlist to retry.'));}
   finally{if(token===shortlistGeneration){shortlistItems.removeAttribute('aria-busy');if(focusAfter)(shortlistItems.querySelector('button')||shortlist.querySelector('summary')).focus();}}
  }
  function persist(message,focusAfter=false){const ok=writeShortlist(storage,saved);shortlistStatus.textContent=message+(ok?'':' Browser storage unavailable; changes last only on this page.');showShortlist(focusAfter);}
  function saveButton(r){const b=make('button','Save record');b.type='button';b.dataset.saveRecord=r.id;b.setAttribute('aria-label','Save record: '+r.title);b.setAttribute('aria-pressed',String(saved.includes(r.id)));b.addEventListener('click',()=>{if(saved.includes(r.id)){saved=saved.filter(x=>x!==r.id);persist('Record removed.');}else if(saved.length>=shortlistLimit){shortlist.open=true;shortlistStatus.textContent='Shortlist limit reached. Remove a record before saving another.';}else{saved=[...saved,r.id];persist('Record saved.');}});return b;}
  async function downloadFolder(format){
   if(exporting||!saved.length)return;
   exporting=true;const selected=saved.slice();const controls=[$('folder-text'),$('folder-json'),$('folder-csv')];controls.forEach(b=>b.disabled=true);
   shortlistStatus.textContent='Preparing research folder from public records…';
   try{
    const folder=await loadPublicFolder(selected,freshGet);
    if(JSON.stringify(selected)!==JSON.stringify(saved))throw Error('Shortlist changed');
    if(!folder.records.length){shortlistStatus.textContent='No saved records remain in the current public archive. No file downloaded.';return;}
    const json=format==='json',csv=format==='csv',content=json?JSON.stringify(folder,null,2)+'\n':csv?folderCsv(folder):folderText(folder);
    const blobUrl=URL.createObjectURL(new Blob([content],{type:(json?'application/json':csv?'text/csv':'text/plain')+';charset=utf-8'})),a=make('a','');
    a.href=blobUrl;a.download='NZNH-research-folder-v'+folder.dataset_version+(json?'.json':csv?'.csv':'.txt');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(blobUrl),1000);
    shortlistStatus.textContent='Research folder prepared: '+folder.records.length+' available record(s). '+folder.unavailable_count+' unavailable saved record(s) omitted.';
   }catch{shortlistStatus.textContent='Research folder unavailable. The public data or shortlist may have changed; retry. No incomplete folder downloaded.';}
   finally{exporting=false;controls.forEach(b=>b.disabled=false);}
  }
  if(shortlist){compareFirst.addEventListener('change',invalidateComparison);compareSecond.addEventListener('change',invalidateComparison);compareRun.addEventListener('click',runComparison);$('folder-text').addEventListener('click',()=>downloadFolder('text'));$('folder-json').addEventListener('click',()=>downloadFolder('json'));$('folder-csv').addEventListener('click',()=>downloadFolder('csv'));shortlist.hidden=false;updateCount();shortlist.addEventListener('toggle',()=>{if(shortlist.open)showShortlist();else{shortlistGeneration++;shortlistItems.removeAttribute('aria-busy');invalidateComparison();}});$('shortlist-clear').addEventListener('click',()=>{saved=[];persist('Shortlist cleared.',true);});window.addEventListener('storage',e=>{if(e.key===shortlistKey||e.key===null){saved=readShortlist(storage);showShortlist();}});}
  const recentPanel=$('recently-viewed'),recentToggle=$('recent-toggle'),recentClear=$('recent-clear'),recentStatus=$('recent-status'),recentItems=$('recent-items');
  let recentGeneration=0;
  async function showRecent(message=''){
   const token=++recentGeneration,state=recentState(storage);
   recentToggle.textContent=state.enabled?'Turn off and clear recent records':'Enable recent records';
   recentToggle.disabled=!state.available;recentClear.hidden=!state.enabled||!state.ids.length;
   recentItems.replaceChildren();recentItems.removeAttribute('aria-busy');recentItems.hidden=!state.enabled||!state.ids.length;
   recentStatus.textContent=message||(!state.available?'Browser storage is unavailable.':state.enabled?(state.ids.length?'Recent records are enabled.':'Enabled. Open a record page to begin.'):'Recent records are off.');
   if(!recentPanel.open||!state.enabled||!state.ids.length)return;
   recentItems.setAttribute('aria-busy','true');
   try{
    // Resolve only against the current public index; never display cached titles.
    const all=await createLoader(freshGet).load();if(token!==recentGeneration)return;
    const now=recentState(storage);if(!now.enabled||JSON.stringify(now.ids)!==JSON.stringify(state.ids))return;
    const byId=new Map(all.title.map(r=>[r.id,r]));let missing=0;
    for(const id of state.ids){const r=byId.get(id);if(!r){missing++;continue;}const li=make('li',''),a=make('a',r.title);a.href=r.path;li.append(a);recentItems.append(li);}
    if(missing)recentStatus.textContent=missing+' previously viewed record(s) are unavailable in the current index and omitted.';
    if(!recentItems.children.length)recentItems.hidden=true;
   }catch{if(token===recentGeneration)recentStatus.textContent='Current public index unavailable. Reopen this panel to retry.';}
   finally{if(token===recentGeneration)recentItems.removeAttribute('aria-busy');}
  }
  if(recentPanel){
   $('research-tools').hidden=false;recentPanel.hidden=false;
   recentToggle.addEventListener('click',()=>{const enable=!recentState(storage).enabled;const ok=setRecentEnabled(storage,enable);showRecent(ok?(enable?'Enabled. Open a record page to begin.':'Recent records turned off and cleared.'):'Browser storage could not be updated. Use browser site-data settings if needed.');});
   recentClear.addEventListener('click',()=>{const ok=clearRecent(storage);showRecent(ok?'Recently viewed records cleared.':'Could not clear browser storage. Use browser site-data settings.');recentToggle.focus();});
   recentPanel.addEventListener('toggle',()=>{if(recentPanel.open)showRecent();else{recentGeneration++;recentItems.removeAttribute('aria-busy');}});
   window.addEventListener('storage',e=>{if(e.key===recentKey||e.key===recentOptInKey||e.key===null)showRecent();});
   window.addEventListener('pageshow',e=>{if(e.persisted)showRecent();});
   if(location.hash==='#recently-viewed')recentPanel.open=true;
  }
  const advanced=$('advanced-search'),dateMeaning=$('date-meaning'),sourceId=$('source-id'),locality=$('locality'),decade=$('decade');
  let facetIndex=null;
  function syncDecade(){const from=Number($('from').value),to=Number($('to').value);const v=String(from);decade.value=from>0&&to===Math.min(from+9,9999)&&from%10===0&&[...decade.options].some(o=>o.value===v)?v:'';}
  function populateAdvanced(){
   if(!index||facetIndex===index)return;
   const facets=browsingFacets(index),query=new URLSearchParams(location.search);
   const fill=(field,entries,label,format)=>{const prev=field.value||query.get(field.id)||'';const first=make('option',label);first.value='';field.replaceChildren(first);const fragment=document.createDocumentFragment();for(const [value,n] of entries){const o=make('option',format(value)+' ('+n+')');o.value=value;fragment.append(o);}field.append(fragment);if([...field.options].some(o=>o.value===prev))field.value=prev;};
   fill(dateMeaning,facets.dates,'All date meanings',x=>x);fill(sourceId,facets.sources,'All source identifiers',x=>x);fill(locality,facets.places,'All recorded localities',x=>x);fill(decade,facets.decades,'Custom or all years',x=>x+'s');
   facetIndex=index;syncDecade();
  }
  function render(append=false){if(!ready)return;
    const yearsValid=validYears($('from').value,$('to').value)&&$('from').validity.valid&&$('to').validity.valid;
    const found=yearsValid?find(index,$('q').value,$('collection').value,$('conflict').value,$('sort').value,$('from').value,$('to').value,$('type').value,dateMeaning.value,sourceId.value,locality.value):[];
 const url=new URL(location.href);for(const id of ['q','collection','conflict','sort','from','to','type','date-meaning','source-id','locality']){const v=$(id).value;if(v)url.searchParams.set(id,v);else url.searchParams.delete(id);}if(url.href!==location.href)history.replaceState(null,'',url);
    $('count').textContent=`${found.length} of ${index.title.length} reviewed records in scope · showing ${Math.min(visible,found.length)}`;
    if(!append)$('results').replaceChildren();
    if(!found.length)$('results').append(make('p',index.total===0?'No reviewed public records are available in this preview.':index.title.length?'No records match these filters. Try a shorter name or clear a filter.':'No reviewed records in this collection.'));
    if(!found.length){
      const q=$('q').value,from=$('from').value,to=$('to').value;
      if(!validYears(from,to)||!$('from').validity.valid||!$('to').validity.valid)$('results').append(make('p','Enter whole years from 1 to 9999, with From year no later than To year.'));
      else {const alternatives=suggest(index,q,$('collection').value,$('conflict').value,from,to,$('type').value,dateMeaning.value,sourceId.value,locality.value);
        if(alternatives.length){const section=make('section','');section.className='search-suggestions';section.append(make('h2','Possible title matches'),make('p','These are spelling or initial-based suggestions, not verified identities or exact search results. Check the original evidence.'));const list=make('ul','');for(const r of alternatives){const li=make('li',''),a=make('a',r.title);a.href=r.path;li.append(a);if(shortlist)li.append(saveButton(r));list.append(li);}section.append(list);$('results').append(section);}
      }
    }
    const start=append?Math.max(0,visible-limit):0;let firstNew=null;const fragment=document.createDocumentFragment();
    for(const r of found.slice(start,visible)){
      const a=make('article',''),h=make('h3',''),link=make('a',r.title);a.className='search-record-card';link.href=r.path;h.append(link);
      const collectionLabel=collectionLabels.get(r.collection)||r.collection;
      const category=make('p',collectionLabel);category.className='eyebrow search-record-collection';
      const details=make('p',[r.metadata.record_date,r.metadata.date_type,r.metadata.record_type].filter(Boolean).join(' · '));details.className='search-record-date';
      const context=make('p',[r.metadata.author_display,r.metadata.conflict,r.metadata.locality].filter(Boolean).join(' · '));context.className='search-record-context';
      const foot=make('div','');foot.className='search-record-footer';const status=make('span',r.status+' · '+r.id);status.className='search-record-status';foot.append(status);
      if(shortlist)foot.append(saveButton(r));
      a.append(category,h,details,make('p',r.summary));if(context.textContent)a.append(context);a.append(foot);
      fragment.append(a);if(!firstNew)firstNew=link;
    }
    $('results').append(fragment);
    $('more').hidden=found.length<=visible;if(append&&firstNew)firstNew.focus();
  }
  async function changeScope(){const token=++generation;ready=false;visible=limit;$('count').textContent='Loading reviewed records…';$('results').setAttribute('aria-busy','true');$('results').replaceChildren();$('more').hidden=true;$('retry').hidden=true;$('conflict').disabled=true;$('type').disabled=true;for(const field of [dateMeaning,sourceId,locality,decade])field.disabled=true;
    try{const next=await loader.load($('collection').value);if(token!==generation)return;index=next;
      const selected=$('conflict').value||new URLSearchParams(location.search).get('conflict')||'';$('conflict').replaceChildren(make('option','All conflicts'));$('conflict').firstChild.value='';
      for(const c of [...new Set(index.title.map(r=>r.metadata.conflict).filter(Boolean))].sort()){const o=make('option',c);o.value=c;$('conflict').append(o);}if([...$('conflict').options].some(o=>o.value===selected))$('conflict').value=selected;
      const selectedType=$('type').value||new URLSearchParams(location.search).get('type')||'';$('type').replaceChildren(make('option','All record types'));$('type').firstChild.value='';for(const t of [...new Set(index.title.map(r=>r.metadata.record_type).filter(Boolean))].sort()){const o=make('option',t.replaceAll('-',' '));o.value=t;$('type').append(o);}if([...$('type').options].some(o=>o.value===selectedType))$('type').value=selectedType;
      if(advanced.open||dateMeaning.value||sourceId.value||locality.value||new URLSearchParams(location.search).has('date-meaning')||new URLSearchParams(location.search).has('source-id')||new URLSearchParams(location.search).has('locality')){advanced.open=true;populateAdvanced();}
      ready=true;$('conflict').disabled=false;$('type').disabled=false;for(const field of [dateMeaning,sourceId,locality,decade])field.disabled=false;render();
    }catch(e){if(token!==generation)return;$('count').textContent='Search unavailable';$('results').replaceChildren(make('p','The search index could not be loaded. Retry or browse collection pages.'));$('retry').hidden=false;}
    finally{if(token===generation)$('results').setAttribute('aria-busy','false');}}
  const params=new URLSearchParams(location.search);for(const id of ['q','sort','from','to']){const v=params.get(id);if(v!==null&& (id!=='sort'||[...$(id).options].some(o=>o.value===v)))$(id).value=v;}const param=params.get('collection');if([...$('collection').options].some(o=>o.value===param))$('collection').value=param;
  for(const id of ['q','collection','sort','clear','from','to'])$(id).disabled=false;
  for(const id of ['q','conflict','sort','from','to','type'])$(id).addEventListener(id==='q'?'input':'change',()=>{visible=limit;render();});
  advanced.hidden=false;
  advanced.addEventListener('toggle',()=>{if(advanced.open&&ready)populateAdvanced();});
  for(const field of [dateMeaning,sourceId,locality])field.addEventListener('change',()=>{visible=limit;render();});
  decade.addEventListener('change',()=>{const y=decade.value;if(y){$('from').value=String(Math.max(1,Number(y)));$('to').value=String(Math.min(9999,Number(y)+9));}else{$('from').value='';$('to').value='';}visible=limit;render();});
  for(const id of ['from','to'])$(id).addEventListener('change',syncDecade);
  $('collection').addEventListener('change',changeScope);
  $('clear').addEventListener('click',()=>{$('q').value='';$('collection').value='';$('conflict').value='';$('sort').value='relevance';$('from').value='';$('to').value='';$('type').value='';dateMeaning.value='';sourceId.value='';locality.value='';decade.value='';history.replaceState(null,'',location.pathname);changeScope();$('q').focus();});
  $('retry').addEventListener('click',()=>{changeScope();$('q').focus();});
  $('more').addEventListener('click',()=>{visible+=limit;render(true);});changeScope();
}
