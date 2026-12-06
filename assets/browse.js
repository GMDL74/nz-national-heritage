'use strict';
(()=>{
 const menu=document.querySelector('.mobile-menu');
 if(menu){
  const summary=menu.querySelector('summary');
  menu.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;summary.focus();}});
  matchMedia('(max-width: 760px)').addEventListener?.('change',()=>{menu.open=false;});
 }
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
 d.append(bar,tools,stage,caption,original);document.body.append(d);
 let index=0,returnTo=null;
 function setZoom(on){stage.classList.toggle('is-zoomed',on);zoom.setAttribute('aria-pressed',String(on));zoom.textContent=on?'Zoom out':'Zoom in';stage.scrollTop=0;stage.scrollLeft=0;}
 function show(i){index=i;const item=items[i];setZoom(false);im.alt=item.image.alt;im.src=item.link.href;original.href=item.link.href;caption.replaceChildren(...[...item.caption.childNodes].map(n=>n.cloneNode(true)));status.textContent='Image '+(i+1)+' of '+items.length;prev.disabled=i===0;next.disabled=i===items.length-1;}
 function open(i,trigger){returnTo=trigger;show(i);if(!d.open)d.showModal();close.focus();}
 items.forEach((item,i)=>{const inspect=button('inspect-image','Inspect image');inspect.setAttribute('aria-label','Inspect image: '+(item.caption.querySelector('strong')?.textContent||item.image.alt));inspect.addEventListener('click',()=>open(i,inspect));item.figure.append(inspect);});
 close.addEventListener('click',()=>d.close());
 prev.addEventListener('click',()=>{if(index>0){show(index-1);if(prev.disabled)next.focus();}});
 next.addEventListener('click',()=>{if(index+1<items.length){show(index+1);if(next.disabled)prev.focus();}});
 zoom.addEventListener('click',()=>setZoom(zoom.getAttribute('aria-pressed')!=='true'));
 d.addEventListener('close',()=>{setZoom(false);im.removeAttribute('src');returnTo?.focus();});
})();
