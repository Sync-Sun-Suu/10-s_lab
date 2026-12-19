// Offline checks of the built Studio. No external request, real playback, or user content.
const {test}=require('node:test'), assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../dist/index.html'),'utf8');
function part(start,end){
 const i=html.indexOf(start),j=html.indexOf(end,i);
 assert(i>=0&&j>i,start);return html.slice(i,j)+'\n';
}
const script=part('const winterId=', 'boot().catch(error=>')+
 part('function videoId(', 'function plist(')+part('function transportTime(', 'function refreshTransports(')+
 part('function studioTransferText','function downloadData(')+
 part('function tabs(t)', 'function chooseView(');
function mock(tag){
 return {tag,children:[],style:{setProperty(){}},hidden:false,paused:true,currentTime:0,duration:180,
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
  $,d,guest:()=>d.gift,el:mock,num:i=>String(i+1),cloudEnabled:true,cloudMedia:new Map(),cloudUnpack:async()=>{assert(!d.gift);return frame},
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
test('framed artwork, lower external link, upper independent controls, no iframe until play',async()=>{
 const {$,input,ctx,d}=await studio();
 assert.equal($('winterArt').src,frame);assert($('winterLink').hidden);
 input('winterUrl','https://example.org/');assert.equal(ctx.winterCheck(),false);
 input('winterUrl','https://youtu.be/xT3stAbCd12?t=7');assert(ctx.winterCheck());ctx.winterRender();
 assert.equal($('winterLink').href,'https://www.youtube.com/watch?v=xT3stAbCd12');
 assert.equal($('winterOrnament').src,frame);assert.equal($('winterVideo').children.length,0);
 $('winterLink').onclick();assert.equal($('winterVideo').children.length,0);
 await $('winterPlay').onclick();assert.equal($('winterVideo').hidden,false);
 assert.match($('winterVideo').children[0].src,/\/embed\/xT3stAbCd12/);
 ctx.tabs('music');assert($('winterVideo').hidden);
 ctx.tabs('christmas');await ctx.winterUpload({files:[{type:'audio/mpeg',name:'test',size:3,data:'data:audio/mpeg;base64,AAAA'}]},'audio');
 assert.equal(ctx.winterSource(d.christmas),'audio');
 await $('winterPlay').onclick();assert(!$('winterAudio').paused);
 $('winterSeek').oninput({target:{value:'500'}});assert.equal($('winterAudio').currentTime,90);
 $('winterLink').onclick();assert($('winterAudio').paused);assert($('winterVideo').hidden);
 $('winterSource').onchange({target:{value:'youtube'}});assert.equal(ctx.winterSource(d.christmas),'youtube');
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
 $('winterGrid').children[0].onclick();assert.equal($('winterCaption').textContent,'عکس 1');
 $('winterNext').onclick();assert.equal($('winterCaption').textContent,'عکس 0');
 const restored=ctx.decodeStudioTransfer(ctx.studioTransferText(d));
 assert.deepEqual(JSON.parse(JSON.stringify(restored.christmas)),JSON.parse(JSON.stringify(d.christmas)));
 assert.equal(restored.note,'fixed');assert.equal(restored.photos.length,0);
 const gift=await studio({...restored,gift:true});
 assert.equal(gift.$('winterGrid').children.length,9);assert(gift.$('winterEdit').hidden);
 const prior=await studio({gift:true});assert(prior.$('label-christmas').hidden);
});
