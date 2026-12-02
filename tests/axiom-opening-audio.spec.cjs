// Opening audio, repeated reading, and the animation/audio completion race.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url=process.env.AXIOM_TEST_URL||'http://127.0.0.1:3000/axiom-birthday.html';
const browserOptions={executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true};
const textSelectors='.wrap>.top,.wrap>.nav,#moonOutro,.moonContinue,.wrap>footer,#moonInvitation,#moonStudioButton';
async function audible(page){
 await page.waitForFunction(()=>!$('moonAudio').paused&&!$('moonAudio').muted&&$('moonAudio').volume>.9&&$('moonAudio').currentTime>0);
 const time=await page.evaluate(()=>$('moonAudio').currentTime);await page.waitForTimeout(250);
 assert(await page.evaluate(t=>$('moonAudio').currentTime>t,time),'Audio must advance at audible volume');
}
(async()=>{
 const browser=await chromium.launch({...browserOptions,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 try{
  const page=await browser.newPage({viewport:{width:744,height:844}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  if(process.env.AXIOM_HTML)await page.route(url,r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(process.env.AXIOM_HTML,'utf8')}));
  await page.goto(url);await page.waitForFunction(()=>ready);await audible(page);
  assert(await page.evaluate(()=>!$('moonPlay')),'Entry autoplay does not require a public play button');
  for(let cycle=0;cycle<3;cycle++){
   await page.click('#openMoon');await audible(page);await page.waitForFunction(()=>$('letterDialog').open);
   await page.waitForFunction(()=>Number(getComputedStyle($('letterDialog')).opacity)===1&&!$('letterDialog').getAnimations().some(a=>a.playState==='running'));
   await page.locator('#letterCloseBottom').scrollIntoViewIfNeeded();await page.click('#letterCloseBottom');
   await page.waitForTimeout(cycle===0?150:500);
   if(cycle===0){
    // The visual animation may settle before the final audio RAF is delivered.
    await page.evaluate(()=>letterAnimation.finish());
   }else{
    assert(await page.evaluate(()=>Number(getComputedStyle($('moonHero')).opacity)<.01),'The envelope must wait while the letter contents fade');
    await page.waitForTimeout(1900);
    assert(await page.evaluate(()=>[...$('moonLetter').children].every(n=>Number(getComputedStyle(n).opacity)===0)),'Letter words and photos must be gone before the envelope returns');
    assert(await page.evaluate(s=>[...document.querySelectorAll(s)].every(n=>Number(getComputedStyle(n).opacity)===0),textSelectors),'Page text must stay hidden throughout the paper fade-out');
    if(cycle===1&&process.env.AXIOM_CAPTURE_DIR)await page.screenshot({path:process.env.AXIOM_CAPTURE_DIR+'/close-midpoint.png'});
   }
   await page.waitForFunction(()=>!$('letterDialog').open);await page.waitForTimeout(300);
   assert(await page.evaluate(s=>[...document.querySelectorAll(s)].every(n=>Number(getComputedStyle(n).opacity)===0),textSelectors),'Keep navigation and invitation hidden while the lid folds');
   assert(await page.evaluate(()=>$('moonAudio').paused&&$('moonAudio').volume===1&&$('moonAudio').currentTime===0),'Closing must cancel pending volume writes and restore audible volume');
   await page.waitForFunction(()=>!letterClosing);await page.waitForTimeout(100);
   assert(await page.evaluate(()=>$('moonAudio').paused),'Closing must not restart the piano');
  }
  await page.click('#openMoon');await audible(page);
  await page.click('#label-music');assert(await page.evaluate(()=>$('moonAudio').paused));
  await page.click('#label-letter');await audible(page);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
 const blocked=await chromium.launch({...browserOptions,args:['--no-sandbox','--autoplay-policy=document-user-activation-required','--disable-features=PreloadMediaEngagementData,MediaEngagementBypassAutoplayPolicies']});
 try{
  const page=await blocked.newPage({viewport:{width:390,height:844}});
  await page.goto(url);await page.waitForFunction(()=>ready&&openingAutostartPending);
  assert(await page.evaluate(()=>$('moonAudio').paused&&!$('moonPlay')));
  await page.click('#moonInvitation');await audible(page);
  assert(await page.evaluate(()=>!moonOpened),'The first ordinary tap can start blocked audio without opening the card');
  await page.click('#openMoon');await audible(page);
 }finally{await blocked.close()}
 console.log('PASS: entry autoplay allowed/blocked, first-tap retry, three open/close cycles, audible volume + advancing playback, late audio-frame cancellation, no text overlap while closing, Letter boundary.');
})().catch(e=>{console.error(e);process.exit(1)});
