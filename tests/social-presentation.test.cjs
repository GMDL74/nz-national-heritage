'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {socialPresentation,pageInfo,imagePages,sharePages}=require('../tools/social-presentation.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('indexed pages have canonical social previews and safe native sharing controls',()=>{
 const base='https://gmdl74.github.io/nz-national-heritage/';
 const pages=[...new Set([...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1].slice(base.length)||'index.html'))];
 assert.ok(pages.length>=240);
 for(const p of pages){const h=read(p),head=h.match(/<head>[\s\S]*?<\/head>/i)[0],info=pageInfo(p,head);assert.equal(socialPresentation(p,h),h,p);
 for(const key of ['og:type','og:site_name','og:locale','og:title','og:description','og:url'])assert.equal([...head.matchAll(new RegExp('property="'+key+'"','g'))].length,1,p+' '+key);
 assert.ok(head.includes('property="og:url" content="'+info.url+'"'),p);
 assert.equal(head.includes('property="og:image"'),imagePages.has(p),p);
 assert.equal(head.includes('name="twitter:card" content="summary_large_image"'),imagePages.has(p),p);
 assert.equal(h.includes('data-permanent-link href="'+info.url+'"'),p.startsWith('records/')||sharePages.has(p),p);
 assert.equal(h.includes('assets/share.js'),p.startsWith('records/')||sharePages.has(p),p);
 if(p.startsWith('records/'))assert.ok(!head.includes('property="og:image"'),p);
 }
 assert.ok(!read('404.html').includes('HERITAGE SOCIAL METADATA'));
 assert.ok(!read('index.html').includes('assets/share.js'));
 assert.throws(()=>socialPresentation('test.html','<head><title>Wrong</title></head>'));
 assert.ok(fs.existsSync(path.join(root,'assets/photos/scott-base-2006.jpg')));
});
