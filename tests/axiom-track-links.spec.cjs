// Per-disc links and playback choice, including old drafts containing both media types.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--autoplay-policy=user-gesture-required']});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(20000);
  page.on('pageerror',e=>errors.push(e.message));
  // The controlled adapter checks our routing and transport, not YouTube's availability.
  await page.route('https://www.youtube.com/embed/**',route=>route.fulfill({contentType:'text/html',body:'<body style="background:#080e1b;color:#dac58c;font-family:serif;display:grid;place-items:center;height:90vh">YouTube video · test preview</body>'}));
  await page.addInitScript(()=>{
   window.YT={Player:class{
    constructor(frame,{events}){this.frame=frame;this.events=events;this.position=0;this.started=performance.now();this.state=1;setTimeout(()=>{events.onReady({target:this});events.onStateChange({target:this,data:1})},20)}
    getPlayerState(){return this.state}
    getCurrentTime(){return this.position+(this.state===1?(performance.now()-this.started)/1000:0)}
    getDuration(){return 120}
    pauseVideo(){this.position=this.getCurrentTime();this.state=2;this.events.onStateChange({target:this,data:2})}
    playVideo(){this.started=performance.now();this.state=1;this.events.onStateChange({target:this,data:1})}
    seekTo(time){this.position=time;this.started=performance.now()}
    loadPlaylist(value){this.playlist=value}
    destroy(){this.destroyed=true;this.frame.remove()}
   }};
  });
  const url=process.env.AXIOM_TEST_URL||'http://127.0.0.1:3000/axiom-birthday.html';
  const samples=8000*30,buffer=Buffer.alloc(44+samples*2);
  buffer.write('RIFF');buffer.writeUInt32LE(buffer.length-8,4);buffer.write('WAVEfmt ',8);buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);buffer.writeUInt32LE(8000,24);buffer.writeUInt32LE(16000,28);buffer.writeUInt16LE(2,32);buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(samples*2,40);
  const ids=['1-Dk_ZJhvWk','dQw4w9WgXcQ'];
  await page.goto(url);await page.waitForFunction(()=>typeof ready!=='undefined'&&ready);
  await page.click('#label-music');await page.click('#editbtn');
  for(let i=0;i<2;i++){
   await page.selectOption('#pick',String(i));
   await page.fill('#name','Song '+(i+1));await page.fill('#lyricsInput','[00:00] First line\n[00:45] Second line');
   await page.setInputFiles('#af',{name:'song-'+i+'.wav',mimeType:'audio/wav',buffer});
   await page.waitForFunction(i=>!working&&!!d.tracks[i].audio,i);
   await page.fill('#link',i?'https://www.youtube.com/watch?v='+ids[i]+'&list=PLfixture12345':'https://youtu.be/'+ids[i]+'?si=shared');
  }
  await page.click('#done');await page.locator('#rail button').nth(0).click();
  assert.equal(await page.locator('#frame iframe').count(),1,'A disc with an uploaded audio file and its own YouTube link must show its video');
  assert.equal(new URL(await page.locator('#frame iframe').getAttribute('src')).pathname,'/embed/'+ids[0]);
  await page.waitForFunction(()=>youtubePlayer&&playing);
  assert(await page.evaluate(()=>$('song').paused&&!$('song').hasAttribute('src')),'Never play both sources together');
  await page.click('#discPlay');assert(await page.evaluate(()=>!playing&&youtubePlayer.getPlayerState()===2));
  await page.click('#discPlay');assert(await page.evaluate(()=>playing));
  await page.locator('#discSeek').fill('500');await page.locator('#discSeek').dispatchEvent('input');
  assert(await page.evaluate(()=>mediaClock().time>=60&&mediaClock().time<62),'Seek and lyric clock must follow YouTube even when an audio file exists');
  await page.locator('#rail button').nth(1).click();await page.waitForFunction(()=>youtubePlayer&&playing);
  assert.equal(new URL(await page.locator('#frame iframe').getAttribute('src')).pathname,'/embed/'+ids[1]);
  const before=await page.evaluate(()=>{window.retainedPlayer=youtubePlayer;return {token:playbackToken,time:mediaClock().time}});
  await page.click('#label-album');await page.waitForTimeout(200);await page.click('#label-music');
  assert(await page.evaluate(b=>youtubePlayer===window.retainedPlayer&&!youtubePlayer.destroyed&&playbackToken===b.token&&mediaClock().time>b.time,before));
  // Old drafts have no source preference: an individual video now works without deleting audio.
  await page.evaluate(async()=>{delete d.tracks[1].playbackSource;changed();await flushSave()});
  await page.evaluate(()=>flushSave());await page.reload();await page.waitForFunction(()=>ready);await page.click('#label-music');await page.locator('#rail button').nth(1).click();
  assert.equal(new URL(await page.locator('#frame iframe').getAttribute('src')).pathname,'/embed/'+ids[1]);
  await page.click('#editbtn');await page.selectOption('#trackSource','audio');await page.click('#done');
  await page.click('#discPlay');await page.waitForFunction(()=>$('song').currentTime>0);
  assert(await page.evaluate(()=>activeSource==='audio'&&$('frame').hidden&&d.tracks[1].video==='dQw4w9WgXcQ'&&!!d.tracks[1].audio));
  await page.click('#discPlay');assert(await page.evaluate(()=>$('song').paused));
  await page.click('#discPlay');const audioBefore=await page.evaluate(()=>({token:playbackToken,time:$('song').currentTime,src:$('song').src}));
  await page.click('#label-album');await page.waitForTimeout(200);await page.click('#label-music');
  assert(await page.evaluate(b=>!$('song').paused&&playbackToken===b.token&&$('song').src===b.src&&$('song').currentTime>b.time,audioBefore));
  await page.evaluate(()=>flushSave());await page.reload();await page.waitForFunction(()=>ready);await page.click('#label-music');await page.click('#editbtn');
  assert.equal(await page.inputValue('#trackSource'),'audio');
  await page.selectOption('#pick','0');assert.equal(await page.inputValue('#link'),'https://youtu.be/'+ids[0]);
  await page.fill('#link','https://example.com/not-youtube');await page.click('#done');assert(await page.locator('#studio').isVisible());
  await page.selectOption('#pick','1');assert.equal(await page.inputValue('#pick'),'0');
  await page.fill('#link','https://www.youtube.com/shorts/'+ids[0]);await page.selectOption('#pick','1');
  assert.equal(await page.inputValue('#link'),'https://youtu.be/'+ids[1]);
  assert.equal(await page.inputValue('#trackSource'),'audio');
  await page.selectOption('#trackSource','youtube');await page.click('#done');
  await page.click('#discPlay');await page.waitForFunction(()=>youtubePlayer&&playing);
  await page.click('#label-letter');assert(await page.evaluate(()=>active===-1&&youtubePlayer===null&&$('song').paused));
  // Data and portable editions keep every per-track link, preference and audio file.
  const state=await page.evaluate(()=>{const parsed=decodeStudioTransfer(studioTransferText(d));return parsed.tracks.slice(0,2).map(t=>({video:t.video,source:t.playbackSource,audio:!!t.audio}))});
  assert.deepEqual(state,ids.map(video=>({video,source:'youtube',audio:true})));
  await page.evaluate(async()=>{d.tracks[1].playbackSource='audio';changed();await flushSave()});
  const editable=await page.evaluate(async()=>await makeFile(false).text());
  const gift=await page.evaluate(async()=>await makeFile(true).text());
  for(const [name,html,isGift] of [['editable',editable,false],['gift',gift,true]]){
   const portable=await browser.newContext({viewport:{width:390,height:844}}),p=await portable.newPage();
   await p.route('**/portable.html',r=>r.fulfill({contentType:'text/html',body:html}));
   await p.goto(new URL('portable.html',url).href);await p.waitForFunction(()=>ready);
   assert.deepEqual(await p.evaluate(()=>({gift:d.gift,tracks:d.tracks.slice(0,2).map(t=>({video:t.video,source:t.playbackSource,audio:!!t.audio}))})),{gift:isGift,tracks:[{video:ids[0],source:'youtube',audio:true},{video:ids[1],source:'audio',audio:true}]},name);
   await portable.close();
  }
  // Remove sources without deleting the other; preserve individual-vs-playlist precedence.
  await page.click('#label-music');await page.click('#editbtn');await page.selectOption('#pick','1');
  await page.fill('#link','');await page.selectOption('#pick','0');await page.selectOption('#pick','1');
  assert.equal(await page.inputValue('#trackSource'),'audio');
  await page.fill('#link','https://youtu.be/'+ids[1]);await page.click('#dropAudio');
  assert.equal(await page.inputValue('#trackSource'),'youtube');
  assert(await page.evaluate(()=>!d.tracks[1].audio&&d.tracks[1].video==='dQw4w9WgXcQ'));
  await page.selectOption('#pick','2');await page.getByText('Set several discs at once',{exact:true}).click();await page.fill('#pl','https://www.youtube.com/playlist?list=PLfixture12345');await page.click('#setPL');
  await page.click('#done');await page.locator('#rail button').nth(2).click();await page.waitForFunction(()=>youtubePlayer&&playing);
  assert(await page.evaluate(()=>youtubePlayer.playlist.index===2));
  await page.locator('#rail button').nth(0).click();
  assert.equal(new URL(await page.locator('#frame iframe').getAttribute('src')).pathname,'/embed/'+ids[0]);
  await page.click('#editbtn');await page.selectOption('#pick','3');await page.fill('#bulk',ids.map(id=>'https://youtu.be/'+id).join('\n'));await page.click('#import');
  assert.deepEqual(await page.evaluate(()=>d.tracks.slice(3,5).map(t=>t.video)),ids);
  await page.selectOption('#pick','4');assert.equal(await page.inputValue('#link'),'https://youtu.be/'+ids[1]);
  const out=process.env.AXIOM_REVIEW_DIR||'/workspace/sarv-youtube-review';fs.mkdirSync(out,{recursive:true});
  await page.locator('#trackSource').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'studio-mobile.png')});
  await page.click('#done');await page.locator('#rail button').nth(0).click();
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px overflow');
  }
  await page.locator('#playerPanel').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'player-desktop.png')});
  assert.deepEqual(errors,[]);
  console.log('PASS: separate links, dual-media and legacy drafts, source choice, transports, Music/Album continuity, Letter boundary, reload, JSON, editable/gift HTML, invalid links, removal, playlist and bulk input, four widths.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
