'use strict';
(()=>{
 const menu=document.querySelector('.mobile-menu');if(!menu)return;
 const summary=menu.querySelector('summary');
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;summary.focus();}});
 matchMedia('(max-width: 760px)').addEventListener?.('change',()=>{menu.open=false;});
 document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
})();
