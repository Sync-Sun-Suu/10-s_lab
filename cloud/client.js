const cloudEnabled=!!document.querySelector('meta[name="sarv-cloud"]');
let cloudEtag='none',cloudConflict=false,cloudSaving=Promise.resolve(true),cloudLocal=Promise.resolve();
const cloudMedia=new Map();
// A live tab may only write or clear its own journal. Never claim another tab's copy.
const cloudPrefix='sarv-cloud-pending-v2:';
const cloudPendingKey=cloudEnabled?cloudPrefix+crypto.randomUUID():'';
let cloudLastLocal=0,cloudLocalTimer,cloudRetryTimer,cloudFailures=0,cloudQueued=0;
let cloudCopies=[],cloudStorageError=false;
async function cloudRequest(path,options={}){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),path.startsWith('/api/assets/')?240000:60000);
 let response;
 try{response=await fetch(path,{...options,signal:controller.signal,credentials:'same-origin',cache:'no-store'})}
 finally{clearTimeout(timeout)}
 if(!response.ok){let msg='Could not save online. Keep this page open and download a copy.';try{msg=(await response.json()).error||msg}catch{}const error=Error(msg);error.status=response.status;throw error}
 return response;
}
function cloudStatus(message,error=false){saveStatus(message,error);const n=$('cloudStatus');if(n){n.textContent=message;n.classList.toggle('error',error)}}
async function cloudLogin(){
 let token=new URLSearchParams(location.hash.slice(1)).get('key');
 if(token){await cloudRequest('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});return}
 try{await cloudRequest('/api/session');return}catch{}
 return new Promise(resolve=>{
  const gate=document.createElement('dialog');gate.className='cloudGate';gate.innerHTML='<form><h2>Your birthday studio</h2><p>Open the private link Sumie sent you, or paste it here.</p><label>Private link or key<input type="password" autocomplete="off" required></label><p role="status"></p><button>Open</button></form>';document.body.appendChild(gate);gate.showModal();
  gate.addEventListener('cancel',e=>e.preventDefault());gate.querySelector('form').onsubmit=async e=>{e.preventDefault();const input=gate.querySelector('input').value.trim();token=input.includes('#')?new URLSearchParams(input.split('#')[1]).get('key'):input;try{await cloudRequest('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});location.hash='key='+token;gate.close();gate.remove();resolve()}catch(error){gate.querySelector('[role=status]').textContent=error.message}};
 });
}
async function cloudPack(value){
 if(typeof value==='string'&&/^data:(image|audio|application)\//.test(value)){
  if(cloudMedia.has(value))return cloudMedia.get(value);
  const blob=await (await fetch(value)).blob();const bytes=await blob.arrayBuffer();
  const id=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');
  await cloudRequest('/api/assets/'+id,{method:'PUT',headers:{'Content-Type':blob.type||'application/octet-stream'},body:blob});
  const ref={$asset:id,type:blob.type};cloudMedia.set(value,ref);return ref;
 }
 if(Array.isArray(value)){const out=[];for(const v of value)out.push(await cloudPack(v));return out}
 if(value&&typeof value==='object'){const out={};for(const [k,v] of Object.entries(value))if(!k.startsWith('_cloud'))out[k]=await cloudPack(v);return out}
 return value;
}
async function cloudUnpack(value){
 if(value&&typeof value==='object'&&value.$asset){
  const response=await cloudRequest('/api/assets/'+value.$asset),blob=await response.blob();
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob)});cloudMedia.set(data,value);return data;
 }
 if(Array.isArray(value)){const out=[];for(const v of value)out.push(await cloudUnpack(v));return out}
 if(value&&typeof value==='object'){const out={};for(const [k,v] of Object.entries(value))out[k]=await cloudUnpack(v);return out}
 return value;
}
function cloudJournal(snapshot,at,base){
 cloudLocal=cloudLocal.then(async()=>{
  if(at<=savedRevision||at<cloudLastLocal)return;
  if(!database)database=await openDatabase();
  await putDraft({draftId:cloudPendingKey,state:snapshot,base,at});
  cloudLastLocal=at;cloudStorageError=false;
 }).catch(()=>{cloudStorageError=true;cloudStatus('Device backup failed. Keep this tab open and download your studio data.',true)});
 return cloudLocal;
}
function cloudChanged(){
 clearTimeout(cloudRetryTimer);cloudFailures=0;
 clearTimeout(cloudLocalTimer);
 cloudLocalTimer=setTimeout(()=>{
  if(dirty)cloudJournal(structuredClone(d),revision,cloudEtag);
 },250);
 cloudStatus(cloudConflict?'Another copy changed online. Download this copy before reloading.':'Saving online…',cloudConflict);
}
function cloudClearLocal(at){
 cloudLocal=cloudLocal.then(async()=>{
  if(!database||at!==revision||at<cloudLastLocal)return;
  await new Promise((resolve,reject)=>{
   const tx=database.transaction('drafts','readwrite');
   tx.objectStore('drafts').delete(cloudPendingKey);
   tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);
  });
 }).catch(()=>{cloudStorageError=true});
 return cloudLocal;
}
async function cloudFindCopies(){
 if(!database)database=await openDatabase();
 const keys=await new Promise((resolve,reject)=>{
  const req=database.transaction('drafts','readonly').objectStore('drafts').getAllKeys();
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 return keys.filter(k=>typeof k==='string'&&k!==cloudPendingKey&&
  (k=== 'sarv-cloud-pending-v1'||k.startsWith(cloudPrefix)||k.startsWith('sarv-conflict-')));
}
function cloudDownloadCurrent(){
 downloadData(new Blob([studioTransferText(d)],{type:'application/json'}),'Sarvs-Birthday-Unsaved-'+Date.now()+'.json');
}
async function cloudDownloadCopy(key){
 const copy=await getDraft(key);
 if(!copy?.state)throw Error('This local copy is no longer available. Check the latest online version.');
 downloadData(new Blob([studioTransferText(copy.state)],{type:'application/json'}),'Sarvs-Birthday-Copy-'+(Number(copy.state.updatedAt)||Date.now())+'.json');
}
function cloudListCopies(parent){
 if(!cloudCopies.length&&!cloudStorageError)return;
 const box=document.createElement('section'),note=document.createElement('p');
 note.textContent=cloudCopies.length?'Showing the online version. Other local drafts may contain unsaved edits. Download them before making changes. Compare copies before using Load studio data; it replaces the whole draft.':'Local backup unavailable. Keep a downloaded copy before leaving.';
 box.append(note);
 cloudCopies.forEach((key,i)=>{
  const button=el('button','Download local copy '+(i+1));
  button.type='button';button.onclick=()=>cloudDownloadCopy(key).catch(e=>tell(e.message));box.append(button);
 });
 box.id='cloudCopies';parent.after(box);
}
async function cloudBoot(){
 await cloudLogin();
 const gift=location.pathname==='/gift';
 const response=await cloudRequest(gift?'/api/gift':'/api/state'),remote=await response.json();cloudEtag=remote.version||'none';
 if(remote.state)Object.assign(d,normalize(await cloudUnpack(remote.state)));
 d.gift=gift;d.draftId='sarv-cloud-v1';
 if(!gift){
  try{cloudCopies=await cloudFindCopies()}catch{cloudStorageError=true}
  cloudStatus(cloudCopies.length?'Online version open. Check other local drafts in Studio.':remote.state?'Saved online':'Ready · your changes save online');
 }
}
function cloudFlush(){
 clearTimeout(saveTimer);clearTimeout(cloudLocalTimer);clearTimeout(cloudRetryTimer);
 if(d.gift||!dirty)return Promise.resolve(true);
 const at=revision;
 if(cloudQueued===at)return cloudSaving;
 cloudQueued=at;
 // The local copy must not wait for a slow media upload in a previous save.
 const snapshot=structuredClone(d);
 const local=cloudJournal(snapshot,at,cloudEtag);
 cloudSaving=cloudSaving.catch(()=>false).then(async()=>{
  if(at<=savedRevision)return !dirty;
  await local;
  if(cloudConflict){cloudStatus('Another copy changed online. Download this copy before reloading.',true);return false}
  if(at<revision)return false;
  try{
   cloudStatus('Saving online…');
   const state=await cloudPack(snapshot);
   const response=await cloudRequest('/api/state',{method:'PUT',headers:{'Content-Type':'application/json','If-Match':cloudEtag},body:JSON.stringify({state})});
   const result=await response.json();
   if(!result.version)throw Error('Missing save receipt');
   cloudEtag=result.version;savedRevision=at;cloudFailures=0;
   if(at===revision){dirty=false;await cloudClearLocal(at)}
   if(at!==revision){await cloudJournal(structuredClone(d),revision,cloudEtag);return false}
   cloudStatus('Saved online');return true;
  }catch(error){
   if(error.status===409)cloudConflict=true;
   const retry=!cloudConflict&&(!error.status||error.status>=500||[408,429].includes(error.status));
   const warning=cloudStorageError?' Device backup failed.':'';
   cloudStatus('Not saved online. '+(cloudConflict?'Another copy changed.':error.status?error.message:'Connection interrupted.')+warning+' Keep this tab open and download a copy.',true);
   if(retry&&at===revision&&++cloudFailures<=4)
    cloudRetryTimer=setTimeout(()=>{if(dirty&&!cloudConflict)cloudFlush()},3000*2**(cloudFailures-1));
   return false;
  }
 }).finally(()=>{if(cloudQueued===at)cloudQueued=0});
 return cloudSaving;
}
async function cloudConfirmed(){
 if(!cloudEnabled)return (await flushSave())!==false;
 if(await cloudFlush()&&!dirty)return true;
 tell('Not saved online yet. Keep this page open. Use Save studio data to download a copy.');
 return false;
}
function cloudSetup(){
 if(d.gift)return;
 const intro=$('studio').querySelector('.sub.dim');intro.textContent='Your changes save online automatically. Open your private studio link to continue on any device.';const topStatus=document.createElement('p');topStatus.className='sub';topStatus.id='cloudTopStatus';topStatus.setAttribute('role','status');intro.after(topStatus);
 const help=$('keepGive').querySelectorAll('.transferHelp');help[0].textContent='Your work saves online. You can also download a complete copy here, or bring in a file you saved earlier.';help[1].textContent='You can also load a file made with “Save editable HTML”. Your private studio link opens the same saved work on every device.';
 const section=document.createElement('section');section.className='formchunk';section.id='cloudTools';
 section.innerHTML='<h3>Saved with your stars</h3><p id="cloudStatus" role="status"></p><p class="transferHelp">Your changes save online automatically. Keep this private studio link to continue on any device.</p><div class="flex"><button id="cloudRetry">Save now</button><button id="cloudLink">Copy studio link</button><button id="cloudVersions">Earlier versions</button></div><div id="cloudHistory" hidden></div><div class="flex"><button id="cloudPublish">Create / update gift link</button></div><p id="cloudGiftLink" class="transferHelp" hidden></p><button id="cloudReload" hidden>Keep this copy &amp; open online version</button>';
 $('keepGive').before(section);
  $('cloudRetry').onclick=()=>{if(working||!commitLink())return;cloudFailures=0;dirty=true;revision++;cloudFlush()};
 $('cloudLink').onclick=async()=>{try{const r=await cloudRequest('/api/links');const {edit}=await r.json();await navigator.clipboard.writeText(edit);tell('Private studio link copied.')}catch(error){tell(error.message)}};
 $('cloudPublish').onclick=async()=>{if(working||!commitLink())return;dirty=true;revision++;if(await cloudFlush()===false)return;try{const r=await cloudRequest('/api/publish',{method:'POST',headers:{'If-Match':cloudEtag}});const {url}=await r.json();const n=$('cloudGiftLink');n.textContent='';const a=document.createElement('a');a.href=url;a.textContent='Open Axiom’s gift';a.target='_blank';a.rel='noopener';n.appendChild(a);const b=document.createElement('button');b.textContent='Copy gift link';b.onclick=()=>navigator.clipboard.writeText(url).then(()=>tell('Gift link copied.'));n.appendChild(b);n.hidden=false}catch(error){tell(error.message)}};
 $('cloudVersions').onclick=async()=>{try{const r=await cloudRequest('/api/versions');const {versions}=await r.json();const list=$('cloudHistory');list.textContent='';list.hidden=false;for(const v of versions){const b=document.createElement('button');b.textContent=new Date(v.savedAt).toLocaleString();b.onclick=async()=>{try{const r=await cloudRequest('/api/versions/'+v.id);const version=await r.json();pendingTransfer=normalize(await cloudUnpack(version.state));$('transferSummary').textContent='Earlier version · '+new Date(v.savedAt).toLocaleString()+'. Your current version will stay in history.';$('transferReview').hidden=false;$('transferReview').scrollIntoView({block:'nearest'})}catch(error){tell(error.message)}};list.appendChild(b)}if(!versions.length)list.textContent='Your saved versions will appear here.'}catch(error){tell(error.message)}};
  cloudListCopies(topStatus);
  $('cloudReload').hidden=!cloudConflict;
  $('cloudReload').textContent='Download this copy before reopening Studio';
  $('cloudReload').onclick=cloudDownloadCurrent;
  const backup=el('button','Download unsaved copy');
  backup.type='button';backup.id='cloudBackup';backup.hidden=true;
  backup.onclick=cloudDownloadCurrent;topStatus.after(backup);
  new MutationObserver(()=>{backup.hidden=!dirty}).observe($('saveState'),{childList:true});
 const status=$('saveState');new MutationObserver(()=>{$('cloudStatus').textContent=status.textContent;topStatus.textContent=status.textContent;$('cloudReload').hidden=!cloudConflict}).observe(status,{childList:true,characterData:true,subtree:true});
 $('cloudStatus').textContent=status.textContent;topStatus.textContent=status.textContent;
 window.addEventListener('online',()=>{if(dirty&&!cloudConflict)cloudFlush()});
  // Recovery is explicit: a reload never promotes a local draft to online state.
}
function cloudFailed(error){
 cloudStatus(error.message,true);
 const gate=document.createElement('dialog');gate.className='cloudGate';const p=document.createElement('p');p.textContent=error.message;const b=document.createElement('button');b.textContent='Try again';b.onclick=()=>location.reload();gate.append(p,b);document.body.append(gate);gate.showModal();gate.addEventListener('cancel',e=>e.preventDefault());
}
