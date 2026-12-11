'use strict';
const {chromium}=require('playwright'),axe=require('axe-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.HERITAGE_PREVIEW||'http://127.0.0.1:8000/nz-national-heritage/';
const root=path.resolve(__dirname,'..'),json=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const rows=json('data/records.json'),stems=json('data/record-paths.json'),first=rows[0],record='records/'+stems[first.id]+'.html';
const pages=[...fs.readdirSync(root).filter(p=>p.endsWith('.html')&&!/^google[a-f0-9]+\.html$/i.test(p)),...fs.readdirSync(path.join(root,'guides')).filter(p=>p.endsWith('.html')).map(p=>'guides/'+p),...json('data/collections.json').map(c=>'collections/'+c.id+'.html'),...rows.map(r=>'records/'+stems[r.id]+'.html')].sort();
const reportDir=process.env.HERITAGE_REPORT_DIR;
(async()=>{
 const browser=await chromium.launch({headless:true});
 const findings=[];
 try{
  const ctx=await browser.newContext({viewport:{width:320,height:900}}),page=await ctx.newPage(),errors=[];
  const externalRequests=new Set();const localOrigin=new URL(base).origin;
  ctx.on('request',r=>{const u=new URL(r.url());if(['http:','https:'].includes(u.protocol)&&u.origin!==localOrigin)externalRequests.add(u.origin+u.pathname);});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url());});
  for(const p of pages){
   assert.equal((await page.goto(base+p)).status(),200,p);
   assert.equal(await page.locator('h1').count(),1,p+' H1 count');
   assert.equal(await page.locator('.mobile-menu').count(),1,p+' mobile menu');assert.equal(await page.locator('.site-footer .footer-group').count(),3,p+' unified footer');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false,p+' overflow at 320px');
  }

  // Compare the search-only CSS against the original shared sheet on the SAME DOM.
  // This deliberately exercises the live states rather than initial-load coverage alone.
  async function verifySearchStyles(label){
   const differences=await page.evaluate(async()=>{
    const candidate=document.querySelector('link[href="assets/search.css"]');
    if(!candidate||!candidate.sheet)throw Error('Missing search-specific stylesheet');
    // Load with a matching media query and await actual CSSOM readiness.
    // Original is inserted while candidate remains enabled, so no unstyled interval.
    const original=document.createElement('link');original.rel='stylesheet';original.href='assets/site.css';
    const ready=()=>new Promise((resolve,reject)=>{let frames=0;const tick=()=>{try{if(original.sheet&&original.sheet.cssRules.length>0){resolve();return;}}catch{}if(++frames>120){reject(Error('Comparison stylesheet CSSOM not ready'));return;}requestAnimationFrame(tick);};tick();});
    const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const signature=()=>getComputedStyle(document.documentElement).getPropertyValue('--navy').trim();
    const expectedSignature=signature();
    if(!expectedSignature)throw Error('Candidate stylesheet inactive');
    const properties=['display','visibility','position','grid-template-columns','grid-template-rows','flex-direction','flex-wrap','align-items','justify-content','gap','font-family','font-size','font-weight','line-height','letter-spacing','color','background-color','border-top-width','border-top-color','border-left-width','border-left-color','border-radius','padding-top','padding-right','padding-bottom','padding-left','margin-top','margin-right','margin-bottom','margin-left','text-decoration-line','outline-width','outline-color','overflow-x','overflow-y','white-space','box-shadow','min-height','max-width'];
    const elements=[...document.querySelectorAll('body,body *')].filter(el=>el.getClientRects().length);
    const capture=()=>elements.map(el=>{const s=getComputedStyle(el),rect=el.getBoundingClientRect();return [...properties.map(k=>s.getPropertyValue(k)),...['::before','::after'].map(p=>getComputedStyle(el,p).content),...[rect.width,rect.height].map(n=>Math.round(n*100)/100)];});
    try{const reduced=capture();document.head.append(original);await ready();await settle();candidate.disabled=true;await settle();
    if(!original.sheet||original.sheet.disabled||!original.sheet.cssRules.length||signature()!==expectedSignature)throw Error('Reference stylesheet not active');
    const full=capture(),diff=[];for(let i=0;i<elements.length;i++){for(let j=0;j<reduced[i].length;j++)if(reduced[i][j]!==full[i][j]){diff.push({tag:elements[i].tagName,id:elements[i].id,classes:elements[i].className,property:[...properties,'before content','after content','width','height'][j],reduced:reduced[i][j],full:full[i][j]});if(diff.length>=10)return diff;}}return diff;}
    finally{candidate.disabled=false;original.remove();await settle();if(signature()!==expectedSignature)throw Error('Candidate stylesheet not restored');}
   });
   assert.deepEqual(differences,[],label+' search stylesheet equivalence');
  }

  await page.goto(base+'index.html');await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'#main','skip link first focus');
  await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.id),'main','skip link moves focus');
  await page.locator('.menu-toggle').click();assert.equal(await page.locator('.mobile-menu').evaluate(el=>el.open),true);assert.ok(await page.locator('#primary-navigation').isVisible());await page.keyboard.press('Escape');assert.equal(await page.locator('.mobile-menu').evaluate(el=>el.open),false);assert.equal(await page.locator('#primary-navigation').isVisible(),false);assert.equal(await page.locator('.pathway').count(),6);
  const pathwayLinks=['people.html','maps.html','timelines.html','visual-archive.html','exhibitions.html','relationships.html'];
  assert.deepEqual(await page.locator('.pathway').evaluateAll(es=>es.map(e=>e.getAttribute('href'))),pathwayLinks);
  for(const [width,cols] of [[320,1],[560,2],[768,3],[1440,3]]){await page.setViewportSize({width,height:900});assert.equal(await page.locator('.pathway-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),cols);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);}
  await page.setViewportSize({width:320,height:900});await page.getByRole('link',{name:'Evidence connections Shared sources and place mentions'}).click();assert.equal(page.url(),base+'relationships.html');assert.ok(await page.locator('[data-filter-panel]').isVisible());await page.goto(base+'index.html');
  console.log('PASS: six homepage research pathways, responsive grid and evidence discovery navigation.');
  await page.locator('input[name=q]').fill(first.title);await page.locator('form[role=search] button').click();
  await page.waitForURL(/search\.html\?q=/);
  await page.waitForFunction(()=>document.querySelector('#results article')&&document.querySelector('#results').getAttribute('aria-busy')==='false');
  assert.ok((await page.locator('#results').innerText()).includes(first.title),'homepage search result');
  assert.ok(await page.locator('#research-tools').isVisible());
  const searchLayout=await page.evaluate(()=>{const q=document.querySelector('.controls'),tools=document.querySelector('#research-tools'),result=document.querySelector('#results');return !!(q.compareDocumentPosition(tools)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(tools.compareDocumentPosition(result)&Node.DOCUMENT_POSITION_FOLLOWING);});
  assert.ok(searchLayout,'search controls precede research tools and results');
  await verifySearchStyles('mobile populated search');
  await page.locator('.menu-toggle').click();await verifySearchStyles('mobile open navigation');await page.keyboard.press('Escape');
  const firstCard=page.locator('#results .search-record-card').first();
  assert.equal(await firstCard.locator('h3 a').innerText(),first.title);
  assert.ok((await firstCard.locator('.search-record-status').innerText()).includes(first.id));
  assert.ok((await firstCard.locator('.search-record-date').innerText()).includes(first.date_type));

  await page.locator('#q').fill(first.id);
  await page.waitForFunction(()=>document.querySelector('#count').textContent.includes('1 of'));
  await page.locator('#results article a').first().click();await page.waitForURL('**/'+record);
  assert.ok((await page.locator('#record-citation').innerText()).includes(first.id));
  await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(base).origin});
  await page.locator('#copy-citation').click();
  await page.waitForFunction(()=>document.querySelector('#copy-status').textContent==='Citation copied.');
  assert.ok((await page.evaluate(()=>navigator.clipboard.readText())).includes(first.id));
  for(const [label,extension] of [['Download RIS','ris'],['Download BibTeX','bib']]){
   const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:label,exact:true}).click()]);
   assert.equal(download.suggestedFilename(),'NZNH-'+first.id+'.'+extension);
   const exported=fs.readFileSync(await download.path(),'utf8');
   assert.ok(exported.includes(first.id));assert.ok(exported.includes(json('data/release.json').dataset_version));assert.ok(exported.includes('Verification scope:'));
  }
  const [evidenceDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download evidence snapshot (JSON)',exact:true}).click()]);
  const evidence=JSON.parse(fs.readFileSync(await evidenceDownload.path(),'utf8'));
  assert.equal(evidenceDownload.suggestedFilename(),'NZNH-'+first.id+'-v'+json('data/release.json').dataset_version+'-evidence.json');
  assert.equal(evidence.record_id,first.id);assert.equal(evidence.summary,first.summary);assert.equal(evidence.verification_scope,json('data/verification-scope.json')[first.id]);assert.deepEqual(evidence.sources,first.sources);assert.equal(evidence.attribution,first.attribution);assert.equal(evidence.reuse_notice,first.reuse_notice);
  console.log('PASS: downloadable record evidence snapshot preserves reviewed public sources and limits.');
  const correction=page.getByRole('link',{name:'Prepare a record-specific correction email'});
  assert.ok(decodeURIComponent(await correction.getAttribute('href')).includes('Record: '+first.id));
  await page.goto(base+'search.html?q=Hardhm&collection=gallantry');
  await page.waitForFunction(()=>document.querySelector('#results').getAttribute('aria-busy')==='false'&&document.querySelector('.search-suggestions'));
  assert.equal(await page.locator('#results article').count(),0);
  assert.ok((await page.locator('.search-suggestions').innerText()).includes('Hardham'));
  await verifySearchStyles('spelling suggestions');
  await page.locator('#q').fill('W Hardhm');
  assert.ok((await page.locator('.search-suggestions').innerText()).includes('Hardham'));
  await page.goto(base+'index.html');await page.locator('.v2-discovery a[href="corrections.html#contribute"]').click();
  assert.equal(await page.evaluate(()=>location.hash),'#contribute');
  assert.equal(await page.locator('#contribute .v2-grid article').count(),4);
  assert.equal(await page.locator('#contribute form').count(),0);
  await page.goto(base+'learning.html');await page.locator('.learning-jump a[href="#catalogue-exercise"]').click();
  assert.ok(await page.locator('#catalogue-exercise').isVisible());
  assert.equal(await page.locator('#catalogue-exercise ol li').count(),4);
  await page.locator('#catalogue-exercise a[href^="records/"]').click();
  assert.ok((await page.locator('#record-verification').innerText()).includes('not the underlying item'));

  await page.goto(base+'search.html?q='+encodeURIComponent(first.id));
  await page.waitForFunction(()=>document.querySelector('#results article [data-save-record]')&&document.querySelector('#results').getAttribute('aria-busy')==='false');
  await page.locator('#results article [data-save-record]').click();
  assert.equal(await page.locator('#shortlist-count').innerText(),'1');
  assert.equal(await page.locator('#results article [data-save-record]').getAttribute('aria-pressed'),'true');
  await page.goto(base+'search.html?collection=gallantry');
  await page.waitForFunction(()=>document.querySelector('#results').getAttribute('aria-busy')==='false');
  await page.locator('#research-shortlist summary').click();
  await page.waitForFunction(()=>document.querySelector('#shortlist-items a'));
  assert.equal(await page.locator('#shortlist-items a').innerText(),first.title);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('nz-national-heritage.shortlist.v1'))),[first.id]);
  for(const [button,ext] of [['#folder-text','txt'],['#folder-json','json'],['#folder-csv','csv']]){
   const [download]=await Promise.all([page.waitForEvent('download'),page.locator(button).click()]);
   assert.equal(download.suggestedFilename(),'NZNH-research-folder-v'+json('data/release.json').dataset_version+'.'+ext);
   const contents=fs.readFileSync(await download.path(),'utf8');
   if(ext==='json'){const f=JSON.parse(contents);assert.equal(f.records.length,1);assert.equal(f.records[0].id,first.id);assert.deepEqual(f.records[0].sources,first.sources);assert.equal(f.records[0].verification_scope,json('data/verification-scope.json')[first.id]);}
   else{if(ext==='csv'){assert.ok(contents.includes('"dataset_version"'));assert.ok(contents.includes('"sources_json"'));}assert.ok(contents.includes(first.id));assert.ok(contents.includes(first.sources[0].url));assert.ok(contents.includes(first.reuse_notice));}
  }
  await page.goto(base+'search.html?q='+encodeURIComponent(rows[1].id));
  await page.waitForFunction(()=>document.querySelector('#results article [data-save-record]')&&document.querySelector('#results').getAttribute('aria-busy')==='false');
  await page.locator('#results article [data-save-record]').click();
  await page.locator('#research-shortlist summary').click();
  await page.waitForFunction(()=>!document.querySelector('#compare-workspace').hidden);
  await page.locator('#compare-first').selectOption(first.id);await page.locator('#compare-second').selectOption(rows[1].id);
  await page.locator('#compare-run').click();
  await page.waitForFunction(()=>document.querySelectorAll('#compare-results article').length===2);
  const cards=page.locator('#compare-results article');
  for(const [i,r] of [first,rows[1]].entries()){const txt=await cards.nth(i).innerText();assert.ok(txt.includes(r.title));assert.ok(txt.includes(r.date_type));assert.ok(txt.includes(json('data/verification-scope.json')[r.id]));assert.ok(txt.includes(r.reuse_notice));assert.ok(await cards.nth(i).locator('a').evaluateAll((links,u)=>links.some(a=>a.href===u),r.sources[0].url));}
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false,'comparison mobile overflow');
  await verifySearchStyles('expanded mobile research folder and comparison');
  await page.setViewportSize({width:1440,height:900});const bounds=await cards.evaluateAll(es=>es.map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y})));assert.ok(bounds[1].x>bounds[0].x&&Math.abs(bounds[1].y-bounds[0].y)<2,'desktop comparison columns');
  await verifySearchStyles('expanded desktop comparison');
  await page.emulateMedia({media:'print'});await verifySearchStyles('print search');await page.emulateMedia({media:'screen'});
  await page.setViewportSize({width:320,height:900});await page.locator('#compare-second').selectOption(first.id);assert.equal(await page.locator('#compare-run').isDisabled(),true);assert.equal(await cards.count(),0);
  await page.locator('#shortlist-clear').click();
  assert.equal(await page.locator('#shortlist-count').innerText(),'0');
  assert.equal(await page.evaluate(()=>localStorage.getItem('nz-national-heritage.shortlist.v1')),null);
  await page.evaluate(()=>localStorage.setItem('nz-national-heritage.shortlist.v1',JSON.stringify(['TEST-NOT-IN-PUBLIC-INDEX'])));
  await page.reload();await page.locator('#research-shortlist summary').click();
  await page.waitForFunction(()=>document.querySelector('#shortlist-items').textContent.includes('no longer in the current public index'));
  assert.equal(await page.locator('#shortlist-items a').count(),0);
  await page.locator('#shortlist-items button').click();assert.equal(await page.locator('#shortlist-count').innerText(),'0');
  const blocked=await browser.newContext({viewport:{width:320,height:800}});try{
   await blocked.addInitScript(()=>{Object.defineProperty(Storage.prototype,'setItem',{value(){throw new Error('blocked for synthetic test')}});});
   const bp=await blocked.newPage();await bp.goto(base+'search.html?q='+encodeURIComponent(first.id));
   await bp.waitForFunction(()=>document.querySelector('#results article [data-save-record]')&&document.querySelector('#results').getAttribute('aria-busy')==='false');
   await bp.locator('#results article [data-save-record]').click();
   assert.ok((await bp.locator('#shortlist-status').innerText()).includes('Browser storage unavailable'));
   assert.ok(await bp.locator('#shortlist-status').isVisible());
   assert.equal(await bp.locator('#shortlist-count').innerText(),'1');
  }finally{await blocked.close();}

  // Recent history must not record the earlier all-page browser crawl or ordinary browsing until opt-in.
  assert.equal(await page.evaluate(()=>localStorage.getItem('nz-national-heritage.recent-records.v1')),null);
  await page.goto(base+'search.html#recently-viewed');
  await page.waitForFunction(()=>!document.querySelector('#recently-viewed').hidden&&document.querySelector('#recently-viewed').open);
  await page.locator('#recent-toggle').click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('nz-national-heritage.recent-enabled.v1')),'yes');
  await page.goto(base+record);await page.goto(base+'records/'+stems[rows[1].id]+'.html');await page.goto(base+record);
  await page.getByRole('link',{name:'Recently viewed records',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#recent-items a').length===2);
  assert.deepEqual(await page.locator('#recent-items a').allTextContents(),[first.title,rows[1].title]);
  await verifySearchStyles('opt-in recent records');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('nz-national-heritage.recent-records.v1'))),[first.id,rows[1].id]);
  await page.locator('#recent-clear').click();assert.equal(await page.evaluate(()=>localStorage.getItem('nz-national-heritage.recent-records.v1')),null);
  await page.goto(base+record);await page.goto(base+'search.html#recently-viewed');
  await page.waitForFunction(()=>document.querySelector('#recent-items a'));
  await page.locator('#recent-toggle').click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('nz-national-heritage.recent-enabled.v1')),null);
  assert.equal(await page.evaluate(()=>localStorage.getItem('nz-national-heritage.recent-records.v1')),null);
  await page.goto(base+record);
  assert.equal(await page.evaluate(()=>localStorage.getItem('nz-national-heritage.recent-records.v1')),null);
  await page.goto(base+'search.html?collection='+encodeURIComponent(first.collection)+'&date-meaning='+encodeURIComponent(first.date_type)+'&source-id='+encodeURIComponent(first.sources[0].source_id));
  await page.waitForFunction(()=>document.querySelector('#results').getAttribute('aria-busy')==='false'&&document.querySelector('#source-id').value);
  assert.ok(await page.locator('#advanced-search').evaluate(el=>el.open));
  await verifySearchStyles('advanced source filters');
  console.log('PASS: search stylesheet equivalence across populated search, navigation, suggestions, comparison, print, recent records and advanced filters.');
  assert.equal(await page.locator('#date-meaning').inputValue(),first.date_type);
  assert.equal(await page.locator('#source-id').inputValue(),first.sources[0].source_id);
  const facetMatches=rows.filter(r=>r.collection===first.collection&&r.date_type===first.date_type&&r.sources.some(s=>s.source_id===first.sources[0].source_id));
  assert.equal(await page.locator('#results article').count(),Math.min(10,facetMatches.length));
  await page.locator('#date-meaning').selectOption('');await page.locator('#source-id').selectOption('');
  const decadeValue=String(Math.floor(Number(first.date.slice(0,4))/10)*10);
  await page.locator('#decade').selectOption(decadeValue);
  assert.equal(await page.locator('#from').inputValue(),decadeValue);
  assert.equal(await page.locator('#to').inputValue(),String(Number(decadeValue)+9));
  await page.locator('#from').fill('2020');await page.locator('#from').press('Tab');await page.locator('#to').fill('1900');await page.locator('#to').press('Tab');
  assert.equal(await page.locator('#results article').count(),0);
  assert.ok((await page.locator('#results').innerText()).includes('From year no later than To year'));
  await page.locator('#clear').click();
  await page.waitForFunction(()=>document.querySelector('#results').getAttribute('aria-busy')==='false');
  assert.equal(await page.locator('#source-id').inputValue(),'');assert.equal(await page.locator('#date-meaning').inputValue(),'');assert.equal(await page.locator('#from').inputValue(),'');assert.equal(await page.locator('#to').inputValue(),'');
  // New browsing controls: exact reviewed locality and reverse sort survive reload.
  const localityRecord=rows.find(r=>r.metadata.locality);
  if(localityRecord){
   await page.goto(base+'search.html?locality='+encodeURIComponent(localityRecord.metadata.locality)+'&sort=date-desc');
   await page.waitForFunction(()=>document.querySelector('#results').getAttribute('aria-busy')==='false'&&document.querySelector('#locality').value);
   assert.equal(await page.locator('#locality').inputValue(),localityRecord.metadata.locality);
   assert.equal(await page.locator('#sort').inputValue(),'date-desc');
   const matching=rows.filter(r=>r.metadata.locality===localityRecord.metadata.locality);
   assert.equal(await page.locator('#results article').count(),Math.min(10,matching.length));
   assert.equal(new URL(page.url()).searchParams.get('locality'),localityRecord.metadata.locality);
   const dates=await page.locator('#results .search-record-date').allTextContents();
   assert.deepEqual(dates.map(x=>x.split(' · ')[0]),dates.map(x=>x.split(' · ')[0]).sort((a,b)=>b.localeCompare(a)));
   await page.locator('#sort').selectOption('title-desc');
   const titles=await page.locator('#results article h3').allTextContents();
   assert.deepEqual(titles,titles.slice().sort((a,b)=>new Intl.Collator('en-NZ').compare(b,a)));
  }
  await page.goto(base+'search.html?collection=gallantry&type=award-profile');
  await page.waitForFunction(()=>document.querySelector('#results article')&&document.querySelector('#results').getAttribute('aria-busy')==='false');
  assert.equal(await page.locator('#collection').inputValue(),'gallantry');
  assert.equal(await page.locator('#type').inputValue(),'award-profile');
  const expectedAwards=rows.filter(r=>r.collection==='gallantry'&&r.record_type==='award-profile');
  assert.equal(await page.locator('#results article').count(),Math.min(10,expectedAwards.length));
  for(let displayed=10;displayed<expectedAwards.length;displayed+=10){assert.ok(await page.locator('#more').isVisible());await page.locator('#more').click();assert.equal(await page.locator('#results article').count(),Math.min(displayed+10,expectedAwards.length));}
  assert.equal(await page.locator('#more').isVisible(),false);
  const awardLinks=await page.locator('#results article a').evaluateAll(links=>links.map(a=>new URL(a.href).pathname.split('/').pop()));
  assert.equal(new Set(awardLinks).size,expectedAwards.length);
  await page.locator('#clear').click();
  await page.waitForFunction(()=>document.querySelector('#results').getAttribute('aria-busy')==='false');
  assert.equal(await page.locator('#results article').count(),Math.min(10,rows.length));
  // Responsive paging changes presentation only: retain ordered results and a
  // consistent page size even when the viewport is rotated/resized.
  const mobileFirst=await page.locator('#results article h3 a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
  await page.setViewportSize({width:1440,height:900});
  await page.locator('#more').click();
  const mobileNext=await page.locator('#results article h3 a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
  assert.equal(mobileNext.length,Math.min(20,rows.length));
  assert.deepEqual(mobileNext.slice(0,mobileFirst.length),mobileFirst);
  assert.equal(new Set(mobileNext).size,mobileNext.length);
  await page.goto(base+'search.html');
  await page.waitForFunction(()=>document.querySelectorAll('#results article').length===25);
  const desktopFirst=await page.locator('#results article h3 a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
  assert.equal(desktopFirst.length,Math.min(25,rows.length));
  assert.deepEqual(desktopFirst.slice(0,mobileNext.length),mobileNext);
  await page.setViewportSize({width:320,height:900});
  console.log('PASS: mobile ten-result paging, desktop 25-result paging, stable ranking and resize continuity.');

  await page.setViewportSize({width:320,height:800});await page.goto(base+'visual-archive.html');assert.equal(await page.locator('.editorial-gallery img').count(),json('data/responsive-visuals.json').length);for(const im of await page.locator('.editorial-gallery img').all()){await im.scrollIntoViewIfNeeded();await im.evaluate(el=>el.decode());assert.ok(await im.evaluate(el=>el.naturalWidth>0&&el.naturalHeight>0&&el.currentSrc.endsWith('.webp')));}await page.setViewportSize({width:1440,height:900});await page.reload();for(const im of await page.locator('.editorial-gallery img').all()){await im.scrollIntoViewIfNeeded();await im.evaluate(el=>el.decode());assert.ok(await im.evaluate(el=>el.currentSrc.endsWith('.jpg')&&el.naturalWidth===Number(el.getAttribute('width'))&&el.naturalHeight===Number(el.getAttribute('height'))));}await page.setViewportSize({width:320,height:800});await page.goto(base+'index.html');assert.equal(await page.locator('.editorial-hero img').count(),1);assert.equal(await page.locator('.editorial-card img').count(),4);assert.equal(await page.locator('.archive-metrics .metric').count(),2);assert.equal(await page.locator('.home-footer .footer-group').count(),3);assert.equal(await page.locator('.editorial-hero img').getAttribute('src')===await page.locator('.editorial-card img').nth(2).getAttribute('src'),false,'distinct hero and Lost Voices images');await page.goto(base+'collections/lifesaving.html');assert.equal(await page.locator('.editorial-banner img').count(),1);await page.goto(base+'collections/oral-history.html');assert.equal(await page.locator('.source-feature').count(),2);await page.goto(base+'collections/record-restoration.html');assert.equal(await page.locator('.source-feature').count(),1);await page.goto(base+'visual-archive.html');assert.equal(await page.locator('.visual-index li').count(),json('data/responsive-visuals.json').length);assert.equal(await page.locator('.inspect-image').count(),json('data/responsive-visuals.json').length);await page.locator('.inspect-image').first().click();assert.ok(await page.locator('#archive-viewer').isVisible());await page.locator('.viewer-image').evaluate(el=>el.decode());assert.ok(await page.locator('.viewer-caption a').count()>0);await page.locator('.viewer-tools button').nth(2).click();assert.equal(await page.locator('.viewer-tools button').nth(2).getAttribute('aria-pressed'),'true');await page.locator('.viewer-tools button').nth(1).click();assert.equal(await page.locator('.viewer-status').innerText(),'Image 2 of '+json('data/responsive-visuals.json').length);assert.equal(await page.locator('.viewer-tools button').nth(2).getAttribute('aria-pressed'),'false');await page.keyboard.press('Escape');assert.equal(await page.locator('#archive-viewer').isVisible(),false);assert.ok(await page.locator('.inspect-image').first().evaluate(el=>document.activeElement===el));await page.locator('.visual-index a[href="#visual-mount-lifesaving-2008"]').click();assert.equal(await page.evaluate(()=>location.hash),'#visual-mount-lifesaving-2008');assert.ok(await page.locator('#visual-mount-lifesaving-2008').isVisible());await page.goto(base+'maps.html');assert.equal(await page.locator('.photo-grid img').count(),2);for(const im of await page.locator('.photo-grid img').all()){await im.scrollIntoViewIfNeeded();await im.evaluate(el=>el.decode());assert.ok(await im.evaluate(el=>el.naturalWidth===Number(el.getAttribute('width'))&&el.naturalHeight===Number(el.getAttribute('height'))));}assert.equal(await page.locator('.polar-grid a').count(),2);await page.locator('.polar-grid a').first().click();assert.equal(await page.evaluate(()=>location.hash),'#place-scott-base');assert.ok(await page.locator('#place-scott-base').isVisible());await page.locator('#place-query').fill('Campbell Island');assert.equal(await page.locator('[data-filter-list] article:visible').count(),1);await page.locator('#place-query').fill('Scott Base');assert.ok(await page.locator('#place-scott-base').isVisible());assert.ok(await page.locator('#place-ross-ice-shelf').isVisible());
  await page.goto(base+'relationships.html');await page.locator('#connection-kind').selectOption('shared-source');assert.ok(await page.locator('[data-evidence-group="shared-source"]:visible').count()>0);assert.equal(await page.locator('[data-evidence-group="shared-place-mention"]:visible').count(),0);

  // Infinity: actual visitor interactions, fragment restoration and native fallback.
  for(const spec of [
   {file:'people.html',query:'#people-query',value:'Hardham',kind:'#people-kind',group:'gallantry'},
   {file:'maps.html',query:'#place-query',value:'Campbell Island'},
   {file:'relationships.html',query:'#connection-query',value:'Scott Base',kind:'#connection-kind',group:'shared-place-mention'}
  ]){
   await page.goto(base+spec.file);
   const q=page.locator(spec.query),button=page.getByRole('button',{name:'Create shareable filter link'}),field=page.getByLabel('Shareable link');
   await q.fill(spec.value);if(spec.kind)await page.locator(spec.kind).selectOption(spec.group);
   assert.equal(page.url(),base+spec.file,'ordinary typing does not mutate location');
   assert.equal(await field.isVisible(),false);
   const visible=await page.locator('[data-filter-list] article:visible').count();assert.ok(visible>0,spec.file);
   await button.focus();await page.keyboard.press('Enter');assert.ok(await field.isVisible());
   assert.equal(await field.evaluate(el=>document.activeElement===el&&el.readOnly),true);
   const link=await field.inputValue(),u=new URL(link);assert.equal(u.search,'');assert.ok(u.hash.startsWith('#filters?'));
   assert.equal(new URLSearchParams(u.hash.slice(9)).get('q'),spec.value);
   assert.equal(page.url(),base+spec.file,'creating link does not navigate');
   await q.fill('SYNTHETIC-NO-MATCH');assert.equal(await field.isVisible(),false);
   assert.equal(await page.locator('[data-filter-list] article:visible').count(),0);
   await page.goto(link);assert.equal(await q.inputValue(),spec.value);
   if(spec.kind)assert.equal(await page.locator(spec.kind).inputValue(),spec.group);
   assert.equal(await page.locator('[data-filter-list] article:visible').count(),visible);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false,spec.file+' filtered view width');
   await page.goto(base+spec.file);assert.equal(await q.inputValue(),'');
  }
  await page.goto(base+'maps.html#filters?q=Campbell+Island');
  assert.equal(await page.locator('#place-scott-base').isVisible(),false);
  await page.locator('.polar-grid a[href="#place-scott-base"]').click();
  assert.equal(await page.evaluate(()=>location.hash),'#place-scott-base');
  assert.ok(await page.locator('#place-scott-base').isVisible());
  assert.equal(await page.locator('#place-query').inputValue(),'');
  console.log('PASS: actual browser shareable discovery links, keyboard activation, explicit privacy boundary and native anchors.');
  await page.goto(base+'relationships.html');
  const groupAnchor='#connection-place-scott-base';
  assert.ok(await page.locator(groupAnchor).isVisible());
  // Await the native hashchange handler before applying the next filter.
  await page.evaluate(()=>{window.__heritageGroupHashReady=false;window.addEventListener('hashchange',()=>{window.__heritageGroupHashReady=true;},{once:true});});
  await page.locator(groupAnchor+' a[href="'+groupAnchor+'"]').click();
  await page.waitForFunction(()=>window.__heritageGroupHashReady===true);
  assert.equal(await page.evaluate(()=>location.hash),groupAnchor);
  await page.locator('#connection-kind').selectOption('shared-source');
  assert.equal(await page.locator(groupAnchor).isVisible(),false);
  await page.evaluate(()=>{location.hash='connection-place-christchurch';});
  await page.waitForFunction(()=>!document.querySelector('#connection-place-christchurch').hidden);
  assert.equal(await page.locator('#connection-kind').inputValue(),'');
  await page.goto(base+'relationships.html#connection-place-scott-base');
  assert.ok(await page.locator(groupAnchor).isVisible());
  assert.ok(await page.locator(groupAnchor+' li .record-date').count()>0);
  console.log('PASS: stable Heritage Nexus group links and native filter recovery.');


  await page.goto(base+'exhibitions.html');const roomCount=json('data/collections.json').filter(c=>rows.some(r=>r.collection===c.id)).length;assert.equal(await page.locator('.room-index a').count(),roomCount);assert.equal(await page.locator('.reading-room').count(),roomCount);assert.equal(await page.locator('.reading-room article.feature-record').count(),rows.length);assert.ok(await page.locator('.room-photo img').count()>0);await page.locator('.room-index a').first().click();assert.equal(await page.evaluate(()=>location.hash),'#exhibit-lost-voices');const firstMore=page.locator('.room-more').first();assert.equal(await firstMore.evaluate(el=>el.open),false);await firstMore.locator('summary').click();assert.equal(await firstMore.evaluate(el=>el.open),true);assert.ok(await firstMore.locator('article').first().isVisible());await firstMore.locator('summary').click();
  const roomCollections=json('data/collections.json').filter(c=>rows.some(r=>r.collection===c.id));
  assert.deepEqual(await page.locator('.reading-room a[href^="timelines.html#chronology?collection="]').evaluateAll(els=>els.map(el=>el.getAttribute('href'))),roomCollections.map(c=>'timelines.html#chronology?collection='+c.id));
  await page.locator('.reading-room[aria-labelledby="exhibit-lost-voices"] a[href^="timelines.html#chronology?collection="]').click();
  await page.waitForFunction(()=>document.getElementById('timeline-collection').value==='lost-voices');
  assert.equal(await page.locator('.timeline-list li:visible').count(),rows.filter(r=>r.collection==='lost-voices').length);
  await page.goto(base+'exhibitions.html');
  console.log('PASS: all populated exhibition chronology links and actual recorded-date filter navigation.');
  await page.goto(base+'people.html');const profiles=rows.filter(r=>r.record_type==='award-profile');assert.equal(await page.locator('.people-grid article').count(),profiles.length);await page.locator('#people-query').fill('Hardham');assert.equal(await page.locator('.people-grid article:visible').count(),1);await page.locator('#people-query').fill('');await page.locator('#people-kind').selectOption('gallantry');assert.equal(await page.locator('.people-grid article:visible').count(),profiles.filter(r=>r.collection==='gallantry').length);await page.locator('#people-kind').selectOption('');assert.equal(await page.locator('.people-grid article:visible').count(),profiles.length);assert.equal(await page.locator('.people-portrait img').count(),1);await page.locator('.people-portrait img').evaluate(el=>el.decode());
  await page.goto(base+'timelines.html');assert.equal(await page.locator('.timeline-list li').count(),rows.length);await page.locator('.decade-grid a').first().click();assert.ok((await page.evaluate(()=>location.hash)).startsWith('#timeline-'));await page.locator('#timeline-collection').selectOption('gallantry');assert.equal(await page.locator('.timeline-list li:visible').count(),rows.filter(r=>r.collection==='gallantry').length);await page.locator('#timeline-reset').click();await page.locator('#timeline-query').fill('Hardham');assert.ok(await page.locator('.timeline-list li:visible').count()>0);await page.locator('#timeline-reset').click();const sample=rows.find(r=>/^\d{4}–\d{4}$/.test(r.date));if(sample){const endYear=sample.date.slice(-4);await page.locator('#timeline-from').fill(endYear);await page.locator('#timeline-to').fill(endYear);assert.ok(await page.locator('#timeline-'+json('data/record-paths.json')[sample.id]).isVisible());}await page.locator('#timeline-reset').click();const dateType=rows[0].date_type;await page.locator('#timeline-type').selectOption(dateType);assert.equal(await page.locator('.timeline-list li:visible').count(),rows.filter(r=>r.date_type===dateType).length);await page.locator('#timeline-reset').click();assert.equal(await page.locator('.timeline-list li:visible').count(),rows.length);

  // Explicit ChronoAtlas share links restore recorded-date filters, not event claims.
  await page.goto(base+'timelines.html');
  await page.locator('#timeline-query').fill('Hardham');
  await page.locator('#timeline-collection').selectOption('gallantry');
  const chronologyCount=await page.locator('.timeline-list li:visible').count(),chronologyUrl=page.url();
  assert.ok(chronologyCount>0);
  await page.getByRole('button',{name:'Create shareable chronology link'}).focus();await page.keyboard.press('Enter');
  const chronologyField=page.getByLabel('Shareable chronology link'),chronologyHref=await chronologyField.inputValue();
  assert.ok(await chronologyField.evaluate(el=>el.readOnly&&el===document.activeElement));assert.equal(page.url(),chronologyUrl);
  await page.locator('#timeline-query').fill('no-result-synthetic');assert.equal(await chronologyField.isVisible(),false);assert.equal(await chronologyField.inputValue(),'');
  await page.goto(chronologyHref);assert.equal(await page.locator('#timeline-query').inputValue(),'Hardham');assert.equal(await page.locator('#timeline-collection').inputValue(),'gallantry');assert.equal(await page.locator('.timeline-list li:visible').count(),chronologyCount);
  await page.locator('#timeline-query').fill('no-result-synthetic');assert.equal(await page.locator('.timeline-list li:visible').count(),0);
  const chronologyTarget='timeline-'+stems[first.id];await page.evaluate(id=>{location.hash=id;},chronologyTarget);
  await page.waitForFunction(id=>!document.getElementById(id).hidden,chronologyTarget);assert.equal(await page.locator('#timeline-query').inputValue(),'');
  await page.locator('#timeline-from').fill('9999');assert.equal(await page.getByRole('button',{name:'Create shareable chronology link'}).isDisabled(),true);
  await page.locator('#timeline-reset').click();assert.equal(await page.locator('.timeline-list li:visible').count(),rows.length);
  console.log('PASS: shareable chronology filters, explicit privacy boundary, invalid dates and native record recovery.');
  // Ordinary chronology visits must not fetch the optional institutional indexes.
  const dateRequests=[];
  const countDates=req=>{if(/\/data\/rnzaf-(?:source-days|name-index)-v1\.json$/.test(new URL(req.url()).pathname))dateRequests.push(req.url());};
  page.on('request',countDates);
  await page.goto(base+'timelines.html');
  await page.waitForLoadState('networkidle');
  assert.equal(dateRequests.length,0,'chronology does not eagerly download institutional indexes');
  assert.ok(await page.locator('#rnzaf-days-year').isDisabled());
  assert.match(await page.locator('#rnzaf-days-status').innerText(),/Select Search dates/);
  await page.locator('#rnzaf-days-search').click();
  await page.waitForFunction(()=>document.querySelector('#rnzaf-days-status').textContent.includes('3,433'));
  assert.equal(dateRequests.length,2,'one request per required index');
  await page.locator('#rnzaf-days-search').click();
  await page.waitForFunction(()=>document.querySelector('#rnzaf-days-status').textContent.includes('3,433'));
  assert.equal(dateRequests.length,2,'repeat searches reuse local index');
  page.off('request',countDates);
  // Full navigation guarantees the deep-link case starts with a fresh document.
  await page.goto(base+'index.html');
  await page.goto(base+'timelines.html#rnzaf-source-days');await page.waitForFunction(()=>document.querySelector('#rnzaf-days-status').textContent.includes('3,433'));await page.locator('#rnzaf-days-year').selectOption('1942');await page.waitForFunction(()=>document.querySelector('#rnzaf-days-status').textContent.includes('881'));assert.equal(await page.locator('#rnzaf-days-results li').count(),30);assert.match(await page.locator('#rnzaf-days-results li').first().innerText(),/1942-/);assert.ok(await page.locator('#rnzaf-days-results li a[href*="?evidence="]').count()>0);
  await page.goto(base+'maps.html');const reviewedPlaces=json('data/places.json'),plotted=reviewedPlaces.filter(p=>p.coordinate).length;assert.equal(await page.locator('.geo-index a').count(),reviewedPlaces.length);assert.equal(await page.locator('.geo-cards article').count(),reviewedPlaces.length);await page.locator('#place-coordinate-status').selectOption('plotted');assert.equal(await page.locator('.geo-cards article:visible').count(),plotted);await page.locator('#place-coordinate-status').selectOption('unplotted');assert.equal(await page.locator('.geo-cards article:visible').count(),reviewedPlaces.length-plotted);await page.locator('.geo-index a[href="#place-scott-base"]').click();assert.ok(await page.locator('#place-scott-base').isVisible());assert.equal(await page.locator('#place-coordinate-status').inputValue(),'');assert.equal(await page.locator('.geo-cards article:visible').count(),reviewedPlaces.length);
  await page.setViewportSize({width:320,height:800});await page.goto(base+'index.html');assert.ok(!(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--display'))).includes('Source Serif 4'),'mobile homepage retains system font');assert.equal(await page.evaluate(()=>[...document.fonts].some(f=>f.family.includes('Source Serif 4'))),false);await page.goto(base+'exhibitions.html');assert.ok(!(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--display'))).includes('Source Serif 4'),'mobile exhibitions retain system font');assert.equal(await page.evaluate(()=>[...document.fonts].some(f=>f.family.includes('Source Serif 4'))),false);await page.goto(base+'timelines.html');assert.ok(!(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--display'))).includes('Source Serif 4'),'mobile chronology retains system font');assert.equal(await page.evaluate(()=>[...document.fonts].some(f=>f.family.includes('Source Serif 4'))),false);await page.goto(base+'index.html');assert.equal(await page.locator('main img[fetchpriority="high"]').count(),1);assert.equal(await page.locator('main img[fetchpriority="high"]').getAttribute('loading'),'eager');await page.goto(base+'search.html');await page.waitForFunction(()=>document.querySelector('#results article'));assert.ok(await page.evaluate(()=>document.getElementById('q').getBoundingClientRect().top<document.getElementById('search-help').getBoundingClientRect().top),'search input precedes extended help');assert.equal(await page.locator('#q').getAttribute('aria-describedby'),'search-help');await page.setViewportSize({width:1440,height:900});
  for(const typographyPage of ["index.html","exhibitions.html","people.html","timelines.html","maps.html","visual-archive.html"]){await page.goto(base+typographyPage);assert.equal(await page.locator('link[href="assets/typography.css"]').count(),1);const font=await page.evaluate(async()=>{const faces=await document.fonts.load('400 32px "Source Serif 4"','ĀĒĪŌŪāēīōū');return {loaded:faces.some(f=>f.status==='loaded'),display:getComputedStyle(document.documentElement).getPropertyValue('--display')};});assert.ok(font.loaded,typographyPage+' font not loaded');assert.ok(font.display.includes('Source Serif 4'));}await page.goto(base+record);assert.equal(await page.locator('link[href="assets/typography.css"]').count(),0);
  await page.goto(base+record);assert.equal(await page.locator('.record-jump a').count(),5);assert.equal(await page.locator('.record-overview>div').count(),3);await page.locator('.record-jump a[href="#record-verification"]').click();assert.equal(await page.evaluate(()=>location.hash),'#record-verification');assert.ok(await page.locator('#record-verification').isVisible());await page.locator('.record-overview-context a').click();assert.ok((await page.evaluate(()=>location.hash)).startsWith('#timeline-'));assert.ok(await page.locator('.timeline-list li:target').isVisible());
  await page.goto(base+record);await page.emulateMedia({media:'print'});
  assert.ok(await page.locator('.record-heading h1').isVisible(),'printed historical title');
  assert.ok(await page.locator('#record-evidence').isVisible(),'printed evidence');
  assert.ok(await page.locator('#record-rights').isVisible(),'printed attribution');
  assert.equal(await page.locator('body>header').isVisible(),false);
  await page.emulateMedia({media:'screen'});
  await page.goto(base+'publications.html');assert.equal(await page.locator('.publication-project:not(#whispers-of-aotearoa)').count(),json('data/publication-projects.json').length);assert.equal(await page.locator('.publication-project:not(#whispers-of-aotearoa) .status').allTextContents().then(xs=>xs.every(x=>x==='Research in development')),true);await page.locator('.publication-index a[href="#for-valour"]').click();assert.equal(await page.evaluate(()=>location.hash),'#for-valour');assert.ok(await page.locator('#for-valour .publication-primary').isVisible());
  await page.goto(base+'learning.html');assert.equal(await page.locator('#classroom .learning-card').count(),json('data/teaching-resources.json').packs.length);assert.equal(await page.locator('#research-skills .learning-card').count(),10);assert.ok(await page.locator('#research-skills a[href="guides/research-toolkit.html"]').count()>0);await page.locator('.learning-jump a[href="#research-skills"]').click();assert.equal(await page.evaluate(()=>location.hash),'#research-skills');await page.goto(base+'teaching-antarctic.html');await page.locator('.activity-jump a[href="#worksheet"]').click();assert.equal(await page.evaluate(()=>location.hash),'#worksheet');assert.equal(await page.locator('.learning-tasks>li').count(),4);assert.ok(await page.locator('#teacher-notes').isVisible());
  await page.goto(base+record);await page.locator('.share-tools summary').click();const shareUrl='https://gmdl74.github.io/nz-national-heritage/'+record;assert.equal(await page.locator('[data-permanent-link]').getAttribute('href'),shareUrl);await page.locator('[data-copy-link]').click();await page.waitForFunction(()=>document.querySelector('.share-status').textContent==='Permanent link copied.');assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),shareUrl);assert.ok((await page.locator('.share-actions a[href^="mailto:"]').getAttribute('href')).includes(encodeURIComponent(shareUrl)));await page.goto(base+'publications.html');await page.locator('.share-tools summary').click();assert.equal(await page.locator('[data-permanent-link]').getAttribute('href'),'https://gmdl74.github.io/nz-national-heritage/publications.html');
  assert.deepEqual(errors,[],'uncaught page errors');
  await page.goto(base+'publications.html#whispers-of-aotearoa');
  assert.ok(await page.locator('#whispers-of-aotearoa').isVisible());
  assert.ok((await page.locator('#whispers-of-aotearoa').innerText()).includes('not a free digital edition'));
  await page.goto(base+'guides/antarctic-science.html');
  const readerEvidence=json('data/antarctic-reading-room-v1.json');
  for(const r of readerEvidence.records){
   const chapter=page.locator('#reading-'+r.id);
   assert.equal(await chapter.locator('.reader-summary').innerText(),r.summary);
   assert.ok((await chapter.locator('.reader-limit').innerText()).includes(r.verification_scope));
   assert.ok((await chapter.locator('.reader-rights').innerText()).includes(r.reuse_notice));
   for(const s of r.sources)assert.ok((await chapter.locator('.reader-sources').innerText()).includes(s.locator));
  }
  await page.locator('#reading-contents a[href="#reading-PR001-ANT-003"]').click();
  assert.equal(new URL(page.url()).hash,'#reading-PR001-ANT-003');
  await page.emulateMedia({media:'print'});
  assert.ok(await page.locator('.reader-rights').first().isVisible());
  assert.ok(await page.locator('.reader-limit').first().isVisible());
  await page.emulateMedia({media:'screen'});
  const [readerDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Download the exact public reading-room evidence (JSON)'}).click()]);
  assert.deepEqual(JSON.parse(fs.readFileSync(await readerDownload.path(),'utf8')),readerEvidence);
  console.log('PASS: Antarctic reading-room summaries, source notes, rights, print, anchors and evidence download.');
  await page.goto(base+'exhibitions.html#exhibit-antarctic');
  const readerEntry=page.locator('.room-actions a[href="guides/antarctic-science.html"]');
  assert.equal(await readerEntry.evaluate(e=>getComputedStyle(e).color),'rgb(255, 253, 248)','reading-room link retains light foreground on dark exhibition');
  await readerEntry.click();await page.waitForURL('**/guides/antarctic-science.html');
  for(const width of [320,360,390,412,768,1024,1280,1440]){
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'reading room overflow at '+width);
  }
  await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});
  assert.ok(await page.locator('.reader-limit').first().isVisible());
  await page.emulateMedia({forcedColors:'none',reducedMotion:'no-preference'});
  for(const width of [320,768,1440]){
   await page.setViewportSize({width,height:900});
   for(const p of ['index.html','search.html','collections.html','exhibitions.html','people.html','timelines.html','maps.html','visual-archive.html','publications.html','learning.html','teaching-gallantry.html','guides/antarctic-science.html',record]){
    await page.goto(base+p);
    if(p==='search.html')await page.waitForFunction(()=>document.querySelector('#results article'));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false,p+' overflow at '+width);
    if(reportDir){fs.mkdirSync(reportDir,{recursive:true});await page.screenshot({path:path.join(reportDir,p.replaceAll('/','-')+'-'+width+'.png'),fullPage:true});}
   }
  }

  // Verify direct research entry points at representative widths, including keyboard navigation.
  const researchJumps=[["collections/lost-voices.html","../guides/lost-voices-south-african-war.html#veldt-reading-room"],["collections/military-families.html","../guides/family-research.html#family-correspondence-evidence"],["collections/oral-history.html","../guides/oral-history-care.html#oral-evidence-workshop"],["collections/forgotten-conflicts.html","#postwar-reading-room"]];
  for(const width of [320,768,1440]){
   await page.setViewportSize({width,height:900});
   for(const [p,href] of researchJumps){
    await page.goto(base+p);
    const jump=page.locator('main .research-jump a').first();
    assert.equal(await jump.getAttribute('href'),href);
    const destination=new URL(href,base+p);
    await jump.focus();
    await Promise.all([page.waitForURL(destination.href,{waitUntil:'domcontentloaded'}),page.keyboard.press('Enter')]);
    const target=page.locator('[id="'+destination.hash.slice(1)+'"]');
    await target.waitFor({state:'visible'});
    assert.equal(page.url(),destination.href);
    assert.equal(await target.count(),1,p+' missing or duplicate target');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,p+' research destination overflow at '+width);
   }
  }
  console.log('PASS: historical research deep links via keyboard at 320, 768 and 1440px.');

  // Compare the bundled exhibition CSS against both original stylesheets on the same DOM.
  for(const width of [320,768,1440]){
   await page.setViewportSize({width,height:900});await page.goto(base+'exhibitions.html');
   if(width<=760)await page.locator('.mobile-menu summary').click();
   await page.locator('.room-more summary').first().click();
   await page.locator('.share-tools summary').click();
   for(const media of ['screen','print']){
    await page.emulateMedia({media});
    const diff=await page.evaluate(async()=>{
     const candidate=document.querySelector('link[href="assets/exhibition-bundle.css"]');
     if(!candidate?.sheet)throw Error('Missing exhibition bundle');
     const elements=[...document.querySelectorAll('body,body *')];
     const props=['display','visibility','position','grid-template-columns','flex-direction','gap','font-family','font-size','font-weight','line-height','letter-spacing','color','background-color','border-top-width','border-top-color','padding-top','padding-left','margin-top','margin-bottom','text-decoration-line','outline-color','min-height','max-width','overflow-x','overflow-y'];
     const capture=()=>elements.map(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return [...props.map(p=>s.getPropertyValue(p)),...['::before','::after'].map(p=>getComputedStyle(el,p).content),...[r.width,r.height].map(n=>Math.round(n*100)/100)];});
     // Compare settled styles, not transient colours during a screen/print media switch.
     const frames=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const settle=async()=>{
      await frames();
      const transitions=document.getAnimations().filter(a=>a instanceof CSSTransition&&Number.isFinite(a.effect?.getComputedTiming().endTime));
      await Promise.allSettled(transitions.map(a=>a.finished));
      await frames();
     };
     await settle();const actual=capture(),originals=[];
     try{
      for(const href of ['assets/site.css','assets/exhibitions.css']){
       const link=document.createElement('link');link.rel='stylesheet';link.href=href;originals.push(link);
       const loaded=new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=reject;});candidate.before(link);await loaded;
      }
      candidate.disabled=true;await settle();const reference=capture();
      const differences=[];for(let i=0;i<elements.length;i++)if(JSON.stringify(actual[i])!==JSON.stringify(reference[i])){differences.push({tag:elements[i].tagName,className:elements[i].className,actual:actual[i],reference:reference[i]});if(differences.length>=3)break;}
      return differences;
     }finally{candidate.disabled=false;originals.forEach(x=>x.remove());await settle();}
    });
    assert.deepEqual(diff,[],'exhibition CSS equivalence '+width+' '+media);
   }
   await page.emulateMedia({media:'screen'});
  }
  console.log('PASS: exhibition bundle matches original styles at three widths, expanded rooms/share controls and print.');

  // Evidence Lens: inspect the actual reviewed gallery, and isolate deliberate decode failure.
  await page.setViewportSize({width:320,height:800});
  await page.goto(base+'visual-archive.html');
  const firstFigure=page.locator('div.editorial-gallery figure.editorial-gallery').first();
  const firstAnchor=await firstFigure.getAttribute('id');
  const firstCaption=await firstFigure.locator('figcaption').innerText();
  await firstFigure.locator('.inspect-image').click();
  const viewer=page.locator('#archive-viewer'),reference=viewer.getByLabel('Shareable image and provenance link');
  await viewer.locator('.viewer-image').evaluate(el=>el.decode());
  await viewer.getByRole('button',{name:'Create image reference link'}).focus();
  await page.keyboard.press('Enter');
  assert.ok(await reference.isVisible());assert.equal(await reference.inputValue(),base+'visual-archive.html#'+firstAnchor);
  assert.ok(await reference.evaluate(el=>el.readOnly&&el===document.activeElement));
  assert.equal(page.url(),base+'visual-archive.html');
  assert.equal(await viewer.locator('.viewer-caption').innerText(),firstCaption);
  await viewer.getByRole('button',{name:'Next',exact:true}).click();
  assert.equal(await reference.isVisible(),false);assert.equal(await reference.inputValue(),'');
  await viewer.getByRole('button',{name:'Close',exact:true}).click();
  await page.goto(base+'visual-archive.html#'+firstAnchor);
  assert.ok(await page.locator('#'+firstAnchor).isVisible());
  assert.ok(await page.locator('#'+firstAnchor+' figcaption a').count()>0);
  // Do not contaminate the primary browser's unexpected-error accounting.
  const failureContext=await browser.newContext({viewport:{width:320,height:800}});
  try{
   const failurePage=await failureContext.newPage();
   // Corrupt just the first full-resolution JPEG response, not the local WebP thumbnail.
   const failPath=await firstFigure.locator(':scope > a').evaluate(el=>el.href);
   await failurePage.route(failPath,route=>route.fulfill({status:200,contentType:'image/jpeg',body:'synthetic invalid JPEG bytes'}));
   await failurePage.goto(base+'visual-archive.html');
   await failurePage.locator('.inspect-image').first().click();
   const failed=failurePage.locator('#archive-viewer');
   await failed.locator('.viewer-load-status').filter({hasText:'could not load'}).waitFor({state:'visible'});
   assert.equal(await failed.getByRole('button',{name:'Zoom in'}).isDisabled(),true);
   assert.equal(await failed.locator('.viewer-caption').innerText(),firstCaption);
   assert.equal(await failed.locator('.viewer-original').getAttribute('href'),failPath);
   await failed.getByRole('button',{name:'Create image reference link'}).click();
   assert.equal(await failed.getByLabel('Shareable image and provenance link').inputValue(),base+'visual-archive.html#'+firstAnchor);
   await failed.getByRole('button',{name:'Next',exact:true}).click();
   await failed.locator('.viewer-image').evaluate(el=>el.decode());
   await failurePage.waitForFunction(()=>document.querySelector('.viewer-load-status').textContent==='');
   assert.equal(await failed.getByRole('button',{name:'Zoom in'}).isDisabled(),false);
   await failurePage.keyboard.press('Escape');
   assert.equal(await failed.isVisible(),false);
  }finally{await failureContext.close();}
  console.log('PASS: Evidence Lens provenance links, keyboard creation, actual decode failure and recovery.');

  await page.goto(base+'search.html#institutional-archive-search');await page.locator('#institutional-id').fill('C139155');await page.locator('#institutional-collection').selectOption('ww1');await page.locator('#institutional-search-button').click();await page.locator('#institutional-search-results li').first().waitFor();assert.ok(await page.locator('#institutional-search-results li a[href*="online-cenotaph"]').count()>0);await page.locator('#institutional-category').selectOption('war-dead');await page.locator('#institutional-collection').selectOption('pow');await page.locator('#institutional-search-button').click();assert.match(await page.locator('#institutional-search-status').innerText(),/No source collections/);
  await page.goto(base+'search.html#nominal-personnel');await page.locator('#nominal-personnel-query').fill('Smith');await page.locator('#nominal-personnel-button').click();await page.locator('#nominal-personnel-results li').first().waitFor();assert.match(await page.locator('#nominal-personnel-results li').first().innerText(),/Army number:.*Rank:.*Unit:/);assert.match(await page.locator('#nominal-personnel-results li').first().innerText(),/Original volume/);const armyNumber=await page.locator('#nominal-personnel-results li').first().innerText().then(v=>v.match(/Army number: (.*?) · Rank:/)[1]);assert.notEqual(armyNumber,'Not reproduced');await page.locator('#nominal-personnel-mode').selectOption('number');await page.locator('#nominal-personnel-query').fill(armyNumber);await page.locator('#nominal-personnel-button').click();await page.waitForFunction(()=>document.querySelector('#nominal-personnel-status').textContent.includes('source entries'));assert.ok(await page.locator('#nominal-personnel-results li').count()>0);
  await page.locator('#nominal-personnel-results li a').filter({hasText:'View source entry and related army-number evidence'}).first().click();await page.waitForFunction(()=>document.querySelector('#personnel-evidence-status').textContent.includes('loaded.'));assert.match(await page.locator('#personnel-evidence-body').innerText(),/not an independently verified biography/);assert.match(await page.locator('#personnel-evidence-body').innerText(),/10\.5281\/zenodo\.3530901/);
  await page.goto(base+'search.html#nominal-personnel');await page.locator('#nominal-unit-load').click();await page.waitForFunction(()=>document.querySelector('#nominal-unit-status').textContent.includes('869'));await page.locator('#nominal-unit-select').selectOption('Inf. Reinfs.');await page.locator('#nominal-unit-browse').click();await page.waitForFunction(()=>document.querySelector('#nominal-personnel-status').textContent.includes('14,348'));assert.equal(await page.locator('#nominal-personnel-results li').count(),30);assert.match(await page.locator('#nominal-personnel-results li').first().innerText(),/Unit: Inf\. Reinfs\./);
  await page.goto(base+'search.html?research-collection=military-families#unified-discovery');assert.equal(await page.locator('#unified-discovery-collection').inputValue(),'military-families');
  await page.goto(base+'search.html?evidence=C18434#evidence-explorer');await page.waitForFunction(()=>document.querySelector('#evidence-explorer-status').textContent.includes('source references across'));assert.ok(await page.locator('#evidence-explorer-results section').count()>0);assert.match(await page.locator('#evidence-explorer-results').innerText(),/RNZAF/);assert.match(await page.locator('#evidence-explorer-status').innerText(),/Not a verified identity/);
  await page.goto(base+'search.html#unified-discovery');await page.locator('#unified-discovery-query').fill('C18434');await page.locator('#unified-discovery-source').selectOption('rnzaf');await page.locator('#unified-discovery-button').click();await page.locator('#unified-discovery-results li').first().waitFor();assert.equal(await page.locator('#unified-discovery-results li').count(),1);assert.match(await page.locator('#unified-discovery-status').innerText(),/1 finding-aid/);await page.locator('#unified-discovery-query').fill('Abbott');await page.locator('#unified-discovery-button').click();await page.waitForFunction(()=>document.querySelector('#unified-discovery-status').textContent.includes('Searched:'));assert.ok(await page.locator('#unified-discovery-results li').count()>0);
  await page.goto(base+'search.html#rnzaf-name-search');await page.locator('#rnzaf-name-query').fill('C18434');await page.locator('#rnzaf-name-button').click();await page.locator('#rnzaf-name-results li').first().waitFor();assert.equal(await page.locator('#rnzaf-name-results li').count(),1);await page.locator('#rnzaf-name-query').fill("Abbott");await page.locator('#rnzaf-name-button').click();await page.waitForFunction(()=>document.querySelector('#rnzaf-name-status').textContent.includes('source-listed name entries'));assert.ok(await page.locator('#rnzaf-name-results li').count()>0);await page.locator('#rnzaf-name-reset').click();await page.waitForFunction(()=>document.querySelector('#rnzaf-name-status').textContent.includes('3,965'));assert.equal(await page.locator('#rnzaf-name-results li').count(),50);await page.locator('#rnzaf-name-next').click();assert.match(await page.locator('#rnzaf-name-status').innerText(),/Showing 51/);
  await page.goto(base+'search.html#pow-name-search');await page.locator('#pow-name-reset').click();await page.waitForFunction(()=>document.querySelector('#pow-name-status').textContent.includes('6,580'));assert.equal(await page.locator('#pow-name-results li').count(),50);await page.locator('#pow-name-next').click();assert.match(await page.locator('#pow-name-status').innerText(),/Showing 51/);
  await page.goto(base+'search.html#german-pow-name-search');await page.locator('#german-pow-name-reset').click();await page.waitForFunction(()=>document.querySelector('#german-pow-name-status').textContent.includes('6,366'));assert.equal(await page.locator('#german-pow-name-results li').count(),50);await page.locator('#german-pow-name-next').click();assert.match(await page.locator('#german-pow-name-status').innerText(),/Showing 51/);
  await page.goto(base+'search.html#ww1-name-search');await page.locator('#ww1-name-query').fill('C139155');await page.locator('#ww1-name-button').click();await page.locator('#ww1-name-results li').first().waitFor();assert.equal(await page.locator('#ww1-name-results li').count(),1);await page.locator('#ww1-name-query').fill("Whyte");await page.locator('#ww1-name-button').click();await page.waitForFunction(()=>document.querySelector('#ww1-name-status').textContent.includes('source-listed name entries'));assert.ok(await page.locator('#ww1-name-results li').count()>0);await page.locator('#ww1-name-reset').click();await page.waitForFunction(()=>document.querySelector('#ww1-name-status').textContent.includes('7,196'));assert.equal(await page.locator('#ww1-name-results li').count(),50);await page.locator('#ww1-name-next').click();assert.match(await page.locator('#ww1-name-status').innerText(),/Showing 51/);
  await page.goto(base+'research-directory.html');assert.equal(await page.locator('#newspaper-source-pilot li').count(),2);assert.equal(await page.locator('#newspaper-source-pilot a[href$="papers-past-source-pilot-v1.csv"]').count(),1);assert.equal(await page.locator('#military-dataset-library li[id^="military-dataset-"]').count(),6);await page.locator('#military-file').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('Name,Unit\nSynthetic Person,Test Unit\nOther Person,Other Unit\n')});await page.locator('#military-query').fill('Synthetic');await page.locator('#military-search').click();assert.equal(await page.locator('#military-results details').count(),1);await page.locator('#military-clear').click();assert.equal(await page.locator('#military-results details').count(),0);await page.locator('#ww1-reference-results li').first().waitFor();assert.equal(await page.locator('#ww1-reference-results li').count(),50);await page.locator('#ww1-reference-query').fill('C139155');await page.locator('#ww1-reference-search').click();assert.ok(await page.locator('#ww1-reference-results li').count()>=1);await page.locator('#ww1-reference-reset').click();await page.locator('#ww1-reference-next').click();assert.match(await page.locator('#ww1-reference-status').innerText(),/Showing 51/);await page.locator('#nominal-results li').first().waitFor();assert.equal(await page.locator('#nominal-results li').count(),50);await page.locator('#nominal-volume').selectOption('1');await page.locator('#nominal-page').fill('5');await page.locator('#nominal-search').click();assert.equal(await page.locator('#nominal-results li').count(),1);assert.match(await page.locator('#nominal-results li').innerText(),/Volume 1, page 5/);await page.locator('#nominal-reset').click();await page.locator('#nominal-next').click();assert.match(await page.locator('#nominal-status').innerText(),/Showing 51/);await page.locator('#rnzaf-reference-results li').first().waitFor();assert.equal(await page.locator('#rnzaf-reference-results li').count(),50);await page.locator('#rnzaf-reference-query').fill('C18434');await page.locator('#rnzaf-reference-search').click();assert.equal(await page.locator('#rnzaf-reference-results li').count(),1);await page.locator('#rnzaf-reference-reset').click();await page.locator('#rnzaf-reference-next').click();assert.match(await page.locator('#rnzaf-reference-status').innerText(),/Showing 51/);await page.locator('#pow-reference-results li').first().waitFor();assert.equal(await page.locator('#pow-reference-results li').count(),50);await page.locator('#pow-reference-query').fill('C143104');await page.locator('#pow-reference-search').click();assert.equal(await page.locator('#pow-reference-results li').count(),1);await page.locator('#pow-reference-reset').click();await page.locator('#pow-reference-next').click();assert.match(await page.locator('#pow-reference-status').innerText(),/Showing 51/);await page.locator('#german-pow-reference-results li').first().waitFor();assert.equal(await page.locator('#german-pow-reference-results li').count(),50);await page.locator('#german-pow-reference-query').fill('C120537');await page.locator('#german-pow-reference-search').click();assert.equal(await page.locator('#german-pow-reference-results li').count(),1);await page.locator('#german-pow-reference-reset').click();await page.locator('#german-pow-reference-next').click();assert.match(await page.locator('#german-pow-reference-status').innerText(),/Showing 51/);const gatewayExpected=(fs.readFileSync(path.join(root,'research-directory.html'),'utf8').match(/<li id="resource-[^"]+">/g)||[]).length;assert.ok(gatewayExpected>=284,'retain at least the expanded reviewed resource catalogue');assert.equal(await page.locator('.resource-list li').count(),gatewayExpected);assert.equal(await page.locator('.resource-list li:visible').count(),gatewayExpected);assert.match(await page.locator('main .lead').first().innerText(),new RegExp('Explore '+gatewayExpected+' curated external research links'));await page.locator('#gateway-query').fill('genealogy');assert.ok(await page.locator('.resource-list li:visible').count()>0);assert.ok(await page.locator('.resource-list li:visible').count()<gatewayExpected);await page.locator('#gateway-clear').click();assert.equal(await page.locator('.resource-list li:visible').count(),gatewayExpected);await page.locator('#gateway-category').selectOption('family-migration');assert.equal(await page.locator('.resource-list li:visible').count(),13);await page.locator('#gateway-external-query').fill('Māori & Wellington');assert.equal(await page.locator('#gateway-papers').evaluate(a=>new URL(a.href).searchParams.get('query')),'Māori & Wellington');await page.locator('#gateway-clear').click();const gatewayDownload=page.waitForEvent('download');await page.locator('#gateway-export').click();assert.equal((await gatewayDownload).suggestedFilename(),'nz-national-heritage-research-resources.csv');
  assert.deepEqual([...externalRequests],[],'unsolicited third-party network requests');
  console.log('PASS: no third-party HTTP(S) requests in automated public browsing and responsive checks.');
  await ctx.close();
  const nojs=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:900}}),np=await nojs.newPage();
  await np.goto(base+'guides/antarctic-science.html');
  for(const r of readerEvidence.records)assert.equal(await np.locator('#reading-'+r.id+' .reader-summary').innerText(),r.summary);
  await np.locator('#reading-contents a[href="#reading-PR001-ANT-003"]').click();
  assert.ok(await np.locator('#reading-PR001-ANT-003:target').isVisible());
  await np.goto(base+'relationships.html#connection-place-scott-base');assert.ok(await np.locator('#connection-place-scott-base').isVisible());assert.ok(await np.locator('#connection-place-scott-base a[href="#connection-place-scott-base"]').isVisible());

  for(const spec of ['people.html','maps.html','relationships.html']){
   await np.goto(base+spec+'#filters?q=SYNTHETIC-NO-MATCH');
   assert.equal(await np.getByRole('button',{name:'Create shareable filter link'}).count(),0);
   assert.equal(await np.locator('[data-filter-list] article:visible').count(),await np.locator('[data-filter-list] article').count());
   assert.ok(await np.locator('[data-filter-list] article').count()>0);
  }

  await np.goto(base+'search.html');await np.locator('.search-fallback summary').click();
  assert.equal(await np.locator('.search-fallback a:visible').count(),rows.length);
  await np.goto(base+record);assert.ok((await np.locator('main').innerText()).includes(first.id));
  await np.goto(base+'visual-archive.html');assert.equal(await np.locator('.inspect-image').count(),0);assert.ok(await np.locator('.editorial-gallery figure > a').first().isVisible());await np.locator('.menu-toggle').click();assert.ok(await np.locator('#primary-navigation').isVisible());await np.goto(base+record);await np.locator('.menu-toggle').click();assert.ok(await np.locator('#primary-navigation').isVisible());assert.equal(await np.locator('.site-footer .footer-group').count(),3);await np.goto(base+'exhibitions.html');await np.locator('.room-more summary').first().click();assert.ok(await np.locator('.room-more article').first().isVisible());await np.goto(base+'people.html');assert.equal(await np.locator('.people-grid article:visible').count(),rows.filter(r=>r.record_type==='award-profile').length);assert.equal(await np.locator('.people-controls').isVisible(),false);await np.goto(base+'timelines.html');assert.equal(await np.locator('.timeline-list li:visible').count(),rows.length);assert.equal(await np.locator('.chronology-controls').isVisible(),false);assert.ok(await np.locator('.decade-grid a').first().isVisible());await np.goto(base+'maps.html');assert.equal(await np.locator('.geo-cards article:visible').count(),json('data/places.json').length);assert.ok(await np.locator('.geo-index a').first().isVisible());await np.goto(base+record);await np.locator('.record-jump a[href="#record-evidence"]').click();assert.equal(await np.evaluate(()=>location.hash),'#record-evidence');assert.ok(await np.locator('#record-evidence').isVisible());await np.goto(base+'publications.html');assert.equal(await np.locator('.publication-project:not(#whispers-of-aotearoa):visible').count(),json('data/publication-projects.json').length);await np.locator('.publication-index a[href="#letters-from-the-veldt"]').click();assert.equal(await np.evaluate(()=>location.hash),'#letters-from-the-veldt');await np.goto(base+'learning.html');await np.locator('.learning-jump a[href="#classroom"]').click();assert.equal(await np.evaluate(()=>location.hash),'#classroom');assert.equal(await np.locator('#classroom .learning-card:visible').count(),json('data/teaching-resources.json').packs.length);await np.goto(base+record);await np.locator('.share-tools summary').click();assert.ok(await np.locator('[data-permanent-link]').isVisible());assert.equal(await np.locator('[data-copy-link]').isVisible(),false);assert.ok(await np.locator('.share-actions a[href^="mailto:"]').isVisible());await nojs.close();
  console.log('PASS: Chromium search, keyboard skip link, citation copying, navigation, no-JS fallback and responsive widths 320/768/1440. All '+pages.length+' public pages checked at 320px.');
  const audit=await browser.newContext({bypassCSP:true,viewport:{width:1280,height:900}}),ap=await audit.newPage(),blockers=[];
  for(const p of pages){
   await ap.goto(base+p);if(p==='search.html')await ap.waitForFunction(()=>document.querySelector('#results article'));
   await ap.evaluate(axe.source);
   const report=await ap.evaluate(async full=>await axe.run(full?{}:{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}),p==='guides/antarctic-science.html');
   if(p==='guides/antarctic-science.html')assert.equal(report.violations.length,0,'reading-room accessibility and best-practice findings');
   const severe=report.violations.filter(v=>['critical','serious'].includes(v.impact));
   console.log('AXE '+p+': '+report.violations.length+' violations; '+severe.length+' serious/critical');
   for(const v of report.violations){console.log('  '+v.id+' '+v.impact+' '+v.nodes.map(n=>n.target.join(' ')).join('; '));findings.push({page:p,id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)});}
   for(const v of severe)blockers.push(p+': '+v.id);
  }
  await audit.close();assert.deepEqual(blockers,[],'serious or critical accessibility findings');
  console.log('PASS: no serious/critical axe findings on '+pages.length+' pages; not a manual WCAG conformance audit.');
 }finally{if(reportDir){fs.mkdirSync(reportDir,{recursive:true});fs.writeFileSync(path.join(reportDir,'axe-findings.json'),JSON.stringify(findings,null,2));}await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
