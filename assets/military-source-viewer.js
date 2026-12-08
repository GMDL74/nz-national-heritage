/* Local source file viewer: no upload, network, storage or executable spreadsheet content. */
(() => {
'use strict';
const root=document.getElementById('military-viewer');if(!root)return;
const $=id=>document.getElementById(id);
const file=$('military-file'),q=$('military-query'),search=$('military-search'),clear=$('military-clear'),status=$('military-status'),results=$('military-results');
let rows=[],epoch=0;
const MAX=45000000, MAXROWS=250000, MAXCOL=128;
function parseCSV(text){
  const out=[];let row=[],value='',quoted=false;
  const push=()=>{if(value.length>1000000||row.length>=MAXCOL)throw Error('Unsupported cell or column size');row.push(value);value='';};
  const finish=()=>{push();if(row.some(v=>v!==''))out.push(row);row=[];if(out.length>MAXROWS)throw Error('Too many rows');};
  for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++;}else quoted=false;}else value+=c;}else if(c==='"'&&value===''){quoted=true;}else if(c===','){push();}else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;finish();}else value+=c;}
  if(quoted)throw Error('Unterminated CSV quotation');
  if(value||row.length)finish();return out;
}
async function xlsx(buffer){
  if(typeof DecompressionStream!=='function')throw Error('Save the spreadsheet as CSV in a spreadsheet application.');
  const v=new DataView(buffer),bytes=new Uint8Array(buffer);let e=-1;
  for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(v.getUint32(p,true)===0x06054b50&&p+22+v.getUint16(p+20,true)===bytes.length){e=p;break;}
  if(e<0)throw Error('Invalid XLSX archive');
  const count=v.getUint16(e+10,true),start=v.getUint32(e+16,true),dirSize=v.getUint32(e+12,true);
  if(count>1000||start+dirSize>e||v.getUint16(e+4,true)||v.getUint16(e+6,true))throw Error('Unsupported XLSX archive');
  const entries=new Map();let p=start,total=0;
  for(let i=0;i<count;i++){
    if(p+46>e||v.getUint32(p,true)!==0x02014b50)throw Error('Invalid XLSX directory');
    const method=v.getUint16(p+10,true),flags=v.getUint16(p+8,true),packed=v.getUint32(p+20,true),size=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),offset=v.getUint32(p+42,true);
    if(p+46+nl+extra+comment>e||flags&1)throw Error('Unsupported ZIP member');
    const name=new TextDecoder().decode(bytes.subarray(p+46,p+46+nl));if(entries.has(name))throw Error('Duplicate ZIP member');
    total+=size;if(total>100000000)throw Error('Expanded spreadsheet exceeds 100 MB');
    entries.set(name,{method,packed,size,offset});p+=46+nl+extra+comment;
  }
  async function read(name){
    const m=entries.get(name);if(!m)return null;const o=m.offset;
    if(o+30>start||v.getUint32(o,true)!==0x04034b50||m.size>65000000)throw Error('Invalid ZIP member');
    const begin=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true);if(begin+m.packed>start)throw Error('Truncated ZIP member');
    let a=bytes.subarray(begin,begin+m.packed);
    if(m.method===8){
      const reader=new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const chunks=[];let n=0;
      try{for(;;){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>m.size||n>65000000)throw Error('Expanded ZIP member exceeds limit');chunks.push(r.value);}}finally{await reader.cancel();}
      a=new Uint8Array(n);let at=0;for(const c of chunks){a.set(c,at);at+=c.length;}
    }else if(m.method!==0)throw Error('Unsupported compression method');
    if(a.length!==m.size)throw Error('ZIP member size mismatch');
    const xml=new TextDecoder('utf-8',{fatal:true}).decode(a);if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Unsupported XML');
    const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('Invalid spreadsheet XML');return doc;
  }
  const all=(node,tag)=>Array.from(node.getElementsByTagNameNS('*',tag));
  const shared=await read('xl/sharedStrings.xml');const strings=shared?all(shared,'si').map(si=>all(si,'t').map(t=>t.textContent).join('')):[];
  const sheet=await read('xl/worksheets/sheet1.xml');if(!sheet)throw Error('First worksheet unavailable; save as CSV.');
  const out=[];
  for(const r of all(sheet,'row')){
    const cells=[];for(const c of all(r,'c')){
      const ref=c.getAttribute('r')||'',m=/^([A-Z]{1,3})[0-9]+$/.exec(ref);if(!m)continue;
      let col=0;for(const l of m[1])col=col*26+l.charCodeAt(0)-64;col--;if(col>=MAXCOL)throw Error('Too many columns');
      const type=c.getAttribute('t'),val=all(c,'v')[0]?.textContent||'';
      cells[col]=type==='s'?(strings[Number(val)]??''):type==='inlineStr'?all(c,'t').map(t=>t.textContent).join(''):val;
    }
    if(cells.some(x=>x!==undefined&&x!=='')){out.push(Array.from({length:cells.length},(_,i)=>cells[i]??''));if(out.length>MAXROWS)throw Error('Too many rows');}
  }
  return out;
}
function reset(){epoch++;rows=[];file.value='';q.value='';q.disabled=search.disabled=true;results.replaceChildren();status.textContent='Select a source file to begin.';}
file.addEventListener('change',async()=>{const token=++epoch;rows=[];results.replaceChildren();q.disabled=search.disabled=true;const f=file.files[0];if(!f)return;
  status.textContent='Reading selected file locally…';
  try{if(!f.size||f.size>MAX)throw Error('Choose a file up to 45 MB.');let loaded;
    if(/\.csv$/i.test(f.name))loaded=parseCSV((await f.text()).replace(/^\uFEFF/,''));
    else if(/\.xlsx$/i.test(f.name))loaded=await xlsx(await f.arrayBuffer());else throw Error('Choose CSV or XLSX.');
    if(token!==epoch)return;if(loaded.length<2)throw Error('No data rows found.');rows=loaded;q.disabled=search.disabled=false;status.textContent=(rows.length-1).toLocaleString()+' rows available in this local file (first populated row treated as header). Search results are not verified claims.';
  }catch(e){if(token===epoch)status.textContent='Could not read this source. '+e.message;}
});
function find(){results.replaceChildren();const term=q.value.trim().toLocaleLowerCase();if(term.length<2){status.textContent='Enter at least two characters.';return;}let n=0;const fragment=document.createDocumentFragment();for(let i=1;i<rows.length;i++){const r=rows[i];if(!r.some(v=>String(v).toLocaleLowerCase().includes(term)))continue;n++;if(n>50)continue;const details=document.createElement('details'),summary=document.createElement('summary'),dl=document.createElement('dl');summary.textContent='Source row '+(i+1)+' — '+r.filter(Boolean).slice(0,3).join(' · ').slice(0,200);details.append(summary);for(let j=0;j<r.length;j++){if(!r[j])continue;const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=rows[0][j]||'Column '+(j+1);dd.textContent=String(r[j]).slice(0,4000);dl.append(dt,dd);}details.append(dl);fragment.append(details);}results.append(fragment);status.textContent=n.toLocaleString()+' matching source rows; showing up to 50. Verify against the original archive.';}
search.addEventListener('click',find);q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();find();}});clear.addEventListener('click',reset);root.hidden=false;
})();
