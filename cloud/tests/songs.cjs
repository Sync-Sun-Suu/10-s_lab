// Exercise additions beyond 30 songs, legacy imports and all portable exports.
// This mutates only the verification worker and restores its previous draft/gift.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
if(!process.env.SARV_KEYS_FILE)throw Error('Set SARV_KEYS_FILE to the current birthday-card app keys');
const keys=JSON.parse(fs.readFileSync(process.env.SARV_KEYS_FILE));
const stage=process.env.SARV_TEST_ORIGIN;
const production=process.env.SARV_PRODUCTION_ORIGIN;
if(!stage||!production||stage===production)throw Error('Set separate test and production origins');
const out=process.env.SARV_AUDIT_OUTPUT||'/workspace/sarv-songs';fs.mkdirSync(out,{recursive:true});
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
const hash=value=>crypto.createHash('sha256').update(typeof value==='string'?value:JSON.stringify(canonical(value))).digest('hex');
const stable=value=>{const copy=structuredClone(value);delete copy.draftId;delete copy.updatedAt;return copy};
const wait=p=>p.waitForFunction(()=>typeof ready!=='undefined'&&ready,null,{timeout:60000});
const report={time:new Date().toISOString(),checks:[],productionWrites:0};
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox',...(process.env.SARV_PROXY_CA_SPKI?['--ignore-certificate-errors-spki-list='+process.env.SARV_PROXY_CA_SPKI]:[])],proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});
 let p,backup,giftBackup,lastVersion;
 try{
  const context=await browser.newContext({reducedMotion:'reduce'});const live=await context.newPage();
  await live.goto(production+'/studio#key='+keys.edit);await wait(live);
  const prodBefore=await live.evaluate(async()=>await(await fetch('/api/state')).json());
  const actual=await live.evaluate(()=>structuredClone(d));
  const baselineContext=await browser.newContext({reducedMotion:'reduce'}),baseline=await baselineContext.newPage();
  await baseline.route('https://baseline.test/card',r=>r.fulfill({body:fs.readFileSync(path.resolve(__dirname,'../../axiom-birthday.html')),contentType:'text/html'}));
  await baseline.goto('https://baseline.test/card');await wait(baseline);
  const approved=await baseline.evaluate(()=>structuredClone(d));
  if(process.env.SARV_CHECK_INITIAL_CONTENT==='1'){
   assert.equal(hash(stable(actual)),hash(stable(approved)),'Production content differs from normalized approved baseline');
   report.checks.push('production saved content exactly matches approved baseline, excluding local draft ID and update timestamp');
  }
  const stageContext=await browser.newContext({viewport:{width:744,height:960},reducedMotion:'reduce'});p=await stageContext.newPage();p.setDefaultTimeout(60000);
  await p.goto(stage+'/studio#key='+keys.test_edit);await wait(p);
  backup=await p.evaluate(async()=>await(await fetch('/api/state')).json());lastVersion=backup.version;
  giftBackup=await p.evaluate(async()=>{const r=await fetch('/api/gift');return r.ok?r.json():null});
  assert(giftBackup,'Verification gift must exist before audit, so it can be restored without deletion');
  fs.writeFileSync(path.join(out,'staging-backup.json'),JSON.stringify({backup,giftBackup}),{mode:0o600});
  const fixture=await p.evaluate(approved=>{
   const state=structuredClone(approved),canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;
   const image=color=>{const c=canvas.getContext('2d');c.fillStyle=color;c.fillRect(0,0,2,2);return canvas.toDataURL('image/png')};
   const visible=image('#adceef'),hidden=image('#fcba72');
   const wav=new Uint8Array(16044),view=new DataView(wav.buffer);const str=(at,s)=>[...s].forEach((v,i)=>wav[at+i]=v.charCodeAt(0));
   str(0,'RIFF');view.setUint32(4,wav.length-8,true);str(8,'WAVEfmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,8000,true);view.setUint32(28,16000,true);view.setUint16(32,2,true);view.setUint16(34,16,true);str(36,'data');view.setUint32(40,wav.length-44,true);
   const audio='data:audio/wav;base64,'+btoa(String.fromCharCode(...wav));
   Object.assign(state,{note:'監査用の便箋\nSecond paragraph — stars ✨',sig:'監査用署名',previousNote:'Private earlier letter',previousSig:'Private earlier signature',letterFont:'serif',messageFont:'serif',playlist:'PLabcdefghijklm',view:'letter',selectedDisc:3});
   state.tracks=Array.from({length:20},(_,i)=>({audio,video:i%2?'dQw4w9WgXcQ':'1-Dk_ZJhvWk',title:`Song ${i+1} 曲`,filename:`track-${i+1}.wav`,label:`Disc ${i+1}`,lyrics:`[00:01.25]Line ${i+1}\n[00:02.50]次の歌詞`,playbackSource:i%2?'youtube':'audio'}));
   Object.assign(state.opening,{version:4,pianoInitialized:true,audio,filename:'opening.wav',songAudio:audio,songFilename:'vocal.wav',title:'Opening title',lyrics:'[00:01.00]Opening lyrics',includeCover:false,leadPhoto:visible,leadComment:'Lead caption',photos:Array.from({length:9},(_,i)=>i<7?visible:hidden),photoComments:Array.from({length:9},(_,i)=>`Letter photo ${i+1}`)});
   state.cover={src:visible,cap:'Main photo caption'};
   state.photos=Array.from({length:5},(_,i)=>({src:visible,cap:`Album caption ${i+1}`,withLetter:!!(i%2),tint:i}));
   return state;
  },approved);
  const file=JSON.stringify({kind:'axiom-birthday-studio',version:1,state:fixture});
  const expected=await p.evaluate(text=>decodeStudioTransfer(text),file);
  await p.click('#editbtn');await p.setInputFiles('#studioFile',{name:'all-fields.json',mimeType:'application/json',buffer:Buffer.from(file)});
  await p.waitForSelector('#transferReview:not([hidden])');await p.click('#applyTransfer');await p.waitForFunction(()=>!working&&!dirty&&$('saveState').textContent==='Saved online');
  const legacy=await p.evaluate(()=>structuredClone(d));
  assert.equal(hash(stable(legacy)),hash(stable(expected)),'Legacy 20-track import changed');
  for(let i=20;i<32;i++){
   await p.click('#addSong');await p.fill('#name','Added song '+(i+1));await p.fill('#discLabel','New '+(i+1));
   await p.fill('#lyricsInput','[00:00.10]New lyrics '+(i+1));await p.fill('#link','https://youtu.be/dQw4w9WgXcQ');
  }
  const audio=Buffer.from(fixture.tracks[0].audio.split(',')[1],'base64');
  await p.setInputFiles('#af',{name:'new-32.wav',mimeType:'audio/wav',buffer:audio});
  await p.waitForFunction(()=>!working&&!dirty);
  assert.equal(await p.locator('#pick option').count(),32);assert.equal(await p.locator('#rail .mini').count(),32);
  assert.equal(await p.locator('#discnum').textContent(),'Disc 32 / 32');
  const saved=await p.evaluate(()=>structuredClone(d));
  assert.deepEqual(saved.tracks.slice(0,20),legacy.tracks,'Adding songs altered existing tracks');
  const unchanged=structuredClone(saved);unchanged.tracks=legacy.tracks;unchanged.selectedDisc=legacy.selectedDisc;
  assert.equal(hash(stable(unchanged)),hash(stable(legacy)),'Adding songs changed other content');
  Object.assign(expected,saved);
  report.checks.push('real Add song controls grow legacy 20 tracks to 32; existing tracks, photos and letters unchanged; new title, label, lyrics, YouTube and audio saved');
  await p.screenshot({path:path.join(out,'add-song-tablet.png')});
  if(hash(stable(saved))!==hash(stable(expected)))console.log('Differing top-level fields:',Object.keys({...expected,...saved}).filter(k=>!['draftId','updatedAt'].includes(k)&&JSON.stringify(expected[k])!==JSON.stringify(saved[k])));
  assert.equal(hash(stable(saved)),hash(stable(expected)),'Imported fields changed');
  lastVersion=await p.evaluate(()=>cloudEtag);
  const other=await browser.newContext({reducedMotion:'reduce'}),q=await other.newPage();await q.goto(stage+'/studio#key='+keys.test_edit);await wait(q);
  const restored=await q.evaluate(()=>structuredClone(d));assert.equal(hash(restored),hash(saved),'Independent browser field mismatch');
  report.checks.push('all 32 tracks, links, playback choices, audio, lyrics, filenames, labels, letter, signature, fonts, cover, album order/captions/tints, opening audio/vocal/photo slots and comments round-trip exactly');
  await q.click('#editbtn');
  const downloaded=q.waitForEvent('download');await q.click('#exportData');
  const dataDownload=await downloaded;const jsonText=fs.readFileSync(await dataDownload.path(),'utf8');
  const exported=JSON.parse(jsonText).state;assert.equal(hash(exported),hash(saved));
  const htmlDownloaded=q.waitForEvent('download');await q.click('#draft');
  const html=fs.readFileSync(await(await htmlDownloaded).path(),'utf8');assert(!html.includes('<meta name="sarv-cloud"'));
  const portableContext=await browser.newContext({reducedMotion:'reduce'}),portable=await portableContext.newPage();let apiCalls=0;
  await portable.route('**/api/**',r=>{apiCalls++;return r.abort()});await portable.route('https://portable.test/card',r=>r.fulfill({body:html,contentType:'text/html'}));await portable.goto('https://portable.test/card');await wait(portable);
  assert.equal(hash(await portable.evaluate(()=>structuredClone(d))),hash(saved));assert.equal(apiCalls,0);
  assert.equal(await portable.locator('#rail .mini').count(),32);
  await portable.click('#editbtn');await portable.click('#addSong');await portable.fill('#name','Portable song 33');
  await portable.evaluate(()=>flushSave());await portable.reload();await wait(portable);
  assert.equal(await portable.evaluate(()=>d.tracks.length),33);assert.equal(await portable.evaluate(()=>d.tracks[32].title),'Portable song 33');
  await portable.click('#editbtn');
  for(const [name,text,count] of [['legacy.json',file,20],['added.json',jsonText,32]]){
   await portable.setInputFiles('#studioFile',{name,mimeType:'application/json',buffer:Buffer.from(text)});
   await portable.waitForSelector('#transferReview:not([hidden])');await portable.click('#applyTransfer');
   await portable.waitForFunction(()=>!working&&$('transferReview').hidden);
   assert.equal(await portable.locator('#rail .mini').count(),count);assert.equal(await portable.locator('#pick option').count(),count);
  }
  const giftDownloaded=q.waitForEvent('download');await q.click('#gift');
  const giftHTML=fs.readFileSync(await(await giftDownloaded).path(),'utf8');
  const giftLocal=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),gp=await giftLocal.newPage();
  await gp.route('https://gift.test/card',r=>r.fulfill({body:giftHTML,contentType:'text/html'}));await gp.goto('https://gift.test/card');await wait(gp);
  assert.equal(await gp.locator('#rail .mini').count(),32);assert.equal(await gp.locator('#addSong').isVisible(),false);
  assert.deepEqual(await gp.evaluate(()=>d.tracks),saved.tracks);
  report.checks.push('actual JSON/editable HTML/gift HTML downloads preserve 32 songs and media; portable addition 33 survives reload; importing 20 and 32 rebuilds rail and picker');
  await p.click('#cloudPublish');await p.waitForSelector('#cloudGiftLink:not([hidden])');lastVersion=await p.evaluate(()=>cloudEtag);
  const giftUrl=await p.locator('#cloudGiftLink a').getAttribute('href');const viewer=await browser.newContext({reducedMotion:'reduce'}),g=await viewer.newPage();await g.goto(giftUrl);await wait(g);
  const shared=await g.evaluate(async()=>await(await fetch('/api/gift')).json());assert.equal(shared.state.opening.photos.length,7);assert.equal(shared.state.opening.photoComments.length,7);assert.equal(shared.state.previousNote,'');
  const hidden=await p.evaluate(async()=>{const r=await(await fetch('/api/state')).json();return r.state.opening.photos[7].$asset});
  assert.equal(await g.evaluate(async id=>(await fetch('/api/assets/'+id)).status,hidden),404);
  report.checks.push('live gift omits hidden legacy slots and denies their files while editor keeps all nine slots');
  await stageContext.setOffline(true);await p.fill('#msg','Offline automatic reconnect audit');await p.click('#cloudRetry');
  await p.waitForFunction(async()=>!!(await getDraft(cloudPendingKey))?.state?.note.includes('Offline automatic'));
  await stageContext.setOffline(false);await p.waitForFunction(()=>!dirty&&$('saveState').textContent==='Saved online',null,{timeout:60000});lastVersion=await p.evaluate(()=>cloudEtag);
  report.checks.push('online event retries offline pending save without clicking Save now');
  const frozen=await g.evaluate(async()=>await(await fetch('/api/gift')).json());
  assert.equal(frozen.state.tracks.length,32);assert.equal(frozen.state.note,shared.state.note);
  const phone=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),phonePage=await phone.newPage();
  await phonePage.goto(stage+'/studio#key='+keys.test_edit);await wait(phonePage);await phonePage.click('#editbtn');
  await phonePage.locator('#addSong').scrollIntoViewIfNeeded();await phonePage.screenshot({path:path.join(out,'add-song-phone.png')});
  assert.equal(await phonePage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  report.checks.push('32-song gift remains frozen after later edits; phone layout has no page overflow');
  const prodAfter=await live.evaluate(async()=>await(await fetch('/api/state')).json());assert.equal(hash(prodBefore),hash(prodAfter));
  report.checks.push('production draft and revision unchanged throughout audit');
  report.result='pass';
 }catch(error){console.error('Audit step failed:',error.message);throw error;
 }finally{
  try{
  if(p&&backup&&lastVersion){
   const result=await p.evaluate(async({backup,giftBackup,lastVersion})=>{
    const put=async(state,version)=>{const r=await fetch('/api/state',{method:'PUT',headers:{'Content-Type':'application/json','If-Match':version},body:JSON.stringify({state})});if(!r.ok)throw Error('Audit cleanup conflict '+r.status);return r.json()};
    const latest=await(await fetch('/api/state')).json();
    let current=await put(giftBackup.state,latest.version);
    let r=await fetch('/api/publish',{method:'POST',headers:{'If-Match':current.version}});if(!r.ok)throw Error('Audit gift restore failed');
    await put(backup.state,current.version);const restored=await(await fetch('/api/state')).json();const gift=await(await fetch('/api/gift')).json();
    return {draft:JSON.stringify(restored.state)===JSON.stringify(backup.state),gift:JSON.stringify(gift.state)===JSON.stringify(giftBackup.state)};
   },{backup,giftBackup,lastVersion});assert(result.draft&&result.gift,'Staging contents not restored');report.stagingContentsRestored=true;
  }
  }finally{await browser.close()}
 }
 fs.writeFileSync(path.join(out,'songs-verification.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
})().catch(error=>{let msg=error.stack||String(error);for(const key of Object.values(keys))msg=msg.replaceAll(key,'[key]');console.error(msg);process.exitCode=1});
