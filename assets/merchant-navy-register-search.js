'use strict';
(() => {
 const controls=document.getElementById('vessel-controls'), query=document.getElementById('vessel-query'), status=document.getElementById('vessel-status'), results=document.getElementById('vessel-results'), more=document.getElementById('vessel-more');
 const sources={vessels:{label:'Vessel',path:'data/merchant-navy-vessel-index-v1.csv',count:3205}};
 const cache=new Map();
 let matches=[],shown=0,request=0;
 function parse(text){
  const rows=[]; let row=[],field='',quoted=false;
  text=text.replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){
   const c=text[i];
   if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else quoted=false;}else field+=c;}
   else if(c==='"'&&field==='')quoted=true;
   else if(c===','){row.push(field);field='';}
   else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);rows.push(row);row=[];field='';}
   else field+=c;
  }
  if(quoted)throw Error('Unclosed CSV quotation');
  if(field||row.length){row.push(field);rows.push(row);}
  return rows;
 }
 const norm=s=>s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'');
 async function load(key){
  if(!cache.has(key)){
   const {path,label,count}=sources[key];
   const response=await fetch(path);if(!response.ok)throw Error('Register unavailable');
   const rows=parse(await response.text()),headers=rows.shift();
   if(!headers||headers.join('|')!=='Record ID|Name of Vessel|Type of Vessel|Year Built|Place Built|Builders Yard|Gross Tonnage'||rows.some(r=>r.length!==headers.length))throw Error('Unexpected source columns');
   const populated=rows.map((values,i)=>({values,headers,label,row:i+2})).filter(r=>r.values.some(v=>v.trim()));
   if(populated.length!==count)throw Error('Source row count mismatch');
   cache.set(key,populated.map(r=>({...r,haystack:norm(r.values.join(' '))})));
  }
  return cache.get(key);
 }
 function render(){
  const end=Math.min(shown+50,matches.length);
  for(;shown<end;shown++){
   const r=matches[shown],article=document.createElement('article'),heading=document.createElement('h3'),dl=document.createElement('dl');
   article.className='collection';heading.textContent=(r.values[1]||'Unnamed vessel')+' — record '+r.values[0];article.append(heading);
   r.headers.forEach((label,i)=>{if(!r.values[i].trim())return;const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label.trim();dd.textContent=r.values[i];dl.append(dt,dd);});
   article.append(dl);results.append(article);
  }
  status.textContent=matches.length+' matching source rows; showing '+shown+'. A match is not proof of vessel identity.';
  more.hidden=shown>=matches.length;
 }
 async function search(){
  const id=++request,terms=norm(query.value.trim()).split(/\s+/).filter(Boolean);results.replaceChildren();matches=[];shown=0;more.hidden=true;
  if(!terms.length){status.textContent='Enter a search term.';return;}
  status.textContent='Loading vessel register…';
  try{const rows=await load('vessels');if(id!==request)return;matches=rows.filter(r=>terms.every(t=>r.haystack.includes(t)));render();}
  catch{if(id===request)status.textContent='Unable to load the register. Download the finding aid CSV above and try again later.';}
 }
 document.getElementById('vessel-submit').addEventListener('click',search);
 query.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();search();}});
 more.addEventListener('click',render);
 controls.hidden=false;
})();
