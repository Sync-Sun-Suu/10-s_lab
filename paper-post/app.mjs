import {renderLetter} from './letter.mjs';import {transmit} from './x6h.mjs';
const $=id=>document.getElementById(id),log=[],services=['0000ae30-0000-1000-8000-00805f9b34fb','0000ae00-0000-1000-8000-00805f9b34fb'],writeUUID='0000ae01-0000-1000-8000-00805f9b34fb';
let device,writer,pixels,busy=false,connecting=false,abort,wake;
function record(stage,error){log.push({time:new Date().toISOString(),stage,error:error?{name:error.name,message:String(error.message).replace(/X6h-[\w-]+/gi,'X6h-[device]')}:undefined})}
function status(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error)}
function controls(){ $('print').disabled=!writer||!pixels||busy;$('connect').disabled=busy||connecting||!navigator.bluetooth;$('disconnect').disabled=!device?.gatt?.connected||busy;for(const id of ['title','body','signature'])$(id).disabled=busy;$('stop').disabled=!busy; }
function render(){try{pixels=renderLetter($('paper'),{title:$('title').value,body:$('body').value,signature:$('signature').value});$('printStatus').textContent=writer?'準備できたよ。印刷はボタンを押してから。':'接続してから印刷できるよ。'}catch(e){pixels=null;$('printStatus').textContent=e.message}controls()}
function disconnected(){abort?.abort();writer=null;status('接続が切れたよ。もう一度プリンタを選んでね。');record('disconnected');controls()}
$('connect').onclick=async()=>{
 if(connecting||busy)return;connecting=true;controls();
 try{
  if(device?.gatt?.connected)device.gatt.disconnect();writer=null;
  record('select');device=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'X6h-'},{namePrefix:'x6h-'}],optionalServices:services});
  if(!/^x6h-/i.test(device.name||''))throw Error('X6hを選んでね。');device.addEventListener('gattserverdisconnected',disconnected);
  status('接続中…');record('connect');const server=await device.gatt.connect();
  const found=await server.getPrimaryServices();log.push({stage:'services',uuids:found.map(s=>s.uuid)});
  for(const service of found){const chars=await service.getCharacteristics();log.push({stage:'characteristics',uuids:chars.map(c=>c.uuid)});writer=chars.find(c=>c.uuid.toLowerCase()===writeUUID);if(writer)break}
  if(!writer)throw Error('印刷用の接続が見つからなかった。接続レポートを保存して10に渡してね。');
  record('ready');status('X6hとつながったよ。');render();
 }catch(e){writer=null;if(device?.gatt?.connected)device.gatt.disconnect();record('connection-error',e);status(e.name==='NotFoundError'?'機器の選択を閉じたよ。':e.message,true)}finally{connecting=false;controls()}
};
$('disconnect').onclick=()=>device?.gatt?.disconnect();
$('print').onclick=async()=>{
 if(!writer||busy||!pixels)return;busy=true;abort=new AbortController();controls();$('progress').hidden=false;$('progress').value=0;$('printStatus').textContent='紙へ送っているよ。このページを開いたまま待ってね。';record('send-start');
 try{
  try{wake=await navigator.wakeLock?.request('screen')}catch{}
  await transmit(writer,pixels,{signal:abort.signal,onProgress:p=>$('progress').value=p});
  record('send-complete');$('printStatus').textContent='送信が終わったよ。紙は出てきた？';
 }catch(e){record('send-error',e);$('printStatus').textContent=e.name==='AbortError'?'送信を止めたよ。受信済みの分は少し出てくることがある。':'途中で送信が止まったよ。出た紙を確認してから、もう一度つないでね。';if(device?.gatt?.connected)device.gatt.disconnect()}
 finally{try{await wake?.release()}catch{}wake=null;busy=false;controls()}
};
$('stop').onclick=()=>abort?.abort();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&busy)abort?.abort()});
function download(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}
$('download').onclick=()=>$('paper').toBlob(b=>download(b,'10-paper-letter.png'),'image/png');
$('report').onclick=()=>download(new Blob([JSON.stringify({webBluetooth:!!navigator.bluetooth,stages:log},null,2)],{type:'application/json'}),'10-printer-connection.json');
for(const id of ['title','body','signature'])$(id).addEventListener('input',render);
if(!navigator.bluetooth){$('compatibility').hidden=false;status('このブラウザにはBluetooth接続機能がないので、Bluefyで開いてね。')}
render();
