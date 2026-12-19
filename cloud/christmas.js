// Christmas is a separate part of the existing Studio document. Never publish on edit.
const winterId='e003314b2cf800719373c5f09e7e9386a666c07840d09bd250c096eb92821c6a';
let winterDefault='',winterYT=null,winterToken=0,winterInterval,winterList=[],winterAt=0;
function readWinter(x,media,text){
 if(x==null)return;
 if(typeof x!=='object'||Array.isArray(x)||!Array.isArray(x.photos)||x.photos.length>9)throw Error('Check the Christmas photographs.');
 const video=text(x.video,11,'Christmas video');
 if(video&&!/^[\w-]{11}$/.test(video))throw Error('Invalid Christmas video.');
 return {original:x.original===true,frame:media(x.frame,'photo'),title:text(x.title,140,'Christmas title'),audio:media(x.audio,'audio'),
  filename:text(x.filename,512,'Christmas audio filename'),video,source:x.source==='youtube'?'youtube':'audio',
  layout:x.layout==='grid'?'grid':'letters',
  lyrics:text(x.lyrics,24000,'Christmas lyrics'),photos:Array.from({length:9},(_,i)=>({
   src:media(x.photos[i]?.src,'photo'),cap:text(x.photos[i]?.cap,800,'Christmas photo message')
  }))};
}
function newWinter(){
 return {frame:'',title:'Under the Same Christmas Star',audio:'',video:'',filename:'',lyrics:'',source:'audio',layout:'letters',
  photos:Array.from({length:9},()=>({src:'',cap:''}))};
}
function winterSource(x){
 if(x.video&&(x.source==='youtube'||!x.audio))return 'youtube';
 return x.audio?'audio':'';
}
function winterVideoId(value){
 const raw=value.trim();let u;
 try{u=new URL(raw)}catch{return ''}
 if(!/^https?:$/.test(u.protocol)||u.username||u.password)return '';
 return videoId(raw);
}
function winterCheck(){
 const field=$('winterUrl');
 if(!field||!field.validationMessage)return true;
 $('winterStudio').open=true;field.reportValidity();return false;
}
function winterStop(){
 winterToken++;clearInterval(winterInterval);
 const a=$('winterAudio');a.pause();a.removeAttribute('src');a.load();
 if(winterYT)try{winterYT.destroy()}catch{}
 winterYT=null;$('winterVideo').replaceChildren();$('winterVideo').hidden=true;
 $('winterNotice').textContent='';winterClock();
}
function winterClock(){
 const a=$('winterAudio'),y=winterYT;
 const time=y?.getCurrentTime?.()||a.currentTime||0,dur=y?.getDuration?.()||a.duration||0;
 const valid=Number.isFinite(dur)&&dur>0,active=y?y.getPlayerState?.()===1:!a.paused;
 $('winterTime').textContent=transportTime(time)+' / '+transportTime(valid?dur:0);
 const seek=$('winterSeek');seek.disabled=!valid;
 if(!seek.matches(':active'))seek.value=valid?Math.round(1000*time/dur):0;
 seek.parentElement.style.setProperty('--progress',Number(seek.value)/10+'%');
 seek.setAttribute('aria-valuetext',transportTime(time)+' of '+transportTime(valid?dur:0));
 transportIcon($('winterPlay'),active);
 $('winterReset').disabled=!a.hasAttribute('src')&&$('winterVideo').hidden;
}
async function winterToggle(){
 const x=d.christmas,source=winterSource(x);
 if(!source||tab!=='christmas')return;
 const a=$('winterAudio'),notice=$('winterNotice');notice.textContent='';
 if(source==='audio'){
  if(!a.paused){a.pause();return}
  if(!a.hasAttribute('src'))a.src=x.audio;
  const token=winterToken;winterClock();
  try{await a.play()}catch{if(token===winterToken)notice.textContent='Tap play again or try a different audio file.'}
  return;
 }
 if(winterYT?.getPlayerState){winterYT.getPlayerState()===1?winterYT.pauseVideo():winterYT.playVideo();return}
 const box=$('winterVideo');
 if(!box.hidden){winterStop();return}
 const token=++winterToken,frame=el('iframe');
 frame.title='Christmas · YouTube';frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;
 frame.referrerPolicy='strict-origin-when-cross-origin';
 const url=new URL('https://www.youtube.com/embed/'+x.video);
 url.search=new URLSearchParams({autoplay:1,playsinline:1,enablejsapi:1,controls:1});
 if(/^https?:$/.test(location.protocol))url.searchParams.set('origin',location.origin);
 frame.src=url.href;box.hidden=false;box.replaceChildren(frame);winterClock();
 try{
  const Y=await ytAPI();
  if(token!==winterToken)return;
  new Y.Player(frame,{events:{
   onReady:e=>{if(token!==winterToken)return;winterYT=e.target;winterClock();winterInterval=setInterval(winterClock,400)},
   onStateChange:()=>{if(token===winterToken)winterClock()},
   onError:()=>{if(token===winterToken)notice.textContent='Tap the star between the moons to open the original.'}
  }});
 }catch{if(token===winterToken)notice.textContent='Use the video controls or tap the star to open the original.'}
}
function winterOpen(items,i){
 winterList=items;winterAt=(i+items.length)%items.length;
 const p=items[winterAt],dialog=$('winterZoom');
 $('winterFull').src=p.src;$('winterFull').alt=p.cap||'Christmas photograph';
 $('winterCaption').textContent=p.cap;
 const message=$('winterMessage');message.hidden=!p.cap.trim();
 message.replaceChildren($('winterCaption'));
 if(!message.hidden)message.append(albumDecoration(false,winterAt));
 $('winterTurn').hidden=items.length===1;
 $('winterNum').textContent=num(winterAt)+' / '+items.length;
 if(!dialog.open)dialog.showModal();
}
function winterImage(img,src){
 img.hidden=!src;
 if(src){if(img.getAttribute('src')!==src)img.src=src}
 else img.removeAttribute('src');
}
function winterRender(){
 const x=d.christmas,visible=!!x&&(!guest()||!!(x.frame||x.audio||x.video||x.photos.some(p=>p.src)));
 $('label-christmas').hidden=$('view-christmas').disabled=!visible;
 if(!visible)return;
 $('winterFrame').hidden=!x.frame;winterImage($('winterArt'),x.frame);
 $('winterFrame').onclick=()=>winterOpen([{src:x.frame,cap:''}],0);
 $('winterPlayer').hidden=!winterSource(x)&&!x.lyrics;
 $('winterTitle').textContent=x.title;
 $('winterPlay').parentElement.hidden=!winterSource(x);
 $('winterWords').hidden=!x.lyrics;$('winterWords').querySelector('div').textContent=x.lyrics;
 const link=$('winterLink');link.hidden=!x.video;
 if(x.video){
  link.href='https://www.youtube.com/watch?v='+x.video;
  const ornament=x.frame&&(x.frame===winterDefault||cloudMedia.get(x.frame)?.$asset===winterId||x.original);
  winterImage($('winterOrnament'),ornament?x.frame:'');$('winterFallback').hidden=!!ornament;
 }else link.removeAttribute('href');
 const grid=$('winterGrid'),pics=x.photos.filter(p=>p.src);
 const letters=x.layout!=='grid';
 grid.className=letters?'winterLetters':'winterTiles';
 grid.replaceChildren();
 pics.forEach((p,i)=>{
  const button=el('button'),im=el('img');
  button.type='button';button.setAttribute('aria-label','Open Christmas photograph '+(i+1));
  im.alt=p.cap||'Christmas photograph '+(i+1);im.src=p.src;im.loading='lazy';
  button.append(im);button.onclick=()=>winterOpen(pics,i);
  if(!letters){grid.append(button);return}
  const row=el('figure');
  row.append(button);
  if(p.cap.trim()){
   const note=el('figcaption',p.cap,'photoNote');note.dir='auto';
   note.append(albumDecoration(false,i));row.append(note);
  }
  grid.append(row);
 });
}
function winterLayoutHint(){
 $('winterLayoutHint').textContent=$('winterLayout').value==='grid'
  ?'Tap a photo to read its message.'
  :'Photos alternate right and left. Add a message to light up the stars beside a photo.';
}
function winterOptions(){
 const x=d.christmas,select=$('winterSource');
 select.options[0].disabled=!x.audio;select.options[1].disabled=!x.video;
 select.value=winterSource(x);select.disabled=!(x.audio&&x.video);
 $('winterFilename').textContent=x.filename||'No audio uploaded';
 $('winterRemove').hidden=!x.audio;
}
async function winterUpload(input,kind,index){
 const file=input.files[0];if(!file||guest()||working)return;
 const x=d.christmas;
 changeBusy(true);
 try{
  if(kind==='audio'){
   if(file.size>40*1024*1024||!file.type.startsWith('audio/'))throw Error('Choose an audio file up to 40 MB.');
   const data=await read(file);winterStop();x.audio=data;x.filename=file.name;x.source='audio';winterOptions();
  }else{
   if(!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Choose a JPEG, PNG or WebP image.');
   if(kind==='frame'){
    const data=await compress(file);x.frame=data;x.original=false;winterImage($('winterThumb'),data);
   }else{
    x.photos[index].src=await compress(file);winterRows();
   }
  }
  changed();winterRender();await cloudConfirmed();
 }catch(error){tell(error.message)}
 finally{input.value='';changeBusy(false)}
}
function winterRows(){
 const slots=$('winterSlots');slots.replaceChildren();
 const photos=d.christmas.photos;
 photos.forEach((p,i)=>{
  const row=el('div'),im=el('img'),label=el('label','Photograph '+num(i)),file=el('input');
  winterImage(im,p.src);im.alt='Photo '+num(i);
  file.type='file';file.accept='image/jpeg,image/png,image/webp';file.onchange=()=>winterUpload(file,'photo',i);
  label.append(file);row.append(im,label);
  if(p.src){
   const cap=el('textarea');cap.maxLength=800;cap.rows=2;cap.dir='auto';cap.value=p.cap;
   cap.placeholder='A note for this photograph';cap.setAttribute('aria-label','Photo '+num(i)+' message');
   cap.oninput=()=>{p.cap=cap.value;changed()};row.append(cap);
   const buttons=el('div',null,'flex');
   for(const [title,step] of [['Earlier',-1],['Later',1],['Remove',0]]){
    const b=el('button',title,'utility');b.type='button';b.disabled=!photos[i+step];
    b.onclick=async()=>{
     if(working)return;
     if(step)[photos[i+step],photos[i]]=[p,photos[i+step]];
     else{if(!confirm('Remove Christmas photo '+num(i)+' and its message?'))return;photos[i]={src:'',cap:''}}
     changed();winterRows();winterRender();await flushSave();
    };
    buttons.append(b);
   }
   row.append(buttons);
  }
  slots.append(row);
 });
}
function winterEditor(){
 if(d.gift||!d.christmas)return;
 const x=d.christmas;
 winterImage($('winterThumb'),x.frame);
 $('winterName').value=x.title;$('winterLyrics').value=x.lyrics;
 $('winterLayout').value=x.layout==='grid'?'grid':'letters';winterLayoutHint();
 $('winterUrl').value=x.video?'https://youtu.be/'+x.video:'';
 $('winterUrl').setCustomValidity('');winterOptions();winterRows();
}
async function originalWinter(){
 if(!winterDefault&&cloudEnabled&&!d.gift){
  winterDefault=await cloudUnpack({$asset:winterId,type:'image/webp'});
 }
 return winterDefault;
}
async function setupWinter(){
 const dust=$('winterDust');
 for(let i=0;i<54;i++){
  const n=el('i');n.style.cssText='--x:'+((i*61.803)%100)+'%;--dx:'+((i*17)%61-30)+'px;--duration:'+(16+i*11%23)+'s;--delay:-'+(i*7.17%37)+'s;--s:'+(i%4===0?2:1)+'px;--light:'+(0.22+(i*31%49)/100);dust.append(n);
 }
 $('winterClose').onclick=()=>$('winterZoom').close();
 $('winterPrev').onclick=()=>winterOpen(winterList,winterAt-1);
 $('winterNext').onclick=()=>winterOpen(winterList,winterAt+1);
 $('winterZoom').onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.stopPropagation();winterOpen(winterList,winterAt+(e.key==='ArrowLeft'?-1:1));
  }
 };
 $('winterZoom').onclose=()=>{$('winterFull').removeAttribute('src');winterList=[]};
 $('winterPlay').onclick=winterToggle;
 $('winterReset').onclick=winterStop;
 winterClock();
 $('winterLink').onclick=()=>{$('winterAudio').pause();winterYT?.pauseVideo?.()};
 for(const e of ['playing','pause','ended','loadedmetadata','timeupdate','emptied'])$('winterAudio').addEventListener(e,winterClock);
 $('winterSeek').oninput=e=>{
  const fraction=Number(e.target.value)/1000,a=$('winterAudio');
  if(winterYT)winterYT.seekTo(winterYT.getDuration()*fraction,true);
  else if(Number.isFinite(a.duration))a.currentTime=a.duration*fraction;
  winterClock();
 };
 if(d.gift)return;
 const x=d.christmas??=newWinter();
 if(!x.frame&&cloudEnabled){
  try{x.frame=await originalWinter();x.original=true}
  catch{tell('Christmas card unavailable. Use “Use original Christmas card” to retry.')}
 }
 $('winterRestore').hidden=!cloudEnabled;
 $('winterRestore').onclick=async()=>{
  if(working)return;changeBusy(true);
  try{
   const image=await originalWinter();
   if(image){d.christmas.frame=image;d.christmas.original=true;winterImage($('winterThumb'),image);changed();winterRender();await cloudConfirmed()}
  }catch{tell('The card could not be loaded. Please try again.')}finally{changeBusy(false)}
 };
 $('winterLayout').onchange=e=>{
  d.christmas.layout=e.target.value==='grid'?'grid':'letters';
  winterLayoutHint();changed();winterRender();
 };
 $('winterDone').onclick=()=>closeStudio();
 $('winterFile').onchange=e=>winterUpload(e.target,'frame');
 $('winterSong').onchange=e=>winterUpload(e.target,'audio');
 $('winterRemove').onclick=()=>{
  if(!confirm('Remove the uploaded Christmas audio?'))return;
  winterStop();Object.assign(d.christmas,{audio:'',filename:'',source:'youtube'});winterOptions();changed();flushSave();
 };
 $('winterName').oninput=e=>{d.christmas.title=e.target.value;changed()};
 $('winterLyrics').oninput=e=>{d.christmas.lyrics=e.target.value;changed()};
 $('winterUrl').oninput=e=>{
  const field=e.target,v=winterVideoId(field.value);
  field.setCustomValidity(field.value.trim()&&!v?'Paste a YouTube video link, or clear this field.':'');
  if(!field.checkValidity())return;
  winterStop();d.christmas.video=v;winterOptions();changed();
 };
 $('winterSource').onchange=e=>{winterStop();d.christmas.source=e.target.value;changed()};
 const status=()=>{$('winterStatus').textContent=$('saveState').textContent};
 new MutationObserver(status).observe($('saveState'),{childList:true,subtree:true,characterData:true});status();
}
