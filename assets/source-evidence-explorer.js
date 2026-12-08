/* Local evidence explorer: exact archival identifier, not an inferred person profile. */
(function(){
'use strict';
const sources=[
{id:'ww1',label:'WWI Roll of Honour',field:'Given name',locator:'Worksheet row'},
{id:'rnzaf',label:'RNZAF deceased personnel',field:'Given names',locator:'Worksheet row'},
{id:'pow',label:'WWII prisoner-of-war register',field:'Initials',locator:'Worksheet row'},
{id:'german-pow',label:'German captivity register',field:'Given names',locator:'Logical CSV record ordinal'}
];
const valid=id=>typeof id==='string'&&/^C?[1-9][0-9]{0,9}$/.test(id);
function collect(source,names,refs,id){
 if(!valid(id)||!Array.isArray(names.rows)||!Array.isArray(refs.pairs))throw Error('Invalid index');
 const nameRows=names.rows.filter(r=>r[0]===id),refRows=refs.pairs.filter(r=>r[0]===id);
 const named=new Map();
 for(const r of nameRows){
  if(r.length!==4||!Number.isInteger(r[1])||r.slice(2).some(v=>typeof v!=='string'||!v||v.length>100)||named.has(r[1]))throw Error('Invalid name row');
  named.set(r[1],r);
 }
 const result=refRows.map(r=>{
  if(r.length!==2||!Number.isInteger(r[1]))throw Error('Invalid reference row');
  const n=named.get(r[1]);named.delete(r[1]);
  return {source:source.id,ordinal:r[1],surname:n?n[2]:null,given:n?n[3]:null};
 });
 if(named.size)throw Error('Name/reference mismatch');
 return result;
}
if(typeof module!=='undefined'&&module.exports){module.exports={sources,collect,valid};return;}
const $=id=>document.getElementById(id),root=$('evidence-explorer-controls');if(!root)return;
const query=$('evidence-explorer-id'),status=$('evidence-explorer-status'),result=$('evidence-explorer-results');
const cache=new Map();let sequence=0;
function load(path){if(!cache.has(path))cache.set(path,fetch(path,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json();}).catch(e=>{cache.delete(path);throw e;}));return cache.get(path);}
function node(tag,value){const e=document.createElement(tag);e.textContent=value;return e;}
function link(text,url){const a=node('a',text);a.href=url;return a;}
async function run(){
 const id=query.value.trim().toUpperCase(),seq=++sequence;result.replaceChildren();
 if(!valid(id)){status.textContent='Enter an exact Cenotaph identifier, including its C prefix if listed.';return;}
 status.textContent='Comparing local source indexes…';
 const settled=await Promise.allSettled(sources.map(async s=>{
  const [n,r]=await Promise.all([load('data/'+s.id+'-name-index-v1.json'),load('data/'+s.id+'-reference-locators-v1.json')]);
  return {s,rows:collect(s,n,r,id),meta:n.source};
 }));
 if(seq!==sequence)return;
 let total=0,matched=0;const failed=[];
 for(let i=0;i<settled.length;i++){
  const job=settled[i];if(job.status!=='fulfilled'){failed.push(sources[i].label);continue;}
  const {s,rows,meta}=job.value;if(!rows.length)continue;
  matched++;total+=rows.length;
  const section=document.createElement('section');section.append(node('h3',s.label),node('p',rows.length+' source reference(s) · '+meta.credit+' · '+meta.licence));
  const list=document.createElement('ul');
  for(const r of rows){const li=node('li',s.locator+' '+r.ordinal+' — '+(r.surname===null?'Reference only; name not in reviewed projection':'Surname: '+r.surname+' · '+s.field+': '+r.given));list.append(li);}
  const links=document.createElement('p');links.append(link('Original dataset and licence','research-directory.html#'+s.id+'-reference-index'),document.createTextNode(' · '),link('Download name projection','data/'+s.id+'-name-index-v1.csv'));
  section.append(list,links);result.append(section);
 }
 if(total){const p=document.createElement('p');p.append(link('Open original Online Cenotaph catalogue entry','https://www.aucklandmuseum.com/war-memorial/online-cenotaph/record/'+encodeURIComponent(id)));result.append(p);}
 status.textContent=total?total+' source references across '+matched+' source collections for '+id+'. Not a verified identity or biography.':'No matching references in successfully searched indexes.';
 if(failed.length)status.textContent+=' Unavailable: '+failed.join('; ')+'. Results incomplete.';
}
root.hidden=false;$('evidence-explorer-button').addEventListener('click',run);query.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();run();}});
const id=new URLSearchParams(location.search).get('evidence');if(id&&valid(id)){query.value=id;run();}
})();
