// Initialize only an empty production draft with the approved content, then read it back.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const keys=JSON.parse(fs.readFileSync(process.env.SARV_KEYS_FILE));
const origin=process.env.SARV_PRODUCTION_ORIGIN;if(!origin)throw Error('Set the confirmed production origin');
const wait=p=>p.waitForFunction(()=>typeof ready!=='undefined'&&ready,null,{timeout:60000});
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox',...(process.env.SARV_PROXY_CA_SPKI?['--ignore-certificate-errors-spki-list='+process.env.SARV_PROXY_CA_SPKI]:[])],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});
 try{
  const a=await browser.newContext({viewport:{width:744,height:1000},reducedMotion:'reduce'}),p=await a.newPage();
  await p.goto(origin+'/studio#key='+keys.edit);await wait(p);
  const before=await p.evaluate(async()=>await(await fetch('/api/state')).json());
  if(!before.state){await p.click('#editbtn');await p.click('#cloudRetry');await p.waitForFunction(()=>!dirty&&$('saveState').textContent==='Saved online',null,{timeout:120000});}
  const saved=await p.evaluate(()=>structuredClone(d));
  const b=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),q=await b.newPage();
  await q.goto(origin+'/studio#key='+keys.edit);await wait(q);assert.deepEqual(await q.evaluate(()=>structuredClone(d)),saved);
  await q.screenshot({path:'/workspace/sarv-production-phone.png'});
  await p.screenshot({path:'/workspace/sarv-production-tablet.png'});
  const report={time:new Date().toISOString(),origin,initialSave:!before.state,independentBrowserExactRestore:true,approvedSourceSha256:crypto.createHash('sha256').update(fs.readFileSync('axiom-birthday.html')).digest('hex'),appSha256:crypto.createHash('sha256').update(fs.readFileSync('cloud/dist/index.html')).digest('hex')};
  fs.writeFileSync('/workspace/sarv-production-verification.json',JSON.stringify(report,null,2)+'\n');console.log('PASS: production saved and restored exactly in independent browser');
 }finally{await browser.close()}
})().catch(error=>{let message=error.stack||String(error);for(const value of Object.values(keys))message=message.replaceAll(value,'[private-key]');console.error(message);process.exit(1)});
