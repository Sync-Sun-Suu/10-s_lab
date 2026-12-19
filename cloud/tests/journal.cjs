// Offline regression test. No credentials, published gifts or remote endpoints.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8')
 .replace(/(<script id="builtinPiano"[^>]*>).*?(<\/script>)/s,'$1""$2');
const origin='https://studio.invalid';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const errors=[],assets=new Map();
  let state=null,version='none',offline=false,writes=0,hold;
  await ctx.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url()),p=url.pathname;
   if(url.origin!==origin)return route.abort();
   if(p==='/studio')return route.fulfill({contentType:'text/html',body:html});
   if(p==='/api/session')return route.fulfill({json:{role:'edit'}});
   if(req.method()==='PUT'&&offline)return route.abort();
   if(p.startsWith('/api/assets/')){
    if(req.method()==='PUT'){assets.set(p,req.postDataBuffer());return route.fulfill({json:{ok:true}})}
    return route.fulfill({body:assets.get(p),contentType:'image/jpeg'});
   }
   if(p==='/api/state'){
    if(req.method()==='GET')return route.fulfill({json:{state,version}});
    if(hold)await hold;
    if(req.headers()['if-match']!==version)return route.fulfill({status:409,json:{error:'Stale draft'}});
    state=req.postDataJSON().state;version='v'+(++writes);
    return route.fulfill({json:{version}});
   }
   return route.abort();
  });
  async function open(){
   const page=await ctx.newPage();page.setDefaultTimeout(8000);
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/studio');
   await page.waitForFunction(()=>document.getElementById('cloudBackup')!==null);
   await page.evaluate(()=>openStudio());
   return page;
  }
  async function download(page,selector){
   const event=page.waitForEvent('download');
   await page.locator(selector).first().click();
   return JSON.parse(fs.readFileSync(await (await event).path(),'utf8')).state;
  }
  const a=await open(),b=await open();
  await a.fill('#msg','latest letter');await a.click('#done');
  await a.waitForSelector('#studio',{state:'hidden'});
  assert.equal(state.note,'latest letter');
  await b.fill('#msg','second tab');await b.click('#done');
  await b.waitForFunction(()=>cloudConflict&&dirty);
  assert(await b.isVisible('#studio'));
  assert.equal((await download(b,'#cloudBackup')).note,'second tab');
  await a.evaluate(()=>openStudio());await a.fill('#sig','new signature');
  assert(await a.evaluate(()=>cloudFlush()));
  const c=await open();
  assert.equal(await c.inputValue('#msg'),'latest letter');
  assert.equal((await download(c,'#cloudCopies button')).note,'second tab');
  assert.equal(writes,2);
  console.log('PASS conflict, independent journals, latest online visible, manual recovery');
  offline=true;
  await c.setInputFiles('#pics',{name:'p.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')});
  await c.waitForFunction(()=>!working&&dirty&&d.photos.length===1);
  await c.click('#done');await c.waitForFunction(()=>$('saveState').textContent.includes('Not saved'));
  assert(await c.isVisible('#studio'));assert.equal(state.photos.length,0);
  assert.match((await download(c,'#cloudBackup')).photos[0].src,/^data:image/);
  offline=false;await c.evaluate(()=>window.dispatchEvent(new Event('online')));
  await c.waitForFunction(()=>!dirty&&$('saveState').textContent==='Saved online');
  assert.equal(state.photos.length,1);
  console.log('PASS failed photo, blocked Done, downloadable backup, reconnect');
  await c.evaluate(()=>putDraft({draftId:'sarv-cloud-pending-v1',base:'v0',state:{...d,note:'older legacy'}}));
  const d=await open();
  assert.equal(await d.inputValue('#msg'),'latest letter');
  assert.equal((await download(d,'#cloudCopies button')).note,'older legacy');
  assert.equal(writes,3);
  console.log('PASS legacy pending copy preserved without automatic replacement');
  let release;hold=new Promise(r=>release=r);
  const sending=d.waitForRequest(r=>r.url().endsWith('/api/state')&&r.method()==='PUT');
  await d.fill('#msg','sending');await d.evaluate(()=>{cloudFlush()});await sending;
  await d.fill('#msg','even newer');
  await d.waitForFunction(async()=>(await getDraft(cloudPendingKey))?.state.note==='even newer');
  release();hold=null;
  await d.waitForFunction(()=>!dirty);
  assert.equal(state.note,'even newer');
  assert.equal(await d.evaluate(()=>getDraft(cloudPendingKey)),undefined);
  assert.equal(await d.evaluate(async()=>(await cloudFindCopies()).length),2);
  assert.deepEqual(errors,[]);
  console.log('PASS new edits during slow upload, only own journal cleared');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
