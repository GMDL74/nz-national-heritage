'use strict';
// Share the evidence-bearing gallery entry, never just an uncredited image file.
function galleryReference(href,id){
 if(typeof id!=='string'||!/^visual-[a-z0-9-]+$/.test(id))return '';
 try{const u=new URL(href);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.pathname.endsWith('/visual-archive.html'))return '';u.search='';u.hash=id;return u.href;}catch{return '';}
}
// Ignore completions from a previous selection or a closed viewer.
function imageLoadTracker(){
 let generation=0;
 return {begin(){return ++generation},cancel(){generation++},current(token){return generation===token}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={galleryReference,imageLoadTracker};
if(typeof document!=='undefined')(()=>{
 const gallery=document.querySelector('div.editorial-gallery');
 if(!gallery||typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return;
 const items=[...gallery.querySelectorAll('figure.editorial-gallery')].map(figure=>({figure,link:figure.querySelector(':scope > a'),image:figure.querySelector('img'),caption:figure.querySelector('figcaption')})).filter(x=>x.link&&x.image&&x.caption);
 if(!items.length)return;
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;};
 const button=(cls,text)=>{const el=make('button',cls,text);el.type='button';return el;};
 const d=make('dialog','archive-viewer');d.id='archive-viewer';d.setAttribute('aria-labelledby','viewer-title');
 const bar=make('div','viewer-bar'),title=make('h2','','Archival image viewer');title.id='viewer-title';
 const close=button('viewer-close','Close');bar.append(title,close);
 const tools=make('div','viewer-tools'),prev=button('','Previous'),next=button('','Next'),zoom=button('','Zoom in'),status=make('p','viewer-status');status.setAttribute('role','status');zoom.setAttribute('aria-pressed','false');
 tools.append(prev,next,zoom,status);
 const stage=make('div','viewer-stage');stage.tabIndex=0;stage.setAttribute('role','region');stage.setAttribute('aria-label','Image inspection area; scroll to pan when zoomed');
 const im=make('img','viewer-image');im.alt='';stage.append(im);
 const caption=make('div','viewer-caption'),original=make('a','viewer-original','Open full-size image file');
 const loadStatus=make('p','viewer-load-status');loadStatus.setAttribute('role','status');
 const share=button('','Create image reference link'),reference=make('div','viewer-reference'),label=make('label','','Shareable image and provenance link'),field=make('input'),help=make('p','','Copy this link to share the archive entry with its source and rights information, rather than an uncredited image.');
 field.type='text';field.readOnly=true;field.id='viewer-reference-link';label.htmlFor=field.id;reference.hidden=true;reference.append(label,field,help);
 d.append(bar,tools,stage,loadStatus,caption,original,share,reference);document.body.append(d);
 let index=0,returnTo=null;const tracker=imageLoadTracker();
 function clearReference(){reference.hidden=true;field.value='';}
 share.addEventListener('click',()=>{const url=galleryReference(window.location.href,items[index].figure.id);if(!url)return;field.value=url;reference.hidden=false;field.focus();field.select();});
 function imageResult(token,ok){if(!tracker.current(token))return;loadStatus.textContent=ok?'':'The full-size preview could not load. The source, attribution and rights information remain below; try the image file or original source link.';zoom.disabled=!ok;}

 function setZoom(on){stage.classList.toggle('is-zoomed',on);zoom.setAttribute('aria-pressed',String(on));zoom.textContent=on?'Zoom out':'Zoom in';stage.scrollTop=0;stage.scrollLeft=0;}
 function show(i){index=i;const item=items[i],token=tracker.begin();setZoom(false);clearReference();im.alt=item.image.alt;original.href=item.link.href;caption.replaceChildren(...[...item.caption.childNodes].map(n=>n.cloneNode(true)));status.textContent='Image '+(i+1)+' of '+items.length;prev.disabled=i===0;next.disabled=i===items.length-1;share.disabled=!galleryReference(window.location.href,item.figure.id);
  // Preserve immediate zoom behaviour; disable only on confirmed image failure.
  zoom.disabled=false;loadStatus.textContent='Loading full-size preview…';im.src=item.link.href;
  if(typeof im.decode==='function')im.decode().then(()=>imageResult(token,true),()=>imageResult(token,false));
  else {loadStatus.textContent='';}
 }
 function open(i,trigger){returnTo=trigger;show(i);if(!d.open)d.showModal();close.focus();}
 items.forEach((item,i)=>{const inspect=button('inspect-image','Inspect image');inspect.setAttribute('aria-label','Inspect image: '+(item.caption.querySelector('strong')?.textContent||item.image.alt));inspect.addEventListener('click',()=>open(i,inspect));item.figure.append(inspect);});
 close.addEventListener('click',()=>d.close());
 prev.addEventListener('click',()=>{if(index>0){show(index-1);if(prev.disabled)next.focus();}});
 next.addEventListener('click',()=>{if(index+1<items.length){show(index+1);if(next.disabled)prev.focus();}});
 zoom.addEventListener('click',()=>setZoom(zoom.getAttribute('aria-pressed')!=='true'));
 d.addEventListener('close',()=>{tracker.cancel();setZoom(false);clearReference();loadStatus.textContent='';im.removeAttribute('src');returnTo?.focus();});
})();
