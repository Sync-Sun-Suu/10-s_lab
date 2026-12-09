import {renderLetter} from './letter.mjs';import {transmit} from './x6h.mjs';
import {services,findWriter} from './connection.mjs';
const $=id=>document.getElementById(id),log=[];
let device,writer,pixels,busy=false,connecting=false,abort,wake,attempt=0,failureStatus='';
function record(stage,error){log.push({time:new Date().toISOString(),stage,error:error?{name:error.name,message:String(error.message).replace(/X6h-[\w-]+/gi,'X6h-[device]')}:undefined})}
function status(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error)}
function controls(){ $('print').disabled=!writer||!pixels||busy;$('connect').disabled=busy||connecting||!navigator.bluetooth;$('disconnect').disabled=!device?.gatt?.connected||busy;for(const id of ['title','body','signature'])$(id).disabled=busy;$('stop').disabled=!busy; }
function render(){try{pixels=renderLetter($('paper'),{title:$('title').value,body:$('body').value,signature:$('signature').value});$('printStatus').textContent=writer?'準備できたよ。印刷はボタンを押してから。':'接続してから印刷できるよ。'}catch(e){pixels=null;$('printStatus').textContent=e.message}controls()}
function disconnected(){abort?.abort();writer=null;status(failureStatus||'接続が切れたよ。もう一度プリンタを選んでね。',!!failureStatus);record('disconnected');controls()}
$('connect').onclick=async()=>{
 if(connecting||busy)return;connecting=true;const current=++attempt;failureStatus='';$('connectionError').textContent='';controls();let stage='機器の選択';
 try{
  if(device?.gatt?.connected)device.gatt.disconnect();writer=null;
  record('select');device=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'X6h-'},{namePrefix:'x6h-'}],optionalServices:services});
  if(!/^x6h-/i.test(device.name||''))throw Error('X6hを選んでね。');device.addEventListener('gattserverdisconnected',()=>{if(current===attempt)disconnected()});
  stage='Bluetooth接続';status('接続中…');record('connect');const server=await device.gatt.connect();record('gatt-connected');
  stage='印刷用の接続確認';status('Bluetoothにつながったよ。印刷の準備を確認中…');
  writer=await findWriter(server,record);
  if(!device.gatt.connected)throw Error('印刷の準備中にBluetooth接続が切れた。');
  record('ready');status('X6hとつながったよ。');render();
 }catch(e){writer=null;record(`connection-error:${stage}`,e);failureStatus=stage==='機器の選択'&&e.name==='NotFoundError'?'機器の選択を閉じたよ。':`${stage}で止まったよ。下のエラーを10に見せてね。`;$('connectionError').textContent=`${e.name||'Error'}: ${e.message}`;status(failureStatus,true);if(device?.gatt?.connected)device.gatt.disconnect()}finally{connecting=false;controls()}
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
$('report').onclick=()=>download(new Blob([JSON.stringify({version:'connection-2',webBluetooth:!!navigator.bluetooth,stages:log},null,2)],{type:'application/json'}),'10-printer-connection.json');
for(const id of ['title','body','signature'])$(id).addEventListener('input',render);
if(!navigator.bluetooth){$('compatibility').hidden=false;status('このブラウザにはBluetooth接続機能がないので、Bluefyで開いてね。')}
render();
