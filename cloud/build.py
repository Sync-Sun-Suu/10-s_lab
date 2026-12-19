from pathlib import Path
import re
root=Path(__file__).resolve().parent
s=(root.parent/'axiom-birthday.html').read_text()
s=s.replace('<head>','<head><meta name="sarv-cloud" content="1">',1)
s=s.replace('const $=id=>document.getElementById(id), original=document.documentElement.cloneNode(true), d=JSON.parse($(\'state\').textContent);','const $=id=>document.getElementById(id), original=document.documentElement.cloneNode(true), d=JSON.parse($(\'state\').textContent);\n'+(root/'client.js').read_text(),1)
s=s.replace("const doc=original.cloneNode(true),state={...d,gift};","const doc=original.cloneNode(true),state={...d,gift};\n doc.querySelector('meta[name=\"sarv-cloud\"]')?.remove();",1)
s=s.replace("function flushSave(){\n", "function flushSave(){\n  if(cloudEnabled)return cloudFlush();\n",1)
s=s.replace("async function boot(){\n  normalize(d);\n  if(!d.gift){", "async function boot(){\n  normalize(d);\n  if(cloudEnabled)await cloudBoot();\n  if(!d.gift&&!cloudEnabled){",1)
s=s.replace("async function boot(){", "async function boot(){",1)
s=s.replace("    setupTransfer();", "    setupTransfer();if(cloudEnabled)cloudSetup();",1)
s=s.replace("boot();</script>", "boot().catch(error=>{if(cloudEnabled)cloudFailed(error);else throw error});</script>",1)
s=s.replace("    Object.assign(d,next);revision++;savedRevision=revision;dirty=false;saveStatus('Saved on this device');", "    Object.assign(d,next);revision++;savedRevision=revision;dirty=false;saveStatus('Saved on this device');\n    if(cloudEnabled){revision++;dirty=true;await cloudFlush();}",1)
s=s.replace("setTimeout(flushSave,180)","setTimeout(flushSave,cloudEnabled?1200:180)")
s=s.replace("  saveStatus('Saving…');", "  if(cloudEnabled)cloudChanged();else saveStatus('Saving…');",1)

# Apply only to this cloud build and fail closed if the template changes.
def patch(old,new,count=1):
    global s
    if s.count(old)!=count:
        raise ValueError('Unexpected template for '+old[:60])
    s=s.replace(old,new)

patch("await flushSave();preview=pre;", "if(!await cloudConfirmed())return false;preview=pre;")
patch("await flushSave();tell(", "if(await cloudConfirmed())tell(",3)
patch("changed()}tell('Added '+added+' photo(s).')", "changed()}if(!cloudEnabled)tell('Added '+added+' photo(s).')")
patch("finally{listPhotos();gallery();await flushSave();changeBusy(false);",
      "finally{listPhotos();gallery();if(await cloudConfirmed()&&cloudEnabled&&added===files.length)tell('Saved '+added+' photo(s) online.');changeBusy(false);")
patch("  await flushSave();\n  downloadData(", "  if(!cloudEnabled)await flushSave();\n  downloadData(")
patch("await flushSave();let blob=makeFile(gift)", "if(!cloudEnabled)await flushSave();let blob=makeFile(gift)")
patch("    Object.assign(d,next);revision++;savedRevision=revision;dirty=false;saveStatus('Saved on this device');\n    if(cloudEnabled){revision++;dirty=true;await cloudFlush();}",
      "    Object.assign(d,next);revision++;if(cloudEnabled){dirty=true;await cloudFlush()}else{savedRevision=revision;dirty=false;saveStatus('Saved on this device')}")
patch("if(await cloudFlush()===false)return;try{", "if(!await cloudConfirmed()||dirty)return;try{")
patch("  await flushSave();$('moonPhotoEditor').close();",
      "  if(!await cloudConfirmed()){if(!$('moonBackup')){const b=el('button','Download unsaved copy');b.id='moonBackup';b.type='button';b.onclick=()=>cloudDownloadCurrent();$('moonPhotoDone').after(b)}return}$('moonBackup')?.remove();$('moonPhotoEditor').close();")
