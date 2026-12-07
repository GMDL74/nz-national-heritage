'use strict';
for(const panel of document.querySelectorAll('.share-tools')){
 const link=panel.querySelector('[data-permanent-link]'),copy=panel.querySelector('[data-copy-link]'),native=panel.querySelector('[data-native-share]'),status=panel.querySelector('.share-status');
 if(!link||!copy||!native||!status)continue;
 const url=link.href;
 if(window.isSecureContext&&navigator.clipboard?.writeText){
  copy.hidden=false;
  copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(url);status.textContent='Permanent link copied.';}catch{status.textContent='Copy unavailable. Use the permanent page link to copy it manually.';}});
 }
 if(window.isSecureContext&&typeof navigator.share==='function'){
  native.hidden=false;
  native.addEventListener('click',async()=>{try{await navigator.share({title:document.title,url});status.textContent='Link shared using your device.';}catch(err){if(err?.name!=='AbortError')status.textContent='Device sharing unavailable. Use the permanent page link or email.';}});
 }
}
