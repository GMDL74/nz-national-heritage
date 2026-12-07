'use strict';
const root='https://gmdl74.github.io/nz-national-heritage/';
const imagePages=new Set(['index.html','visual-archive.html','maps.html','collections/antarctic.html']);
const sharePages=new Set(['publications.html','learning.html','visual-archive.html','exhibitions.html','collections.html']);
const e=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const d=v=>String(v).replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[0-9a-f]+);/gi,m=>{const k=m.slice(1,-1).toLowerCase();if(k[0]==='#'){const n=k[1]==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return Number.isInteger(n)&&n>0&&n<=0x10ffff?String.fromCodePoint(n):m;}return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}[k]??m;});
const attrs=tag=>Object.fromEntries([...tag.matchAll(/\b([a-z][a-z0-9:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map(m=>[m[1].toLowerCase(),d(m[2]??m[3])]));
function pageInfo(p,head){
 const canonical=[...head.matchAll(/<link\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(a=>a.rel==='canonical');
 const desc=[...head.matchAll(/<meta\b[^>]*>/gi)].map(m=>attrs(m[0])).filter(a=>a.name==='description');
 const title=d(head.match(/<title>([\s\S]*?)<\/title>/i)?.[1]??'').trim(),url=root+(p==='index.html'?'':p);
 if(canonical.length!==1||canonical[0].href!==url||desc.length!==1||!desc[0].content?.trim()||!title)throw Error('Canonical metadata mismatch: '+p);
 return {url,title:title.replace(/ \| New Zealand National Heritage$/,''),description:desc[0].content};
}
function socialPresentation(p,h){
 h=h.replace(/<!-- BEGIN (?:BROWSE SOCIAL METADATA|HERITAGE SOCIAL METADATA|HERITAGE SHARE TOOLS) -->[\s\S]*?<!-- END (?:BROWSE SOCIAL METADATA|HERITAGE SOCIAL METADATA|HERITAGE SHARE TOOLS) -->/g,'').replace(/<link rel="stylesheet" href="(?:\.\.\/)?assets\/share.css">/g,'').replace(/<script src="(?:\.\.\/)?assets\/share.js" defer><\/script>/g,'');
 let info;
 h=h.replace(/<head>[\s\S]*?<\/head>/i,head=>{
  head=head.replace(/<meta\b[^>]*>/gi,m=>{const a=attrs(m);return /^(og:|twitter:)/i.test(a.property??a.name??'')?'':m;});
  if(p==='404.html')return head;
  info=pageInfo(p,head);
  const prop=(name,v)=>'<meta property="'+name+'" content="'+e(v)+'">',named=(name,v)=>'<meta name="'+name+'" content="'+e(v)+'">';
  let meta=prop('og:type',p.startsWith('records/')?'article':'website')+prop('og:site_name','New Zealand National Heritage')+prop('og:locale','en_NZ')+prop('og:title',info.title)+prop('og:description',info.description)+prop('og:url',info.url);
  if(imagePages.has(p)){const home=p==='index.html',file=home?'assets/editorial/sixth-contingent-1901.jpg':'assets/photos/scott-base-2006.jpg';meta+=prop('og:image',root+file)+prop('og:image:type','image/jpeg')+prop('og:image:width',home?'988':'1000')+prop('og:image:height',home?'741':'572')+prop('og:image:alt',home?'Sixth Contingent marching along Wellesley Street, Auckland, 1901; Auckland Libraries, AWNS-19010208-5-1.':'Scott Base from the air, January 2006; Andrew Mandemaker (Snowwayout), via Wikimedia Commons.');}
  meta+=named('twitter:card',imagePages.has(p)?'summary_large_image':'summary')+named('twitter:title',info.title)+named('twitter:description',info.description);
  return head.replace('</head>',()=> '<!-- BEGIN HERITAGE SOCIAL METADATA -->'+meta+'<!-- END HERITAGE SOCIAL METADATA --></head>');
 });
 if(p!=='404.html'&&!info)throw Error('Missing public page head: '+p);
 const record=p.startsWith('records/');
 if(!record&&!sharePages.has(p))return h;
 const prefix=p.includes('/')?'../':'',label=record?'Share this historical record':'Share this resource';
 const body=info.title+' — New Zealand National Heritage\n'+info.url+'\n\n'+(record?'For historical use, retain the source references and verification scope on the record page.':'Free public historical research resources.');
 const mail='mailto:?subject='+encodeURIComponent(info.title+' | New Zealand National Heritage')+'&body='+encodeURIComponent(body);
 const section='<!-- BEGIN HERITAGE SHARE TOOLS --><section class="wrap share-section" aria-label="'+label+'"><details class="share-tools"><summary>'+label+'</summary><p>Share the permanent archive link, not a screenshot alone. '+(record?'Retain the original sources and verification limits when citing the record.':'The research resources remain freely accessible.')+'</p><div class="share-actions"><button type="button" data-copy-link hidden>Copy link</button><button type="button" data-native-share hidden>Share using device</button><a data-permanent-link href="'+e(info.url)+'">Permanent page link</a><a href="'+e(mail)+'">Share by email</a></div><p class="share-status" role="status" aria-live="polite"></p><p class="share-note">No social tracking or embedded third-party widgets. Device sharing or email opens the service you choose.</p></details></section><!-- END HERITAGE SHARE TOOLS -->';
 if(!h.includes('</main>'))throw Error('Missing main: '+p);
 return h.replace('</main>',()=>section+'</main>').replace('</head>',()=>'<link rel="stylesheet" href="'+prefix+'assets/share.css"></head>').replace('</body>',()=>'<script src="'+prefix+'assets/share.js" defer></script></body>');
}
module.exports={socialPresentation,pageInfo,imagePages,sharePages};
