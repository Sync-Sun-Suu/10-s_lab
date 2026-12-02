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
  const n=8000*30,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(800*Math.sin(2*Math.PI*330*i/8000)),44+i*2);fs.writeFileSync(audio,b);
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
 await page.click('#openMoon');await page.click('#label-music');await page.waitForTimeout(5000);
 assert(await page.evaluate(()=>!moonOpened&&!$('letterDialog').open&&$('moonAudio').paused));
 await page.click('#label-letter');await page.click('#openMoon');await page.waitForTimeout(4000);assert(await page.evaluate(()=>!$('letterDialog').open));await page.waitForFunction(()=>$('letterDialog').open);
 assert(await page.evaluate(()=>{const cover=$('envelopeBody').querySelector('.moonCardCover'),matrix=new DOMMatrixReadOnly(getComputedStyle(cover).transform);return Math.abs(matrix.m22+1)<.001&&Math.abs(matrix.m23)<.001}),'The cover must be fully open before the paper fades in');
 const atStart=await page.locator('#letterDialog').boundingBox();await page.waitForTimeout(1800);const duringFade=await page.locator('#letterDialog').boundingBox();assert.deepEqual(atStart,duringFade,'The letter must fade without flying or scaling');assert(await page.evaluate(()=>{const o=Number(getComputedStyle($('letterDialog')).opacity);return o>0&&o<1&&Math.abs(o+Number(getComputedStyle($('moonHero')).opacity)-1)<.08}),'Paper and envelope must crossfade without a blank interval');await page.waitForTimeout(3200);
 assert(await page.evaluate(()=>$('letterDialog').open&&!$('moonAudio').paused));
 await page.locator('#letterCloseBottom').scrollIntoViewIfNeeded();await page.click('#letterCloseBottom');await page.waitForTimeout(1800);
 assert(await page.evaluate(()=>{const paper=Number(getComputedStyle($('letterDialog')).opacity),hero=Number(getComputedStyle($('moonHero')).opacity);return paper>0&&paper<1&&hero>0&&hero<1&&Math.abs(paper+hero-1)<.08}),'Closing must reveal the envelope progressively');
 await page.waitForTimeout(3200);
 assert(await page.evaluate(()=>!$('letterDialog').open&&$('moonAudio').paused&&$('moonAudio').currentTime===0));
 assert(await page.evaluate(()=>letterClosing&&$('openMoon').getAttribute('aria-busy')==='true'));
 await page.evaluate(()=>$('openMoon').click());assert(await page.evaluate(()=>!moonOpened),'Do not reopen halfway through the closing hinge');
 assert(await page.evaluate(()=>getComputedStyle($('envelopeBody')).outlineStyle==='none'&&getComputedStyle($('openMoon')).outlineStyle==='none'),'No extra outline after pointer close');
 // The new song slot never changes the embedded piano.
 const piano=await page.evaluate(()=>d.opening.audio);
 assert(await page.evaluate(()=>!$('moonPlay')&&!$('letterDismiss')&&!!$('vocalFile').closest('#studio')));
 await page.click('#editbtn');await page.setInputFiles('#vocalFile',audio);await page.waitForFunction(()=>!working&&!!d.opening.songAudio);
 assert.equal(await page.evaluate(()=>d.opening.audio),piano);await page.click('#done');
 await page.click('#vocalPlay');await page.waitForTimeout(300);
 assert(await page.evaluate(()=>!$('vocalAudio').paused&&$('moonAudio').paused));
 await page.click('#vocalPlay');assert(await page.evaluate(()=>$('vocalAudio').paused));
 await page.click('#vocalPlay');await page.click('#label-music');
 assert(await page.evaluate(()=>$('vocalAudio').paused&&$('moonAudio').paused));
 await page.click('#editbtn');await page.setInputFiles('#af',audio);await page.waitForFunction(()=>!working&&!!d.tracks[0].audio);await page.click('#done');
 await page.click('#discPlay');await page.waitForTimeout(300);assert(await page.evaluate(()=>$('song').currentTime>0));
 await page.click('#discPlay');assert(await page.evaluate(()=>$('song').paused));
 await page.click('#discPlay');
 const before=await page.evaluate(()=>({time:$('song').currentTime,src:$('song').src,token:playbackToken}));
 await page.click('#label-album');await page.waitForTimeout(400);
 assert(await page.evaluate(b=>!$('song').paused&&active===0&&$('song').src===b.src&&playbackToken===b.token&&$('song').currentTime>b.time,before));
 await page.click('#label-music');assert(await page.evaluate(b=>!$('song').paused&&playbackToken===b.token,before));
 await page.click('#label-letter');assert(await page.evaluate(()=>$('song').paused&&active===-1));
 // The YouTube player must remain the same instance in both collection views too.
 await page.click('#label-music');
 await page.evaluate(()=>{active=0;window.qaYT={destroyed:0,destroy(){this.destroyed++},getCurrentTime(){return 12},getDuration(){return 120}};youtubePlayer=window.qaYT});
 await page.click('#label-album');await page.click('#label-music');
 assert(await page.evaluate(()=>youtubePlayer===window.qaYT&&window.qaYT.destroyed===0));
 await page.click('#label-letter');assert(await page.evaluate(()=>window.qaYT.destroyed===1));
 const transfer=await page.evaluate(()=>{const n=decodeStudioTransfer(studioTransferText(d));return {piano:n.opening.audio===d.opening.audio,vocal:n.opening.songAudio===d.opening.songAudio,track:n.tracks[0].audio===d.tracks[0].audio}});
 assert.deepEqual(transfer,{piano:true,vocal:true,track:true});
 // Saved portable gifts work without loading a browser's editable draft.
 const exported=await page.evaluate(async()=>await makeFile(true).text());
 await page.route('**/qa-gift.html',r=>r.fulfill({status:200,contentType:'text/html',body:exported}));
 await page.goto(new URL('qa-gift.html',url).href);await page.waitForFunction(()=>ready);
 assert(await page.evaluate(()=>d.gift&&d.opening.audio.length>1000000&&d.opening.songAudio.length>100&&$('vocalUploadLabel').hidden));
 await page.click('#openMoon');await page.waitForTimeout(9800);await page.keyboard.press('Escape');await page.waitForTimeout(5000);assert(await page.evaluate(()=>!$('letterDialog').open));
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:900});
  for(const tab of ['letter','music','album']){
   await page.click('#label-'+tab);
   await page.waitForTimeout(150);
   assert(await page.evaluate(()=>{const b=document.querySelector('.moonBackdrop'),r=b.getBoundingClientRect();return getComputedStyle(b).position==='fixed'&&r.top===0&&r.bottom>=innerHeight-1}),`${width}/${tab} fixed background must cover viewport`);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${width}/${tab} overflow`);
   assert(await page.evaluate(()=>{const s=getComputedStyle(document.querySelector('.nav'));return s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.backdropFilter==='none'}),`${width}/${tab} navigation must show the clear sky`);
  }
 }
 // A genuinely long album also covers lazy-loaded images and the footer.
 await page.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=600;const photo=c.toDataURL();d.photos=Array.from({length:16},(_,i)=>({src:photo,cap:'Memory '+i}));gallery();tabs('album')});
 await page.waitForTimeout(500);
 assert(await page.evaluate(()=>document.documentElement.scrollHeight>2000));
 const skyBefore=await page.locator('.moonSkyTop').boundingBox();await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(200);
 assert.deepEqual(await page.locator('.moonSkyTop').boundingBox(),skyBefore,'Sky must not move with the long album');
 assert(await page.evaluate(()=>document.querySelector('.moonBackdrop').getBoundingClientRect().bottom>=innerHeight-1));
 assert(await page.evaluate(()=>document.querySelectorAll('.coverFrame .albumTrails').length===1&&document.querySelectorAll('#grid .albumTrails').length===0&&document.querySelectorAll('#grid .albumSpark').length===144));
 assert(await page.evaluate(()=>getComputedStyle(document.querySelector('.albumGreeting h1')).fontFamily===getComputedStyle(document.querySelector('.moonBirthday')).fontFamily));
 assert(await page.evaluate(()=>document.querySelectorAll('.seekStar .starDiagonals').length===2));
 assert(await page.evaluate(()=>document.querySelectorAll('#album .heart').length===0&&document.querySelectorAll('#grid .albumCelestial').length===16));
 await ctx.close();
 const reduced=await browser.newContext({reducedMotion:'reduce',viewport:{width:390,height:844}}),rp=await reduced.newPage();
 await rp.goto(url);await rp.waitForFunction(()=>ready);await rp.click('#openMoon');await rp.waitForFunction(()=>$('letterDialog').open);await rp.keyboard.press('Escape');await rp.waitForFunction(()=>!$('letterDialog').open);
 // Reopening starts at the beginning, not the previously focused bottom button.
 await rp.click('#openMoon');await rp.waitForFunction(()=>$('letterDialog').open);await rp.locator('#letterCloseBottom').scrollIntoViewIfNeeded();await rp.click('#letterCloseBottom');await rp.waitForFunction(()=>!$('letterDialog').open);await rp.click('#openMoon');await rp.waitForFunction(()=>$('letterDialog').open);await rp.waitForTimeout(100);
 assert(await rp.evaluate(()=>$('letterDialog').scrollTop===0));
 assert(await rp.evaluate(()=>{const s=getComputedStyle($('letterDialog'),'::backdrop');return s.backdropFilter==='none'&&s.backgroundColor==='rgba(0, 0, 0, 0)'}));
 await rp.keyboard.press('Escape');await rp.waitForFunction(()=>!$('letterDialog').open);await rp.keyboard.press('Tab');await rp.evaluate(()=>$('openMoon').focus());
 assert(await rp.evaluate(()=>getComputedStyle($('envelopeBody')).outlineStyle==='none'&&getComputedStyle($('openMoon')).outlineOffset==='-7px'),'Keyboard focus stays inside the cover');
 assert.deepEqual(errors,[]);await browser.close();fs.rmSync(fixtureDir,{recursive:true,force:true});console.log('PASS: migration backup, opening/closing, rapid navigation, Music/Album audio + YouTube continuity and Letter boundary, independent uploads, JSON + portable gift, fixed sky, fully opened cover before fade, no extra pointer outline, closing guard, gold ornaments, 4 viewport widths, reduced motion.');
})().catch(e=>{console.error(e);process.exit(1)});
