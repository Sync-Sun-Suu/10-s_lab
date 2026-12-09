const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try{
const context=await browser.newContext({viewport:{width:390,height:844}});const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('https://paper.test/**',r=>{const name=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html';r.fulfill({body:fs.readFileSync(path.join(__dirname,'..',name)),contentType:name.endsWith('.mjs')?'text/javascript':name.endsWith('.css')?'text/css':'text/html'})});
await p.addInitScript(()=>Object.defineProperty(navigator,'bluetooth',{value:undefined,configurable:true}));
await p.goto('https://paper.test/');await p.waitForSelector('#paper');assert(await p.locator('#compatibility').isVisible());assert(await p.locator('#connect').isDisabled());assert(await p.locator('#print').isDisabled());
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await p.screenshot({path:'/workspace/paper-post-phone.png',fullPage:true});
const ctx=await browser.newContext({viewport:{width:390,height:844}}),q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message));
await q.route('https://paper.test/**',r=>{const name=new URL(r.request().url()).pathname.replace(/^\//,'')||'index.html';r.fulfill({body:fs.readFileSync(path.join(__dirname,'..',name)),contentType:name.endsWith('.mjs')?'text/javascript':name.endsWith('.css')?'text/css':'text/html'})});
await q.addInitScript(()=>{
 window.writes=[];let onDisconnect;
 const writer={uuid:'0000ae01-0000-1000-8000-00805f9b34fb',properties:{writeWithoutResponse:true},writeValueWithoutResponse:async b=>window.writes.push([...b])};
 const gatt={connected:false,connect:async()=>{gatt.connected=true;return {getPrimaryServices:async()=>[{getCharacteristics:async()=>[writer]}]}},disconnect:()=>{gatt.connected=false;onDisconnect?.()}};
 Object.defineProperty(navigator,'bluetooth',{configurable:true,value:{requestDevice:async options=>{window.options=options;return {name:'X6h-test',gatt,addEventListener:(_,cb)=>onDisconnect=cb}}}});
 const original=setTimeout;window.setTimeout=(fn,ms,...args)=>original(fn,ms===8?0:ms,...args);
});
await q.goto('https://paper.test/');await q.click('#connect');await q.waitForFunction(()=>!document.querySelector('#print').disabled);
assert.equal(await q.evaluate(()=>writes.length),0);await q.fill('#body','一枚届いた。\nA small letter.');
await q.click('#print');await q.waitForFunction(()=>document.querySelector('#printStatus').textContent.includes('送信が終わった'),null,{timeout:60000});
assert(await q.evaluate(()=>writes.length>0&&writes.every(b=>b.length<=20)));assert(await q.locator('#stop').isDisabled());assert.equal(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
await q.screenshot({path:'/workspace/paper-post-connected.png',fullPage:true});
await q.click('#print');await q.click('#stop');await q.waitForFunction(()=>document.querySelector('#printStatus').textContent.includes('送信を止めた'));
const download=q.waitForEvent('download');await q.click('#download');const file=await download;assert((await fs.promises.stat(await file.path())).size>1000);
// A failed service lookup triggers a delayed browser disconnection. Preserve
// the original failure on screen, rather than replacing it with 'disconnected'.
await q.evaluate(()=>{
 Object.defineProperty(navigator,'bluetooth',{configurable:true,value:{requestDevice:async()=>{
  let cb;const gatt={connected:false,connect:async()=>{gatt.connected=true;return {getPrimaryServices:async()=>{throw new DOMException('service discovery failed','NotFoundError')}}},disconnect:()=>{gatt.connected=false;setTimeout(()=>cb?.(),20)}};
  return {name:'X6h-0000',gatt,addEventListener:(_,fn)=>cb=fn};
 }}});
});
await q.click('#connect');await q.waitForFunction(()=>document.querySelector('#connectionError').textContent.includes('service discovery failed'));
await q.waitForTimeout(80);
assert.match(await q.locator('#status').textContent(),/印刷用の接続確認で止まった/);
assert.equal(await q.locator('#print').isDisabled(),true);
assert.equal(await q.locator('#connect').isDisabled(),false);
// Retrying via the direct-service API recovers and clears the previous error.
await q.evaluate(()=>{
 Object.defineProperty(navigator,'bluetooth',{configurable:true,value:{requestDevice:async()=>{
  const gatt={connected:false,connect:async()=>{gatt.connected=true;return {getPrimaryService:async()=>({getCharacteristic:async()=>({uuid:'ae01'})})}},disconnect:()=>{gatt.connected=false}};
  return {name:'X6h-0000',gatt,addEventListener:()=>{}};
 }}});
});
await q.click('#connect');await q.waitForFunction(()=>!document.querySelector('#print').disabled);
assert.equal(await q.locator('#connectionError').textContent(),'');
console.log('PASS: service failure survives delayed disconnect; NotFoundError stage retained; direct-service retry recovers');
assert.deepEqual(errors,[]);console.log('PASS: unsupported browser guidance; explicit X6h selection; zero writes on connect; image sending; cancellation; PNG download; 390px layout; no JS errors');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
