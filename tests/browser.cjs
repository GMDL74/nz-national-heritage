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
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url());});
  for(const p of pages){
   assert.equal((await page.goto(base+p)).status(),200,p);
   assert.equal(await page.locator('h1').count(),1,p+' H1 count');
   assert.equal(await page.locator('.mobile-menu').count(),1,p+' mobile menu');assert.equal(await page.locator('.site-footer .footer-group').count(),3,p+' unified footer');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false,p+' overflow at 320px');
  }
  await page.goto(base+'index.html');await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('href')),'#main','skip link first focus');
  await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.id),'main','skip link moves focus');
  await page.locator('.menu-toggle').click();assert.equal(await page.locator('.mobile-menu').evaluate(el=>el.open),true);assert.ok(await page.locator('#primary-navigation').isVisible());await page.keyboard.press('Escape');assert.equal(await page.locator('.mobile-menu').evaluate(el=>el.open),false);assert.equal(await page.locator('#primary-navigation').isVisible(),false);assert.equal(await page.locator('.pathway').count(),5);
  await page.locator('input[name=q]').fill(first.title);await page.locator('form[role=search] button').click();
  await page.waitForURL(/search\.html\?q=/);
  await page.waitForFunction(()=>document.querySelector('#results article')&&document.querySelector('#results').getAttribute('aria-busy')==='false');
  assert.ok((await page.locator('#results').innerText()).includes(first.title),'homepage search result');
  await page.locator('#q').fill(first.id);
  await page.waitForFunction(()=>document.querySelector('#count').textContent.includes('1 of'));
  await page.locator('#results article a').first().click();await page.waitForURL('**/'+record);
  assert.ok((await page.locator('#record-citation').innerText()).includes(first.id));
  await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(base).origin});
  await page.locator('#copy-citation').click();
  await page.waitForFunction(()=>document.querySelector('#copy-status').textContent==='Citation copied.');
  assert.ok((await page.evaluate(()=>navigator.clipboard.readText())).includes(first.id));
  await page.goto(base+'search.html?collection=gallantry&type=award-profile');
  await page.waitForFunction(()=>document.querySelector('#results article')&&document.querySelector('#results').getAttribute('aria-busy')==='false');
  assert.equal(await page.locator('#collection').inputValue(),'gallantry');
  assert.equal(await page.locator('#type').inputValue(),'award-profile');
  const expectedAwards=rows.filter(r=>r.collection==='gallantry'&&r.record_type==='award-profile');
  assert.equal(await page.locator('#results article').count(),Math.min(25,expectedAwards.length));
  for(let displayed=25;displayed<expectedAwards.length;displayed+=25){assert.ok(await page.locator('#more').isVisible());await page.locator('#more').click();assert.equal(await page.locator('#results article').count(),Math.min(displayed+25,expectedAwards.length));}
  assert.equal(await page.locator('#more').isVisible(),false);
  const awardLinks=await page.locator('#results article a').evaluateAll(links=>links.map(a=>new URL(a.href).pathname.split('/').pop()));
  assert.equal(new Set(awardLinks).size,expectedAwards.length);
  await page.locator('#clear').click();
  await page.waitForFunction(()=>document.querySelector('#results').getAttribute('aria-busy')==='false');
  assert.equal(await page.locator('#results article').count(),Math.min(25,rows.length));
  await page.setViewportSize({width:320,height:800});await page.goto(base+'visual-archive.html');assert.equal(await page.locator('.editorial-gallery img').count(),9);for(const im of await page.locator('.editorial-gallery img').all()){await im.scrollIntoViewIfNeeded();await im.evaluate(el=>el.decode());assert.ok(await im.evaluate(el=>el.naturalWidth>0&&el.naturalHeight>0&&el.currentSrc.endsWith('.webp')));}await page.setViewportSize({width:1440,height:900});await page.reload();for(const im of await page.locator('.editorial-gallery img').all()){await im.scrollIntoViewIfNeeded();await im.evaluate(el=>el.decode());assert.ok(await im.evaluate(el=>el.currentSrc.endsWith('.jpg')&&el.naturalWidth===Number(el.getAttribute('width'))&&el.naturalHeight===Number(el.getAttribute('height'))));}await page.setViewportSize({width:320,height:800});await page.goto(base+'index.html');assert.equal(await page.locator('.editorial-hero img').count(),1);assert.equal(await page.locator('.editorial-card img').count(),4);assert.equal(await page.locator('.archive-metrics .metric').count(),2);assert.equal(await page.locator('.home-footer .footer-group').count(),3);assert.equal(await page.locator('.editorial-hero img').getAttribute('src')===await page.locator('.editorial-card img').nth(2).getAttribute('src'),false,'distinct hero and Lost Voices images');await page.goto(base+'collections/lifesaving.html');assert.equal(await page.locator('.editorial-banner img').count(),1);await page.goto(base+'collections/oral-history.html');assert.equal(await page.locator('.source-feature').count(),2);await page.goto(base+'collections/record-restoration.html');assert.equal(await page.locator('.source-feature').count(),1);await page.goto(base+'visual-archive.html');assert.equal(await page.locator('.visual-index li').count(),9);assert.equal(await page.locator('.inspect-image').count(),9);await page.locator('.inspect-image').first().click();assert.ok(await page.locator('#archive-viewer').isVisible());await page.locator('.viewer-image').evaluate(el=>el.decode());assert.ok(await page.locator('.viewer-caption a').count()>0);await page.locator('.viewer-tools button').nth(2).click();assert.equal(await page.locator('.viewer-tools button').nth(2).getAttribute('aria-pressed'),'true');await page.locator('.viewer-tools button').nth(1).click();assert.equal(await page.locator('.viewer-status').innerText(),'Image 2 of 9');assert.equal(await page.locator('.viewer-tools button').nth(2).getAttribute('aria-pressed'),'false');await page.keyboard.press('Escape');assert.equal(await page.locator('#archive-viewer').isVisible(),false);assert.ok(await page.locator('.inspect-image').first().evaluate(el=>document.activeElement===el));await page.locator('.visual-index a[href="#visual-mount-lifesaving-2008"]').click();assert.equal(await page.evaluate(()=>location.hash),'#visual-mount-lifesaving-2008');assert.ok(await page.locator('#visual-mount-lifesaving-2008').isVisible());await page.goto(base+'maps.html');assert.equal(await page.locator('.photo-grid img').count(),2);for(const im of await page.locator('.photo-grid img').all()){await im.scrollIntoViewIfNeeded();await im.evaluate(el=>el.decode());assert.ok(await im.evaluate(el=>el.naturalWidth===Number(el.getAttribute('width'))&&el.naturalHeight===Number(el.getAttribute('height'))));}assert.equal(await page.locator('.polar-grid a').count(),2);await page.locator('.polar-grid a').first().click();assert.equal(await page.evaluate(()=>location.hash),'#place-scott-base');assert.ok(await page.locator('#place-scott-base').isVisible());await page.locator('#place-query').fill('Campbell Island');assert.equal(await page.locator('[data-filter-list] article:visible').count(),1);await page.locator('#place-query').fill('Scott Base');assert.ok(await page.locator('#place-scott-base').isVisible());assert.ok(await page.locator('#place-ross-ice-shelf').isVisible());
  await page.goto(base+'relationships.html');await page.locator('#connection-kind').selectOption('shared-source');assert.ok(await page.locator('[data-evidence-group="shared-source"]:visible').count()>0);assert.equal(await page.locator('[data-evidence-group="shared-place-mention"]:visible').count(),0);
  await page.goto(base+'exhibitions.html');const roomCount=json('data/collections.json').filter(c=>rows.some(r=>r.collection===c.id)).length;assert.equal(await page.locator('.room-index a').count(),roomCount);assert.equal(await page.locator('.reading-room').count(),roomCount);assert.equal(await page.locator('.reading-room article.feature-record').count(),rows.length);assert.ok(await page.locator('.room-photo img').count()>0);await page.locator('.room-index a').first().click();assert.equal(await page.evaluate(()=>location.hash),'#exhibit-lost-voices');const firstMore=page.locator('.room-more').first();assert.equal(await firstMore.evaluate(el=>el.open),false);await firstMore.locator('summary').click();assert.equal(await firstMore.evaluate(el=>el.open),true);assert.ok(await firstMore.locator('article').first().isVisible());await firstMore.locator('summary').click();
  await page.goto(base+'people.html');const profiles=rows.filter(r=>r.record_type==='award-profile');assert.equal(await page.locator('.people-grid article').count(),profiles.length);await page.locator('#people-query').fill('Hardham');assert.equal(await page.locator('.people-grid article:visible').count(),1);await page.locator('#people-query').fill('');await page.locator('#people-kind').selectOption('gallantry');assert.equal(await page.locator('.people-grid article:visible').count(),profiles.filter(r=>r.collection==='gallantry').length);await page.locator('#people-kind').selectOption('');assert.equal(await page.locator('.people-grid article:visible').count(),profiles.length);assert.equal(await page.locator('.people-portrait img').count(),1);await page.locator('.people-portrait img').evaluate(el=>el.decode());
  await page.goto(base+'timelines.html');assert.equal(await page.locator('.timeline-list li').count(),rows.length);await page.locator('.decade-grid a').first().click();assert.ok((await page.evaluate(()=>location.hash)).startsWith('#timeline-'));await page.locator('#timeline-collection').selectOption('gallantry');assert.equal(await page.locator('.timeline-list li:visible').count(),rows.filter(r=>r.collection==='gallantry').length);await page.locator('#timeline-reset').click();await page.locator('#timeline-query').fill('Hardham');assert.ok(await page.locator('.timeline-list li:visible').count()>0);await page.locator('#timeline-reset').click();const sample=rows.find(r=>/^\d{4}–\d{4}$/.test(r.date));if(sample){const endYear=sample.date.slice(-4);await page.locator('#timeline-from').fill(endYear);await page.locator('#timeline-to').fill(endYear);assert.ok(await page.locator('#timeline-'+json('data/record-paths.json')[sample.id]).isVisible());}await page.locator('#timeline-reset').click();const dateType=rows[0].date_type;await page.locator('#timeline-type').selectOption(dateType);assert.equal(await page.locator('.timeline-list li:visible').count(),rows.filter(r=>r.date_type===dateType).length);await page.locator('#timeline-reset').click();assert.equal(await page.locator('.timeline-list li:visible').count(),rows.length);
  await page.goto(base+'maps.html');const reviewedPlaces=json('data/places.json'),plotted=reviewedPlaces.filter(p=>p.coordinate).length;assert.equal(await page.locator('.geo-index a').count(),reviewedPlaces.length);assert.equal(await page.locator('.geo-cards article').count(),reviewedPlaces.length);await page.locator('#place-coordinate-status').selectOption('plotted');assert.equal(await page.locator('.geo-cards article:visible').count(),plotted);await page.locator('#place-coordinate-status').selectOption('unplotted');assert.equal(await page.locator('.geo-cards article:visible').count(),reviewedPlaces.length-plotted);await page.locator('.geo-index a[href="#place-scott-base"]').click();assert.ok(await page.locator('#place-scott-base').isVisible());assert.equal(await page.locator('#place-coordinate-status').inputValue(),'');assert.equal(await page.locator('.geo-cards article:visible').count(),reviewedPlaces.length);
  assert.deepEqual(errors,[],'uncaught page errors');
  for(const width of [320,768,1440]){
   await page.setViewportSize({width,height:900});
   for(const p of ['index.html','search.html','collections.html','exhibitions.html','people.html','timelines.html','maps.html',record]){
    await page.goto(base+p);
    if(p==='search.html')await page.waitForFunction(()=>document.querySelector('#results article'));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1),false,p+' overflow at '+width);
    if(reportDir){fs.mkdirSync(reportDir,{recursive:true});await page.screenshot({path:path.join(reportDir,p.replaceAll('/','-')+'-'+width+'.png'),fullPage:true});}
   }
  }
  await ctx.close();
  const nojs=await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:900}}),np=await nojs.newPage();
  await np.goto(base+'search.html');await np.locator('.search-fallback summary').click();
  assert.equal(await np.locator('.search-fallback a:visible').count(),rows.length);
  await np.goto(base+record);assert.ok((await np.locator('main').innerText()).includes(first.id));
  await np.goto(base+'visual-archive.html');assert.equal(await np.locator('.inspect-image').count(),0);assert.ok(await np.locator('.editorial-gallery figure > a').first().isVisible());await np.locator('.menu-toggle').click();assert.ok(await np.locator('#primary-navigation').isVisible());await np.goto(base+record);await np.locator('.menu-toggle').click();assert.ok(await np.locator('#primary-navigation').isVisible());assert.equal(await np.locator('.site-footer .footer-group').count(),3);await np.goto(base+'exhibitions.html');await np.locator('.room-more summary').first().click();assert.ok(await np.locator('.room-more article').first().isVisible());await np.goto(base+'people.html');assert.equal(await np.locator('.people-grid article:visible').count(),rows.filter(r=>r.record_type==='award-profile').length);assert.equal(await np.locator('.people-controls').isVisible(),false);await np.goto(base+'timelines.html');assert.equal(await np.locator('.timeline-list li:visible').count(),rows.length);assert.equal(await np.locator('.chronology-controls').isVisible(),false);assert.ok(await np.locator('.decade-grid a').first().isVisible());await np.goto(base+'maps.html');assert.equal(await np.locator('.geo-cards article:visible').count(),json('data/places.json').length);assert.ok(await np.locator('.geo-index a').first().isVisible());await nojs.close();
  console.log('PASS: Chromium search, keyboard skip link, citation copying, navigation, no-JS fallback and responsive widths 320/768/1440. All '+pages.length+' public pages checked at 320px.');
  const audit=await browser.newContext({bypassCSP:true,viewport:{width:1280,height:900}}),ap=await audit.newPage(),blockers=[];
  for(const p of pages){
   await ap.goto(base+p);if(p==='search.html')await ap.waitForFunction(()=>document.querySelector('#results article'));
   await ap.evaluate(axe.source);
   const report=await ap.evaluate(async()=>await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}));
   const severe=report.violations.filter(v=>['critical','serious'].includes(v.impact));
   console.log('AXE '+p+': '+report.violations.length+' violations; '+severe.length+' serious/critical');
   for(const v of report.violations){console.log('  '+v.id+' '+v.impact+' '+v.nodes.map(n=>n.target.join(' ')).join('; '));findings.push({page:p,id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)});}
   for(const v of severe)blockers.push(p+': '+v.id);
  }
  await audit.close();assert.deepEqual(blockers,[],'serious or critical accessibility findings');
  console.log('PASS: no serious/critical axe findings on '+pages.length+' pages; not a manual WCAG conformance audit.');
 }finally{if(reportDir){fs.mkdirSync(reportDir,{recursive:true});fs.writeFileSync(path.join(reportDir,'axe-findings.json'),JSON.stringify(findings,null,2));}await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
