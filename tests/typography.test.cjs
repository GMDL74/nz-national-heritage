'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p));
test('unmodified licensed webfont contains Māori macrons and combining macron',()=>{
 const f=read('assets/fonts/SourceSerif4-Regular.woff2');
 assert.equal(f.length,76260);
 assert.equal(crypto.createHash('sha1').update('blob '+f.length+'\0').update(f).digest('hex'),'0263fc304226d90e224e53053855ad138303b70b');
 assert.equal(f.toString('ascii',0,4),'wOF2');assert.equal(f.readUInt32BE(8),f.length);
 const license=read('assets/fonts/LICENSE-SourceSerif4.txt');assert.equal(crypto.createHash('sha1').update('blob '+license.length+'\0').update(license).digest('hex'),'5871e1f3d1b3362453b3a1f6c493fbefdbd3dcf3');
 // WOFF2 directory offsets refer to the concatenated decompressed table stream.
 let pos=48,offset=0,cmapStart,cmapLength;
 function base128(){let n=0;for(let i=0;i<5;i++){const b=f[pos++];n=n*128+(b&127);if(!(b&128))return n;}throw Error('Invalid UIntBase128');}
 for(let i=0;i<f.readUInt16BE(12);i++){const flags=f[pos++],tag=flags&63,version=flags>>6;if(tag===63)pos+=4;const len=base128(),transformed=(tag===10||tag===11)?version!==3:version!==0,stored=transformed?base128():len;if(tag===0){assert.equal(transformed,false);cmapStart=offset;cmapLength=len;}offset+=stored;}
 assert.ok(Number.isInteger(cmapStart));const data=zlib.brotliDecompressSync(f.subarray(pos,pos+f.readUInt32BE(20)));const cmap=data.subarray(cmapStart,cmapStart+cmapLength);
 function glyph(cp){for(let i=0;i<cmap.readUInt16BE(2);i++){const off=cmap.readUInt32BE(4+i*8+4),format=cmap.readUInt16BE(off);if(format===12){const groups=cmap.readUInt32BE(off+12);for(let j=0;j<groups;j++){const k=off+16+j*12,a=cmap.readUInt32BE(k),b=cmap.readUInt32BE(k+4);if(cp>=a&&cp<=b&&cmap.readUInt32BE(k+8)+cp-a>0)return true;}}if(format===4&&cp<=65535){const n=cmap.readUInt16BE(off+6)/2,end=off+14,start=end+2*n+2,delta=start+2*n,range=delta+2*n;for(let j=0;j<n;j++){const a=cmap.readUInt16BE(start+j*2),b=cmap.readUInt16BE(end+j*2);if(cp<a||cp>b)continue;const d=cmap.readInt16BE(delta+j*2),r=cmap.readUInt16BE(range+j*2);let id=r?cmap.readUInt16BE(range+j*2+r+2*(cp-a)):cp;if(id&&((id+d)&65535))return true;}}}return false;}
 for(const ch of 'ĀĒĪŌŪāēīōū\u0304')assert.ok(glyph(ch.codePointAt(0)),'Missing glyph '+ch);
});
test('font allowance is restricted to the selected editorial pages',()=>{const selected=new Set(['index.html','exhibitions.html','people.html','timelines.html','maps.html','visual-archive.html']);for(const p of fs.readdirSync(root).filter(p=>p.endsWith('.html'))){const h=read(p).toString('utf8');assert.equal(h.includes('assets/typography.css'),selected.has(p),p);assert.equal(h.includes("font-src 'self';"),selected.has(p),p);}for(const p of fs.readdirSync(path.join(root,'records')).filter(p=>p.endsWith('.html')))assert.ok(!read('records/'+p).toString('utf8').includes('typography.css'),p);});

test('homepage font stylesheet applies only above mobile breakpoint',()=>{assert.ok(read('index.html').toString('utf8').includes('<link rel="stylesheet" href="assets/typography.css" media="(min-width: 761px)">'));});

test('exhibitions font stylesheet applies only above mobile breakpoint',()=>{assert.ok(read('exhibitions.html').toString('utf8').includes('<link rel="stylesheet" href="assets/typography.css" media="(min-width: 761px)">'));});

test('chronology retains desktop typography but avoids the optional font on mobile',()=>{assert.ok(read('timelines.html').toString('utf8').includes('<link rel="stylesheet" href="assets/typography.css" media="(min-width: 761px)">'));});


test('Living Archive homepage presents six evidence-led research pathways without invented links',()=>{const h=read('index.html').toString('utf8');const section=h.match(/<section class="archive-pathways"[\s\S]*?<\/section>/)[0];const targets=[...section.matchAll(/<a class="pathway" href="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(targets,['people.html','maps.html','timelines.html','visual-archive.html','exhibitions.html','relationships.html']);assert.ok(section.includes('Shared sources and place mentions'));assert.ok(section.includes('recorded limitations'));const {browsePresentation}=require('../tools/browse.cjs');assert.equal(browsePresentation('index.html',h).match(/<section class="archive-pathways"[\s\S]*?<\/section>/)[0],section);});

test('every populated exhibition links to its exact recorded-date collection view',()=>{const rows=JSON.parse(read('data/records.json')),cols=JSON.parse(read('data/collections.json')),h=read('exhibitions.html').toString('utf8');const links=[...h.matchAll(/<a href="timelines\.html#chronology\?collection=([a-z-]+)">Explore recorded chronology<\/a>/g)].map(m=>m[1]);assert.deepEqual(links,cols.filter(c=>rows.some(r=>r.collection===c.id)).map(c=>c.id));assert.equal(new Set(links).size,links.length);});


test('homepage stylesheet is a bounded deterministic projection preserving shared design',()=>{
 const {homeStylesheet,homeStylesheetLink}=require('../tools/home-style.cjs');
 const full=read('assets/site.css').toString('utf8'),reduced=read('assets/home.css').toString('utf8'),html=read('index.html').toString('utf8');
 assert.equal(homeStylesheet(full),reduced);assert.equal(homeStylesheetLink(html),html);
 assert.ok(Buffer.byteLength(reduced)<Buffer.byteLength(full)*.8);
 for(const marker of ['.heritage-hero','.editorial-card','.archive-pathways','.v2-grid','.mobile-menu','.site-footer','.discovery-links','.hero-search'])assert.ok(reduced.includes(marker),marker);
 for(const marker of ['.geo-atlas{','.research-shortlist{','#compare-workspace{','.advanced-search{','.archive-viewer{width:min(1100px'])assert.ok(!reduced.includes(marker),marker);
 assert.throws(()=>homeStylesheet('invalid'));
});
