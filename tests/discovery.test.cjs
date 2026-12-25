'use strict';
const {siteShell}=require('../tools/site-shell.cjs');
const {mapPresentation}=require('../tools/map-presentation.cjs');
const {peopleDirectory}=require('../tools/people-directory.cjs');
const {validateEditorial,validateResponsive}=require('../tools/editorial.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {discovery}=require('../tools/discovery.cjs');
const {galleryMarkup,validateGallery}=require('../tools/gallery.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),j=p=>JSON.parse(read(p));
const args=[j('data/records.json'),j('data/collections.json'),j('data/record-paths.json'),j('data/release.json'),j('data/places.json'),read('maps.html')];
test('public source, people, place and output metrics regenerate exactly',()=>{
 const out=discovery(...args);
 const photos=validateGallery(j('data/photograph-gallery.json'),args[4],root);
 const visuals=validateEditorial(j('data/editorial-visuals.json'),args[0],args[1],root),variants=validateResponsive(j('data/responsive-visuals.json'),[...visuals,...photos],root);
 out['people.html']=peopleDirectory(out['people.html'],args[0],args[2],args[1],visuals,variants);
 for(const [p,v] of Object.entries(out)){const rendered=p==='maps.html'?mapPresentation(v.replace('</section></main>',()=>galleryMarkup(photos)+'</section></main>'),args[4]):v;assert.equal(p.endsWith('.html')?siteShell(p,rendered):rendered,read(p),p);}
 const summary=JSON.parse(out['data/public-benefit.json']);
 assert.equal(summary.reviewed_records,args[0].length);
 assert.equal(summary.visitor_count,null);
 assert.equal(summary.institutional_adoption,null);
});
test('ungrounded place, unapproved coordinates and conflicting source IDs fail closed',()=>{
 const [rows,cols,paths,release,places,shell]=args;
 assert.throws(()=>discovery(rows,cols,paths,release,[{...places[0],label:'Unrelated place'}],shell));
 assert.throws(()=>discovery(rows,cols,paths,release,[{...places[0],coordinate:{latitude:0,longitude:0,publication_status:'pending'}}],shell));
 const copy=JSON.parse(JSON.stringify(rows));copy[0].sources.push({...copy[0].sources[0],url:'https://example.com/'});
 assert.throws(()=>discovery(copy,cols,paths,release,places,shell));
});

test('real published geography retains precision and source attribution; no unresolved point escapes',()=>{const out=discovery(...args);const pts=JSON.parse(out['data/places.geojson']).features;assert.equal(pts.length,2);assert.deepEqual(pts.map(x=>x.id),['scott-base','mirny']);assert.deepEqual(pts[0].geometry.coordinates,[166.75,-77.83333]);assert.deepEqual(pts[1].geometry.coordinates,[93.00914,-66.55275]);assert.match(pts[0].properties.accuracy_note,/unknown positional precision/);assert.match(pts[1].properties.accuracy_note,/200 m/);assert.ok(pts.every(x=>x.properties.source_attribution&&x.properties.source_license_url==='https://creativecommons.org/licenses/by/4.0/'));assert.match(out['maps.html'],/South-polar schematic/);assert.match(out['maps.html'],/permission before reuse/);const [rows,cols,paths,rel,places,shell]=args;assert.throws(()=>discovery(rows,cols,paths,rel,places.map(p=>p.id==='scott-base'?{...p,coordinate:{...p.coordinate,accuracy_note:''}}:p),shell));});

test('photographic register validates acquired JPEGs and rejects altered hashes and dimensions',()=>{const photos=j('data/photograph-gallery.json');assert.equal(validateGallery(photos,args[4],root).length,2);assert.throws(()=>validateGallery(photos.map((p,i)=>i? p:{...p,sha256:'0'.repeat(64)}),args[4],root));assert.throws(()=>validateGallery(photos.map((p,i)=>i? p:{...p,height:p.height-1}),args[4],root));assert.throws(()=>validateGallery(photos.map((p,i)=>i? p:{...p,publication_status:'pending'}),args[4],root));});


test('batch 01 museum objects retain inspected hashes, exact rights and contextual scope',()=>{
 const visuals=j('data/editorial-visuals.json'),variants=j('data/responsive-visuals.json'),approved=j('docs/visual-batch01-approved.json'),gallery=read('visual-archive.html');
 assert.equal(approved.length,2);
 for(const r of approved){const v=visuals.find(p=>p.id===r.id),m=variants.find(p=>p.id===r.id);assert.ok(v&&m);assert.equal(v.original_sha256,r.original_sha256);assert.equal(v.sha256,r.sha256);assert.equal(m.sha256,r.webp_sha256);assert.equal(v.caption,r.caption);assert.equal(v.alt,r.alt);assert.equal(v.credit,r.credit);assert.equal(v.rights_url,'https://creativecommons.org/licenses/by/4.0/');assert.deepEqual(v.records,[]);assert.ok(gallery.includes('id="visual-'+r.id+'"'));}
 assert.ok(!visuals.some(v=>v.id==='upham-war-art'));assert.ok(!variants.some(v=>v.id==='upham-war-art'));assert.ok(!gallery.includes('id="visual-upham-war-art"'));
});

test('explicit portable discovery links are local fragments, bounded and allowlisted',()=>{
 const {filterState,filterLink,discoveryNormalise,discoveryMatches}=require('../assets/discovery-filter.js');
 const url='https://example.invalid/nz-national-heritage/people.html?unrelated=private#old',allowed=['','gallantry'];
 const link=filterLink(url,'  Māori & Aotearoa #1  ','gallantry',allowed),parsed=new URL(link);
 assert.equal(parsed.search,'');assert.equal(parsed.pathname,'/nz-national-heritage/people.html');
 assert.deepEqual(filterState(parsed.hash,allowed),{q:'Māori & Aotearoa #1',kind:'gallantry'});
 assert.deepEqual(filterState('#filters?q=%3Cscript%3E&kind=unreviewed',allowed),{q:'<script>',kind:''});
 assert.deepEqual(filterState('#filters?q=one&q=two&kind=gallantry&kind=other',allowed),{q:'',kind:''});
 assert.equal(filterState('#place-scott-base',allowed),null);
 assert.equal(filterState('#filters?q='+'x'.repeat(400),allowed).q.length,250);
 assert.equal(filterLink(url,'','unknown',allowed),'https://example.invalid/nz-national-heritage/people.html');
 assert.ok(discoveryMatches(discoveryNormalise('Māori Aotearoa'),'gallantry','aotearoa maori','gallantry'));
 assert.equal(discoveryMatches(discoveryNormalise('Māori Aotearoa'),'gallantry','maori','other'),false);
});
test('directory share control is explicit and restores filters without writing location',()=>{
 const {initialiseDiscovery}=require('../assets/discovery-filter.js');
 function el(){return {children:[],events:{},hidden:false,value:'',append(...x){this.children.push(...x)},addEventListener(n,f){this.events[n]=f},focus(){this.focused=true},select(){this.selected=true}}}
 const q=Object.assign(el(),{id:'people-query'}),kind=Object.assign(el(),{options:[{value:''},{value:'gallantry'}]}),count=el(),panel=el(),win=el();
 const records=[{textContent:'Māori record',dataset:{evidenceGroup:'gallantry'}},{textContent:'Other record',dataset:{evidenceGroup:'other'}}];
 const list={querySelectorAll:()=>records,classList:{contains:()=>false}};
 panel.parentElement={querySelector:()=>list};panel.querySelector=s=>({'[data-filter-query]':q,'[data-filter-kind]':kind,'[data-filter-count]':count}[s]);
 const doc={querySelectorAll:()=>[panel],createElement:el};
 win.location={href:'https://example.invalid/people.html#filters?q=Maori&kind=gallantry',hash:'#filters?q=Maori&kind=gallantry'};
 initialiseDiscovery(doc,win);assert.equal(q.value,'Maori');assert.equal(records[1].hidden,true);assert.equal(count.textContent,'1 of 2 entries');
 const [button,output]=panel.children[0].children,field=output.children[1];
 assert.equal(output.hidden,true);q.value='other';kind.value='';q.events.input();assert.equal(records[0].hidden,true);assert.equal(output.hidden,true);
 assert.equal(win.location.hash,'#filters?q=Maori&kind=gallantry');
 button.events.click();assert.equal(output.hidden,false);assert.ok(field.selected);assert.equal(field.value,'https://example.invalid/people.html#filters?q=other');
 q.value='';q.events.input();assert.equal(output.hidden,true);assert.equal(field.value,'');
 win.location.hash='';win.events.hashchange();assert.equal(records.every(r=>!r.hidden),true);
});

test('native discovery navigation scrolls to a previously hidden target after restoring shared filters',()=>{
 const {initialiseDiscovery}=require('../assets/discovery-filter.js');
 function el(){return {children:[],events:{},hidden:false,value:'',append(...x){this.children.push(...x)},addEventListener(n,f){this.events[n]=f},focus(){},select(){}}}
 const q=Object.assign(el(),{id:'place-query'}),count=el(),panel=el(),win=el();
 const target={id:'place-example',textContent:'Example place',dataset:{},scrollIntoView(){this.scrolled=true}};
 const other={id:'place-other',textContent:'Other place',dataset:{}};
 const list={querySelectorAll:()=>[target,other]};
 panel.parentElement={querySelector:()=>list};panel.querySelector=s=>({'[data-filter-query]':q,'[data-filter-count]':count}[s]);
 const doc={querySelectorAll:()=>[panel],createElement:el,addEventListener(n,f){this.listener=f;}};
 win.location={href:'https://example.invalid/maps.html#filters?q=Other',hash:'#filters?q=Other'};
 initialiseDiscovery(doc,win);assert.equal(target.hidden,true);
 win.location.hash='#place-example';win.events.hashchange();
 assert.equal(target.hidden,false);assert.equal(target.scrolled,true);assert.equal(q.value,'');
 q.value='Other';q.events.input();assert.equal(target.hidden,true);
 const a={getAttribute:name=>name==='href'?'#place-example':null,hasAttribute:()=>false,target:{baseVal:''}},event={button:0,target:{closest:()=>a}};
 doc.listener({...event,ctrlKey:true});assert.equal(target.hidden,true);
 doc.listener(event);assert.equal(target.hidden,false);assert.equal(q.value,'');
});
