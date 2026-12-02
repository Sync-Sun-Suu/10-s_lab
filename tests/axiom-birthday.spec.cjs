// Run with AXIOM_TEST_URL pointing at a static server and AXIOM_TEST_AUDIO at a short local WAV.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--autoplay-policy=user-gesture-required']});
 const ctx=await browser.newContext({viewport:{width:390,height:844}}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const url=process.env.AXIOM_TEST_URL||'http://127.0.0.1:3000/axiom-birthday.html';
 const fixtureDir=fs.mkdtempSync(path.join(os.tmpdir(),'axiom-audio-'));
 const audio=process.env.AXIOM_TEST_AUDIO||path.join(fixtureDir,'tone.wav');
 if(!process.env.AXIOM_TEST_AUDIO){
  const n=8000*5,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(800*Math.sin(2*Math.PI*330*i/8000)),44+i*2);fs.writeFileSync(audio,b);
 }
 await page.goto(url);await page.waitForFunction(()=>typeof ready!=='undefined'&&ready);
 assert(await page.evaluate(()=>d.opening.audio.startsWith('data:audio/mpeg;base64,')&&d.opening.filename==='star born.mp3'));
 assert(await page.evaluate(()=>d.opening.lyrics.includes('[Outro]')));
 // Browser drafts from the previous version survive and receive a separate pre-migration snapshot.
 await page.evaluate(async()=>{const old=structuredClone(d);old.opening.version=3;delete old.opening.pianoInitialized;old.note='Kept personal letter';old.tracks[4].title='Kept track';old.photos=[{src:'data:image/png;base64,iVBORw0KGgo=',cap:'Kept caption'}];await putDraft(old)});
 await page.reload();await page.waitForFunction(()=>ready);
 assert.equal(await page.evaluate(()=>d.note),'Kept personal letter');
 assert.equal(await page.evaluate(async()=>(await getDraft(d.draftId+':before-sumie-20261202')).tracks[4].title),'Kept track');
 assert.equal(await page.evaluate(()=>d.photos[0].cap),'Kept caption');
 await page.evaluate(()=>{d.note=moonDefaults.letter;d.photos=[];renderMoon();gallery()});
 // Tab switching while the envelope is opening must not leave a latent dialog or audio.
 await page.click('#openMoon');await page.click('#label-music');await page.waitForTimeout(1400);
 assert(await page.evaluate(()=>!moonOpened&&!$('letterDialog').open&&$('moonAudio').paused));
 await page.click('#label-letter');await page.click('#openMoon');await page.waitForTimeout(3100);
 assert(await page.evaluate(()=>$('letterDialog').open&&!$('moonAudio').paused));
 await page.locator('#letterCloseBottom').scrollIntoViewIfNeeded();await page.click('#letterCloseBottom');await page.waitForTimeout(1200);
 assert(await page.evaluate(()=>!$('letterDialog').open&&$('moonAudio').paused&&$('moonAudio').currentTime===0));
 // The new song slot never changes the embedded piano.
 const piano=await page.evaluate(()=>d.opening.audio);
 await page.setInputFiles('#vocalFile',audio);await page.waitForFunction(()=>!working&&!!d.opening.songAudio);
 assert.equal(await page.evaluate(()=>d.opening.audio),piano);
 await page.click('#vocalPlay');await page.waitForTimeout(300);
 assert(await page.evaluate(()=>!$('vocalAudio').paused&&$('moonAudio').paused));
 await page.click('#vocalPlay');assert(await page.evaluate(()=>$('vocalAudio').paused));
 await page.click('#vocalPlay');await page.click('#label-music');
 assert(await page.evaluate(()=>$('vocalAudio').paused&&$('moonAudio').paused));
 await page.click('#editbtn');await page.setInputFiles('#af',audio);await page.waitForFunction(()=>!working&&!!d.tracks[0].audio);await page.click('#done');
 await page.click('#discPlay');await page.waitForTimeout(300);assert(await page.evaluate(()=>$('song').currentTime>0));
 await page.click('#discPlay');assert(await page.evaluate(()=>$('song').paused));
 await page.click('#discPlay');await page.click('#label-album');assert(await page.evaluate(()=>$('song').paused&&active===-1&&$('playerPanel').hidden));
 const transfer=await page.evaluate(()=>{const n=decodeStudioTransfer(studioTransferText(d));return {piano:n.opening.audio===d.opening.audio,vocal:n.opening.songAudio===d.opening.songAudio,track:n.tracks[0].audio===d.tracks[0].audio}});
 assert.deepEqual(transfer,{piano:true,vocal:true,track:true});
 // Saved portable gifts work without loading a browser's editable draft.
 const exported=await page.evaluate(async()=>await makeFile(true).text());
 await page.route('**/qa-gift.html',r=>r.fulfill({status:200,contentType:'text/html',body:exported}));
 await page.goto(new URL('qa-gift.html',url).href);await page.waitForFunction(()=>ready);
 assert(await page.evaluate(()=>d.gift&&d.opening.audio.length>1000000&&d.opening.songAudio.length>100&&$('vocalUploadLabel').hidden));
 await page.click('#openMoon');await page.waitForTimeout(3000);await page.keyboard.press('Escape');await page.waitForTimeout(1200);assert(await page.evaluate(()=>!$('letterDialog').open));
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:900});
  for(const tab of ['letter','music','album']){
   await page.click('#label-'+tab);
   assert(await page.evaluate(()=>getComputedStyle(document.querySelector('.moonBackdrop')).display==='block'));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${width}/${tab} overflow`);
  }
 }
 await ctx.close();
 const reduced=await browser.newContext({reducedMotion:'reduce',viewport:{width:390,height:844}}),rp=await reduced.newPage();
 await rp.goto(url);await rp.waitForFunction(()=>ready);await rp.click('#openMoon');await rp.waitForFunction(()=>$('letterDialog').open);await rp.keyboard.press('Escape');await rp.waitForFunction(()=>!$('letterDialog').open);
 assert.deepEqual(errors,[]);await browser.close();fs.rmSync(fixtureDir,{recursive:true,force:true});console.log('PASS: migration backup, opening/closing, rapid navigation, three playback boundaries, independent uploads, JSON + portable gift, 4 viewport widths, reduced motion.');
})().catch(e=>{console.error(e);process.exit(1)});
