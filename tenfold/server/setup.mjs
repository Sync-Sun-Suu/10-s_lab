// Only an encrypted envelope is served. The private key stays in this browser tab.
export async function derive(privateKey, peer, salt) {
  const subtle=crypto.subtle;
  const pub=await subtle.importKey('raw',peer,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const shared=await subtle.deriveBits({name:'ECDH',public:pub},privateKey,256);
  const base=await subtle.importKey('raw',shared,'HKDF',false,['deriveKey']);
  return subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt,info:new TextEncoder().encode('Tenfold/receiver/v1')},
    base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}

export async function seal(publicCode, token) {
  if (!/^[A-Za-z0-9_-]{87}$/.test(publicCode) || token.length<32) throw Error('Invalid pairing input');
  const recipient=Uint8Array.from(atob(publicCode.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
  if(recipient.length!==65 || recipient[0]!==4) throw Error('Invalid public key');
  const subtle=crypto.subtle;
  const pair=await subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveBits']);
  const salt=crypto.getRandomValues(new Uint8Array(32));
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await derive(pair.privateKey,recipient,salt);
  const until=Date.now()+15*60*1000;
  const cipher=await subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(String(until))},
    key,new TextEncoder().encode(token));
  const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
  return {until,peer:encode(await subtle.exportKey('raw',pair.publicKey)),salt:encode(salt),iv:encode(iv),body:encode(cipher)};
}

export async function openPacket(privateKey,packet,deriveKey) {
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  if(!(packet.until>Date.now())) throw Error('Expired');
  const key=await deriveKey(privateKey,decode(packet.peer),decode(packet.salt));
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(packet.iv),
    additionalData:new TextEncoder().encode(String(packet.until))},key,decode(packet.body));
  return new TextDecoder().decode(bytes);
}

async function start(deriveKey,open) {
  const el=id=>document.getElementById(id);
  const say=text=>{el('state').textContent=text};
  const copy=async(value,message)=>{
    try {await navigator.clipboard.writeText(value); say(message)}
    catch {say('コピーが許可されていません。Safariで開いて、もう一度試してね。')}
  };
  try {
    const kp=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveBits']);
    const pub=await crypto.subtle.exportKey('raw',kp.publicKey);
    const code=btoa(String.fromCharCode(...new Uint8Array(pub))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
    el('code').textContent=code;
    el('public').onclick=()=>copy(code,'このままタブを残して、10に貼ってね。');
    el('public').disabled=false;
    el('check').disabled=false;
    el('check').onclick=async()=>{
      el('check').disabled=true;
      try {
        const res=await fetch('/setup/packet',{cache:'no-store',redirect:'error',credentials:'omit'});
        if(res.status===204) return say('まだ準備中。10から合図が届いたら、もう一度押してね。');
        if(!res.ok) throw Error();
        const packet=await res.json();
        const token=await open(kp.privateKey,packet,deriveKey);
        el('request').hidden=true;
        el('ready').hidden=false;
        el('origin').textContent=location.origin;
        el('server').onclick=()=>copy(location.origin,'Tenfoldの「接続先」に貼ってね。');
        el('key').onclick=()=>copy(token,'Tenfoldの「受信用キー」に貼って、接続設定を保存してね。');
        say('このiPhoneで鍵を開けたよ。');
        setTimeout(()=>location.replace(location.pathname),Math.max(0,packet.until-Date.now()));
      } catch {say('このタブ用の鍵をまだ開けません。10に公開コードを渡したタブで試してね。')}
      finally {el('check').disabled=false}
    };
  } catch { say('Safariでこのページを開いてね。') }
}

export function setupResponse(path,env) {
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
  if(path==='/setup/packet'){
    let packet;
    try {packet=JSON.parse(env.PAIR_PACKET||'null')}catch{}
    if(!packet || !Number.isSafeInteger(packet.until) || packet.until<=Date.now() ||
      !['peer','salt','iv','body'].every(k=>typeof packet[k]==='string')) return new Response(null,{status:204,headers});
    const {until,peer,salt,iv,body}=packet;
    return Response.json({until,peer,salt,iv,body},{headers});
  }
  const nonce=crypto.randomUUID().replaceAll('-','');
  headers['Content-Type']='text/html; charset=utf-8';
  headers['Content-Security-Policy']="default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
  return new Response(`<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Tenfold · 受信設定</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0 auto;max-width:460px;padding:42px 24px;color:#263630;background:#f5f3e9;font:16px/1.7 system-ui,sans-serif}
header,small{font:13px monospace;letter-spacing:.17em}header{border-bottom:1px solid #afb5a9;padding-bottom:20px}
h1{font:56px Georgia,serif;letter-spacing:-.055em;margin:20px 0 26px}h2{font:24px Georgia,'Hiragino Mincho ProN',serif}
code{display:block;overflow-wrap:anywhere;background:#fffef9;padding:14px;font:14px/1.55 monospace}
button{width:100%;font:600 16px system-ui;border:none;padding:16px;border-radius:6px;margin-top:12px;background:#d3e872;color:inherit}
button+button{background:#263630;color:white}button:disabled{opacity:.45}#state{font-size:15px}
</style>
<header>FROM 10, WITH WORDS</header><h1>Tenfold <small>printing lab</small></h1>
<main id="request"><h2>手紙の受け取り準備</h2><p>このタブを開いたまま、公開コードを10に送ってね。ページを開き直すと、コードが変わります。</p>
<code id="code"></code><button id="public" disabled>公開コードをコピー</button><button id="check" disabled>鍵を受け取る</button></main>
<main id="ready" hidden><h2>Tenfold の Settings に戻ろう。</h2>
<p>下の二つを順番にコピーして、それぞれの欄に貼り付けてね。受信用キーはアプリだけに貼ってね。保存したらこのタブを閉じて大丈夫。</p>
<code id="origin"></code><button id="server">接続先をコピー</button><button id="key">受信用キーをコピー</button></main>
<p role="status" id="state"></p>
<script nonce="${nonce}">(${start.toString()})(${derive.toString()},${openPacket.toString()})</script></html>`,{headers});
}
