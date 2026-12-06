const {chromium}=require('playwright');const fs=require('node:fs');const assert=require('node:assert/strict');
const keys=JSON.parse(fs.readFileSync(process.env.SARV_KEYS_FILE||'/workspace/.credentials/sarv-birthday.json'));
const origin=process.env.SARV_TEST_ORIGIN;
if(!origin)throw Error('Set SARV_TEST_ORIGIN to the dedicated verification worker');
const wait=async p=>p.waitForFunction(()=>typeof ready!=='undefined'&&ready,{},{timeout:60000});
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox',...(process.env.SARV_PROXY_CA_SPKI?['--ignore-certificate-errors-spki-list='+process.env.SARV_PROXY_CA_SPKI]:[])],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});
 try{
 const a=await browser.newContext({viewport:{width:744,height:1000},reducedMotion:'reduce'});const p=await a.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(60000);p.on('response',r=>{if(r.url().includes('/api/')&&r.status()>=400)r.text().then(t=>console.log('API error',new URL(r.url()).pathname,r.status(),t)).catch(()=>{})});
 await p.goto(origin+'/studio#key='+keys.test_edit);await wait(p);
 await p.click('#editbtn');await p.fill('#msg','Birthday cloud verification — keep this letter.');
 await p.fill('#name','First private song');await p.fill('#link','https://youtu.be/1-Dk_ZJhvWk');
 const buffer=Buffer.alloc(16044);buffer.write('RIFF');buffer.writeUInt32LE(buffer.length-8,4);buffer.write('WAVEfmt ',8);buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);buffer.writeUInt32LE(8000,24);buffer.writeUInt32LE(16000,28);buffer.writeUInt16LE(2,32);buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(buffer.length-44,40);
 await p.setInputFiles('#af',{name:'verification.wav',mimeType:'audio/wav',buffer});
 await p.waitForFunction(()=>!working);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1kAAAAASUVORK5CYII=','base64');
 await p.setInputFiles('#pics',{name:'verification.png',mimeType:'image/png',buffer:png});await p.waitForFunction(()=>!working);
 await p.selectOption('#pick','1');await p.fill('#name','Second independent song');await p.fill('#link','https://youtu.be/dQw4w9WgXcQ');
 await p.click('#cloudRetry');await p.waitForFunction(()=>!dirty&&$('saveState').textContent==='Saved online').catch(async error=>{console.log('Save debug',await p.evaluate(()=>({dirty,status:$('saveState').textContent,conflict:cloudConflict,revision,savedRevision})));throw error});
 const saved=await p.evaluate(()=>({note:d.note,tracks:d.tracks.slice(0,2),photos:d.photos}));assert.equal(saved.photos.length>=1,true);
 await p.locator('#cloudTools').scrollIntoViewIfNeeded();await p.screenshot({path:'/workspace/sarv-cloud-save-tablet.png'});
 const b=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});const q=await b.newPage();await q.goto(origin+'/studio#key='+keys.test_edit);await wait(q);
 assert.deepEqual(await q.evaluate(()=>({note:d.note,tracks:d.tracks.slice(0,2),photos:d.photos})),saved);
 await q.click('#editbtn');await q.selectOption('#pick','0');await q.fill('#name','From second browser');await q.click('#cloudRetry');await q.waitForFunction(()=>!dirty);
 await p.fill('#name','Old browser preserves this work');await p.click('#cloudRetry');await p.waitForFunction(()=>cloudConflict);
 assert.equal(await p.evaluate(()=>d.tracks[1].title),'Old browser preserves this work');
 await q.reload();await wait(q);assert.equal(await q.evaluate(()=>d.tracks[0].title),'From second browser');
 // Offline edits are stored locally and retried when connectivity returns.
 await q.click('#editbtn');await b.setOffline(true);await q.fill('#msg','Offline text survives reconnect');await q.click('#cloudRetry');
 await q.waitForFunction(async()=>!!(await getDraft(cloudPendingKey))?.state?.note.includes('Offline text'));
 await b.setOffline(false);await q.click('#cloudRetry');await q.waitForFunction(()=>!dirty);
 await q.reload();await wait(q);assert.equal(await q.evaluate(()=>d.note),'Offline text survives reconnect');
 // Publish a frozen, read-only gift, then keep working privately.
 await q.click('#editbtn');await q.click('#cloudPublish');await q.waitForSelector('#cloudGiftLink:not([hidden])');
 const giftUrl=await q.locator('#cloudGiftLink a').getAttribute('href');const viewer=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});const g=await viewer.newPage();await g.goto(giftUrl);await wait(g);
 assert.equal(await g.evaluate(()=>d.gift),true);assert.equal(await g.locator('#editbtn').isVisible(),false);
 assert.equal(await g.evaluate(async()=>{const r=await fetch('/api/state',{method:'PUT',headers:{'Content-Type':'application/json','If-Match':'none'},body:'{}'});return r.status}),403);
 await q.fill('#msg','New private draft after publishing');await q.click('#cloudRetry');await q.waitForFunction(()=>!dirty);
 await g.reload();await wait(g);assert.equal(await g.evaluate(()=>d.note),'Offline text survives reconnect');
 // Restore an earlier saved version through the actual studio controls.
 await q.click('#cloudVersions');await q.locator('#cloudHistory button').last().click();await q.click('#applyTransfer');await q.waitForFunction(()=>!working&&!dirty);
 assert.equal(await q.evaluate(()=>d.note),saved.note);
 // Standalone exports must contain media and must never call the cloud API.
 const html=await q.evaluate(async()=>await makeFile(false).text());assert(!html.includes('<meta name="sarv-cloud"'));
 const c=await browser.newContext({reducedMotion:'reduce'});const x=await c.newPage();const calls=[];await x.route('**/api/**',r=>{calls.push(r.request().url());return r.abort()});await x.route('https://portable.test/copy.html',r=>r.fulfill({body:html,contentType:'text/html'}));await x.goto('https://portable.test/copy.html');await wait(x);assert.equal(await x.evaluate(()=>cloudEnabled),false);assert.equal(await x.evaluate(()=>d.note),saved.note);assert.equal(calls.length,0);
 await q.locator('#cloudTools').scrollIntoViewIfNeeded();await q.screenshot({path:'/workspace/sarv-cloud-save-phone.png'});
 assert.deepEqual(errors,[]);
 fs.writeFileSync('/workspace/sarv-cloud-verification.json',JSON.stringify({time:new Date().toISOString(),origin,result:'pass',checks:['real file upload','reload','independent browser restore','stale device conflict','offline retry','immutable gift','viewer cannot write','version restore','portable offline HTML','phone and tablet']},null,2));console.log('PASS: uploads, independent browsers, conflict protection, offline retry, gift permissions, version restore, standalone export.');
 }finally{await browser.close()}
})().catch(error=>{let msg=error.stack||String(error);for(const v of Object.values(keys))msg=msg.replaceAll(v,'[private-key]');console.error(msg);process.exit(1)});
