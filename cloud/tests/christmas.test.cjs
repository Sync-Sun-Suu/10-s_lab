// Offline checks of the built Studio. No external request, real playback, or user content.
const {test}=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../dist/index.html'),'utf8');
function part(start,end){
 const i=html.indexOf(start),j=html.indexOf(end,i);
 assert(i>=0&&j>i,start);return html.slice(i,j)+'\n';
}
const script=part('const winterId=', 'boot().catch(error=>')+
 part('function albumDecoration(', 'function photoCard(')+part('function videoId(', 'function plist(')+part('function transportIcon(', 'function refreshTransports(')+
 part('function studioTransferText','function downloadData(')+
 part('function silenceLetterForChristmas()', 'function chooseView(');
function mock(tag){
 return {tag,children:[],dataset:{},style:{setProperty(k,v){this[k]=v}},hidden:false,paused:true,currentTime:0,duration:180,
  options:[{},{}],appendChild(n){this.children.push(n)},append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n},
  matches(){return false},setAttribute(k,v){this[k]=v},hasAttribute(k){return !!this[k]},getAttribute(k){return this[k]},
  removeAttribute(k){delete this[k]},querySelector(){return this.child??=mock('div')},addEventListener(){},
  pause(){this.paused=true},play(){this.paused=false},load(){this.currentTime=0},
  showModal(){this.open=true},close(){this.open=false},setCustomValidity(v){this.validationMessage=v},
  checkValidity(){return !this.validationMessage},reportValidity(){}};
}
const frame='data:image/webp;base64,AAAA';
async function studio(d={tracks:[{}],photos:[],opening:{},note:'fixed',gift:false}){
 const nodes={},$=id=>nodes[id]??=mock(id);
 for(const id of ['winterSeek','winterPlay'])$(id).parentElement=mock('div');
 $('winterVideo').hidden=true;
 const noop=()=>{},ctx=vm.createContext({URL,URLSearchParams,location:{protocol:'https:',origin:'https://test.invalid'},
  $,d,guest:()=>d.gift,el:(tag,text,cls)=>Object.assign(mock(tag),{className:cls,textContent:text}),num:i=>String(i+1),cloudEnabled:true,cloudMedia:new Map(),cloudUnpack:async()=>{assert(!d.gift);return frame},
  closeStudio:noop,changed:noop,flushSave:noop,cloudConfirmed:async()=>true,changeBusy:noop,working:false,
  compress:async f=>f.data,read:async f=>f.data,MutationObserver:class{observe(){}},
  ready:true,tab:'letter',pauseOpening:noop,stopVocal:noop,stop:noop,moonOpened:false,letterClosing:false,updateMoonWords:noop,experienceReady:false,
  normalize:x=>x,clearInterval:noop,setInterval:noop,ytAPI:async()=>({Player:class{
    constructor(f,c){c.events.onReady({target:this})} getPlayerState(){return 1}
    getDuration(){return 100} getCurrentTime(){return 23} pauseVideo(){} destroy(){}}})});
 vm.runInContext(script,ctx);await ctx.setupWinter();ctx.tabs('christmas');
 if(!d.gift)ctx.winterEditor();
 return {ctx,d,$,input(id,value){const target=$(id);target.value=value;target.oninput({target})}};
}
test('Christmas cancels blocked and in-flight Letter playback before rendering',async()=>{
 assert.doesNotMatch(html,/<audio[^>]*id="moonAudio"[^>]*autoplay/);
 const {ctx,$,d}=await studio();
 const a=$('moonAudio'),actions={};let starts=0,finish;
 Object.assign(ctx,{tab:'letter',experienceReady:true,openingAutostartPending:true,moonAudioToken:0,
   cancelOpeningFade(){},openingPlaying(){},resetMoon(){}});
 $('studio').hidden=true;
 for(const id of ['label-christmas','view-christmas']){
  $(id).addEventListener=(type,fn)=>actions[id+type]=fn;
 }
 vm.runInContext(part('function pauseOpening()', 'function toggleOpening()')+
   part(' const quiet=()=>', ' // A tap or returned dialog focus'),ctx);
 d.opening.audio='mock';a.play=()=>{starts++;a.paused=false;return new Promise(resolve=>{finish=resolve})};
 actions['label-christmaspointerdown']();assert.equal(ctx.openingAutostartPending,false);
 const pending=ctx.playOpening();assert.equal(starts,1);
 actions['label-christmasclick']();assert(a.paused);assert(!a.hasAttribute('src'));
 ctx.tabs('christmas');finish();await pending;
 await ctx.playOpening();assert.equal(starts,1);assert(a.paused);
 ctx.tabs('letter');assert.equal(starts,2);assert.equal(a.src,'mock');finish();
 ctx.tabs('christmas');assert(a.paused);assert(!a.hasAttribute('src'));
});
test('saved Christmas video returns to Studio; play shows the video without a separate link',async()=>{
 const {$,input,ctx,d}=await studio();
 assert.equal($('winterArt').src,frame);
 input('winterUrl','https://example.org/');assert.equal(ctx.winterCheck(),false);
 input('winterUrl','https://youtu.be/xT3stAbCd12?t=7');assert(ctx.winterCheck());ctx.winterRender();
 const restored=ctx.decodeStudioTransfer(ctx.studioTransferText(d));
 assert.equal(restored.christmas.video,'xT3stAbCd12');
 const back=await studio(restored);
 assert.equal(back.$('winterUrl').value,'https://youtu.be/xT3stAbCd12');
 assert.equal(back.$('winterSource').value,'youtube');
 assert(!back.$('winterPlay').parentElement.hidden);
 assert(!/winterLink|Open original|winterMark|winterOrnament/.test(html));
 assert.match(html,/YouTube URL<input id="winterUrl"/);
 for(const view of [back,await studio({...restored,gift:true})]){
  const box=view.$('winterVideo');assert(box.hidden);assert.equal(box.children.length,0);
  await view.$('winterPlay').onclick();assert(!box.hidden);
  assert.match(box.children[0].src,/youtube\.com\/embed\/xT3stAbCd12/);
  assert.equal(view.$('winterTime').textContent,'0:23 / 1:40');
  view.ctx.tabs('music');assert(box.hidden);assert.equal(box.children.length,0);
 }
});
test('choosing an uploaded file bypasses the embed while preserving both choices',async()=>{
 const {$,input,ctx,d}=await studio();
 input('winterUrl','https://www.youtube.com/watch?v=xT3stAbCd12');
 await ctx.winterUpload({files:[{type:'audio/mpeg',name:'test',size:3,data:'data:audio/mpeg;base64,AAAA'}]},'audio');
 assert.equal($('winterSource').disabled,false);
 await $('winterPlay').onclick();assert(!$('winterAudio').paused);assert($('winterVideo').hidden);
 $('winterSource').onchange({target:{value:'youtube'}});assert($('winterAudio').paused);
 await $('winterPlay').onclick();assert(!$('winterVideo').hidden);
 $('winterReset').onclick();assert($('winterVideo').hidden);
 assert.equal(d.christmas.video,'xT3stAbCd12');assert(d.christmas.audio);
});
test('both Christmas caption views use the letter typeface',()=>{
 assert.match(html,/#winter \.photoNote\{[^}]*font:400 [^}]*var\(--moon-letter\)/);
 assert.match(html,/id="winterCaption" class="photoNote"/);
 assert.match(html,/el\('figcaption',p\.cap,'photoNote'\);note\.dir/);
});
test('nine photos, reorder captions, zoom and round trip without touching the original album or letter',async()=>{
 const {$,input,ctx,d}=await studio();
 assert.equal($('winterSlots').children.length,9);
 for(let i=0;i<9;i++){
  const data='data:image/jpeg;base64,'+Buffer.from('image'+i).toString('base64');
  await ctx.winterUpload({files:[{type:'image/jpeg',data}]},'photo',i);
  const cap=$('winterSlots').children[i].children[2];cap.value='عکس '+i;cap.oninput();
 }
 await $('winterSlots').children[1].children[3].children[0].onclick();
 input('winterLyrics','test');input('winterName','test title');
 ctx.winterRender();assert.equal($('winterGrid').children.length,9);
 $('winterGrid').children[0].children[0].onclick();assert.equal($('winterCaption').textContent,'عکس 1');
 $('winterNext').onclick();assert.equal($('winterCaption').textContent,'عکس 0');
 const restored=ctx.decodeStudioTransfer(ctx.studioTransferText(d));
 assert.deepEqual(JSON.parse(JSON.stringify(restored.christmas)),JSON.parse(JSON.stringify(d.christmas)));
 assert.equal(restored.note,'fixed');assert.equal(restored.photos.length,0);
 const gift=await studio({...restored,gift:true});
 assert.equal(gift.$('winterGrid').children.length,9);assert(!/\bwinterEdit\b/.test(html));
 const prior=await studio({gift:true});assert(prior.$('label-christmas').hidden);
});
test('same compact controls as Music; playing, seeking and resetting uploaded audio',async()=>{
 const {$,input,ctx}=await studio();
 const card=part('<section id="winter"', '<section id="playerPanel"');
 assert.match(card,/class="songBar"[\s\S]*winterPlay[\s\S]*winterReset[\s\S]*starSeek[\s\S]*winterTime/);
 assert(!card.includes('Edit Christmas'));
 await ctx.winterUpload({files:[{type:'audio/mpeg',name:'test',size:3,data:'data:audio/mpeg;base64,AAAA'}]},'audio');
 await $('winterPlay').onclick();$('winterSeek').oninput({target:{value:'500'}});
 assert.equal($('winterTime').textContent,'1:30 / 3:00');
 assert.equal($('winterSeek').parentElement.style['--progress'],'50%');
 $('winterReset').onclick();assert.equal($('winterAudio').currentTime,0);assert($('winterAudio').paused);
 assert.equal($('winterSeek').parentElement.style['--progress'],'0%');
});
test('letters, caption-only stars, clean grid, saved layout and legacy defaults',async()=>{
 const {$,ctx,d}=await studio();
 const x=d.christmas;delete x.layout;
 x.photos[1]={src:frame,cap:'  '};x.photos[5]={src:frame,cap:'a message'};
 ctx.winterEditor();ctx.winterRender();
 const grid=$('winterGrid'),layout=$('winterLayout'),photos=JSON.stringify(x.photos);
 assert.equal(layout.value,'letters');assert.equal(grid.className,'winterLetters');
 assert.equal(grid.children[0].children.length,1);
 const note=grid.children[1].children[1];assert.equal(note.textContent,'a message');
 assert.equal(note.children[0].children[0].className,'albumSpark');
 layout.onchange({target:{value:'grid'}});assert.equal(grid.className,'winterTiles');
 for(const tile of grid.children){assert.equal(tile.tag,'button');assert.equal(tile.children.length,1)}
 grid.children[1].onclick();assert.equal($('winterMessage').children.length,2);
 $('winterPrev').onclick();assert($('winterMessage').hidden);assert.equal($('winterMessage').children.length,1);
 const restored=ctx.decodeStudioTransfer(ctx.studioTransferText(d));
 assert.equal(restored.christmas.layout,'grid');assert.equal(JSON.stringify(restored.christmas.photos),photos);
 const gift=await studio({...restored,gift:true});assert.equal(gift.$('winterGrid').className,'winterTiles');
 layout.onchange({target:{value:'letters'}});assert.equal(grid.className,'winterLetters');assert.equal(JSON.stringify(x.photos),photos);
});