s=s.replace('</head>', '<style>.cloudGate{background:#0b1729;color:#dac58c;border:1px solid #8b7954;max-width:420px;width:calc(100% - 48px);padding:28px;font:14px/1.6 system-ui}.cloudGate::backdrop{background:#050a16c0}.cloudGate input{width:100%;box-sizing:border-box}.cloudGate h2{font:normal 28px Georgia}.cloudGate button,#cloudTools button{font:12px system-ui;margin:6px 4px 6px 0}#cloudHistory{max-height:220px;overflow:auto}#cloudHistory button{display:block}#cloudGiftLink{overflow-wrap:anywhere}#cloudStatus.error{color:#f5c18b}</style></head>',1)
s=s.replace("tell('Your studio is loaded on this device.')","tell(cloudEnabled?(dirty?'Loaded on this device. Online saving needs attention.':'Your studio is saved online.'):'Your studio is loaded on this device.')")
# The standalone Pages original is not touched. Exports carry this code as well.
def winter(file):
    return (root/('christmas.'+file)).read_text()
patch('</head><body>', '<style>'+winter('css')+'</style></head><body>')
patch('id="view-album" aria-label="Album">','id="view-album" aria-label="Album"><input type="radio" class="view-toggle" name="view" id="view-christmas" aria-label="Christmas">')
patch('for="view-album">Album</label>', 'for="view-album">Album</label><label id="label-christmas" for="view-christmas">Christmas</label>')
display,editor=winter('html').split('<!-- studio -->')
patch('<section id="playerPanel"',display+'<section id="playerPanel"')
patch('<section class="formchunk" id="keepGive"', editor+'<section class="formchunk" id="keepGive"')
patch("['letter','music','album']", "['letter','music','album','christmas']",5)
patch("if(ready&&changedView&&(tab==='letter'||next==='letter')){",
      "if(ready&&changedView&&(tab==='letter'||next==='letter'||next==='christmas'||tab==='christmas')){ winterStop();")
# Only explicit Letter playback should start the opening track. A browser may
# otherwise release native autoplay during the gesture that changes views.
patch('id="moonAudio" preload="auto" autoplay playsinline', 'id="moonAudio" preload="auto" playsinline')
patch("function tabs(t){", """function silenceLetterForChristmas(){
 const a=$('moonAudio');
 pauseOpening();
 if(a.hasAttribute('src')){a.removeAttribute('src');a.load()}
}
function tabs(t){""")
patch(" tab=next;", " tab=next;if(ready&&tab==='christmas'){silenceLetterForChristmas();winterRender()}")
patch(" experienceReady=true;", """ experienceReady=true;
 const quiet=()=>{if(tab==='letter')silenceLetterForChristmas()};
 for(const id of ['label-christmas','view-christmas']){
  $(id).addEventListener('pointerdown',quiet,{passive:true});
  $(id).addEventListener('click',quiet,true);
 }""")
patch("openingAutostartPending=false;if(!d.opening.audio)return;",
      "openingAutostartPending=false;if(!d.opening.audio||(tab==='christmas'&&$('studio').hidden))return;")
patch("if(event.target.closest('button,a,label,input,textarea,select,#moonOutro'))return;",
      "if(event.target.closest('.nav,button,a,label,input,textarea,select,#moonOutro'))return;")
patch('function showCard(){','function showCard(){winterRender();')
patch("function commitLink(){", "function commitLink(){if(!winterCheck())return false;")
patch("function openStudio(section){if(d.gift||!ready)return;", "function openStudio(section){if(d.gift||!ready)return;winterStop();winterEditor();")
patch("if(section==='album'){","if(section==='christmas'||(tab==='christmas'&&typeof section!=='string')){$('winterStudio').open=true;$('winterStudio').scrollIntoView({block:'start'})}else if(section==='album'){")
patch("function changeBusy(v){working=v;","function changeBusy(v){working=v;$('winterFields').disabled=v;")
patch("  return normalize({gift:false,draftId:d.draftId,", "  return normalize({christmas:readWinter(raw.christmas,media,textField),gift:false,draftId:d.draftId,")
patch("function displayImportedStudio(){","function displayImportedStudio(){winterStop();winterEditor();")
patch("const next={...incoming,draftId:", "const next={...incoming,christmas:incoming.christmas??before.christmas,draftId:")
patch("  ready=true;sel=", "  await setupWinter();\n  ready=true;sel=")
patch("boot().catch(error=>", winter('js')+"\nboot().catch(error=>")
(root/'dist').mkdir(exist_ok=True)
(root/'dist/index.html').write_text(s)
print('Cloud app built:',len(s.encode()),'bytes; original site unchanged')
