// Single-owner ChatGPT link. OAuth and print data use separate Durable Object IDs.
// No approval can be issued from OAuth itself. Only the owner workflow can approve
// the fingerprint of one browser's request. Never accept the receiver key here.
const callback='https://chatgpt.com/connector_platform_oauth_redirect';
const metadata='/.well-known/oauth-protected-resource';
const oauthMeta='/.well-known/oauth-authorization-server';
const bytes=s=>new TextEncoder().encode(s);
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const rand=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const hash=async s=>b64(await crypto.subtle.digest('SHA-256',bytes(s)));
const json=(value,status=200,headers={})=>Response.json(value,{status,headers:{'Cache-Control':'no-store',...headers}});
const fail=(error='invalid_request',status=400)=>json({error},status);
const scope='tenfold';
const cookie='__Host-tf-link';
const grants=['authorization_code','refresh_token'];
const validID=s=>typeof s==='string' && /^[A-Za-z0-9_-]{43}$/.test(s);
const validFP=s=>typeof s==='string' && /^[a-f0-9]{32}$/.test(s);
const validRedirect=s=>s===callback || (typeof s==='string' && /^https:\/\/chatgpt\.com\/connector\/oauth\/[a-zA-Z0-9_-]{1,160}$/.test(s));
const single=params=>new Set(params.keys()).size===Array.from(params.keys()).length;
const exactScope=s=>s===null || s===scope;
const securityHeaders={
  'Cache-Control':'no-store','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://chatgpt.com",
  'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'
};
export function challenge(origin) {
  return json({error:'Unauthorized'},401,{'WWW-Authenticate':'Bearer resource_metadata="'+origin+metadata+'/mcp", scope="'+scope+'"'});
}
async function clientID(origin,redirect,nonce,secret){
  // Stateless DCR. Bind the issued public client identifier to one exact callback.
  const key=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return nonce+'.'+b64(await crypto.subtle.sign('HMAC',key,bytes(JSON.stringify(['tenfold-dcr-v1',origin,redirect,nonce]))));
}
async function exchange(env,action,input) {
  const auth=env.PRINT_QUEUE.get(env.PRINT_QUEUE.idFromName('tenfold-oauth-v1'));
  const res=await auth.fetch('https://queue.internal/oauth/'+action,{method:'POST',body:JSON.stringify(input)});
  if(!res.ok) throw Error('Authorization storage');
  return res.json();
}
export async function linked(request,env){
  const m=/^Bearer (tf_a_[A-Za-z0-9_-]{43})$/i.exec(request.headers.get('Authorization')||'');
  if(!m || !env.PRINT_QUEUE || !env.PRODUCER_TOKEN) return false;
  return (await exchange(env,'verify',{origin:new URL(request.url).origin,token:await hash(m[1])})).ok===true;
}
function page(fp,nonce,retry=false){
  const html=`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tenfold · printing lab</title><style>
body{background:#f5f2e9;color:#24332e;max-width:31rem;margin:7vh auto;padding:0 6%;font:16px/1.8 system-ui}
small,code{font:13px monospace;letter-spacing:.1em}h1{font:normal 3.8rem/1 Georgia,serif;letter-spacing:-.05em;margin:.5em 0}
h2{font:normal 1.4rem/1.6 serif;border-top:1px solid #afb4ab;padding-top:1em}
code{background:white;display:block;text-align:center;padding:1.15em 0;letter-spacing:0;font-size:clamp(12px,3.7vw,17px);user-select:all}
button{width:100%;background:#d5e976;border:0;color:inherit;padding:1em;font:bold 16px system-ui;border-radius:4px}footer{font-size:13px}
</style><small>FROM 10, WITH WORDS</small><h1>Tenfold</h1><h2>ChatGPT と printing lab をつなぐ</h2>
<p>ChatGPT に手紙の閲覧、下書きの保存、印刷の予約と取り消しを許可します。すでに連携中の接続は、新しい接続が成功すると終了します。</p>
<p>自分で接続を始めたときだけ、下の照合番号を10に知らせてね。ほかの人から届いたリンクでは進めないでください。</p>
<code>${fp}</code><p>${retry?'承認を待っています。承認の連絡が来たら、もう一度押してね。':'10から承認の連絡が来たら、下のボタンを一度押してね。'}</p>
<form method="post"><button type="submit" name="confirm" value="${fp}">接続を許可する</button></form>
<footer><p>この操作で紙は出ません。中止するには画面を閉じてください。照合番号の有効時間は10分です。</p></footer></html>`;
  // no-referrer would force Origin: null on the consent POST. Send only the
  // origin on this page. The 303 response still suppresses all referrer data.
  return new Response(html,{headers:{...securityHeaders,'Referrer-Policy':'strict-origin','Content-Type':'text/html; charset=utf-8',
    ...(retry?{}:{'Set-Cookie':cookie+'='+nonce+'; Path=/; Max-Age=600; Secure; HttpOnly; SameSite=Lax'})}});
}
async function form(req){
  if(req.headers.get('content-type')?.split(';')[0].trim()!=='application/x-www-form-urlencoded')return null;
  const reader=req.body?.getReader();if(!reader)return null;
  const buf=new Uint8Array(16384);let at=0;
  while(true){
    const {value,done}=await reader.read();if(done)break;
    if(at+value.length>buf.length){await reader.cancel();return null}
    buf.set(value,at);at+=value.length;
  }
  const fields=new URLSearchParams(new TextDecoder().decode(buf.subarray(0,at)));
  return single(fields)?fields:null;
}
export async function oauth(request,env,admin,readJSON){
  const url=new URL(request.url),{origin,pathname:path,searchParams:q}=url;
  const post=request.method==='POST',get=request.method==='GET',resource=origin+'/mcp';
  if(get && [metadata,metadata+'/mcp'].includes(path))return json({resource,authorization_servers:[origin],
    bearer_methods_supported:['header'],scopes_supported:[scope],resource_name:'Tenfold'});
  if(get && path===oauthMeta)return json({issuer:origin,authorization_endpoint:origin+'/oauth/authorize',
    registration_endpoint:origin+'/oauth/register',token_endpoint:origin+'/oauth/token',
    response_types_supported:['code'],grant_types_supported:grants,token_endpoint_auth_methods_supported:['none'],
    authorization_response_iss_parameter_supported:true,code_challenge_methods_supported:['S256'],scopes_supported:[scope]});
  if(!env.PRODUCER_TOKEN || env.PRODUCER_TOKEN.length<32 || !env.PRINT_QUEUE)return fail('temporarily_unavailable',503);
  if(post && path==='/oauth/admin'){
    if(!await admin(request,env.PRODUCER_TOKEN))return fail('access_denied',403);
    const b=await readJSON(request);
    if(b?.action==='revoke')return json(await exchange(env,'revoke',{}));
    if(b?.action!=='approve'||!validFP(b.fingerprint))return fail();
    return json(await exchange(env,'approve',{fp:b.fingerprint,origin}));
  }
  if(post && path==='/oauth/register'){
    const b=await readJSON(request),r=b?.redirect_uris;
    if(!Array.isArray(r)||r.length!==1||!validRedirect(r[0]))return fail('invalid_redirect_uri');
    if(b.token_endpoint_auth_method && b.token_endpoint_auth_method!=='none')return fail('invalid_client_metadata');
    return json({client_id:await clientID(origin,r[0],rand(),env.PRODUCER_TOKEN),
      client_id_issued_at:Math.floor(Date.now()/1000),redirect_uris:r,client_name:'ChatGPT',grant_types:grants,
      response_types:['code'],token_endpoint_auth_method:'none',scope},201);
  }
  if((get||post) && path==='/oauth/authorize'){
    const redirect=q.get('redirect_uri'),client=q.get('client_id')||'',nonce=client.split('.')[0];
    const state=q.get('state'),pkce=q.get('code_challenge');
    if(!single(q)||url.search.length>8192||!validRedirect(redirect)||!validID(nonce)||
       client!==await clientID(origin,redirect,nonce,env.PRODUCER_TOKEN))return fail('invalid_client');
    if(!state||state.length>4096||q.get('response_type')!=='code'||!validID(pkce)||q.get('code_challenge_method')!=='S256')return fail();
    if(q.has('resource')&&q.get('resource')!==resource)return fail('invalid_target');
    if(!exactScope(q.get('scope')))return fail('invalid_scope');
    const browser=get?rand():(request.headers.get('cookie')||'').split(/;\s*/).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1);
    if(!validID(browser))return fail('expired_session',403);
    const digest=await crypto.subtle.digest('SHA-256',bytes(JSON.stringify([origin,url.search,browser])));
    const fp=Array.from(new Uint8Array(digest).slice(0,16),v=>v.toString(16).padStart(2,'0')).join('');
    if(get)return page(fp,browser);
    if(request.headers.get('origin')!==origin || (await form(request))?.get('confirm')!==fp)return fail('access_denied',403);
    const code=rand();
    if(!(await exchange(env,'authorize',{fp,client,redirect,origin,pkce,code:await hash(code)})).ok)return page(fp,browser,true);
    const target=new URL(redirect);
    target.search=new URLSearchParams({code,state,iss:origin});
    return new Response(null,{status:303,headers:{...securityHeaders,Location:target.href,
      'Set-Cookie':cookie+'=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax'}});
  }
  if(post && path==='/oauth/token'){
    const f=await form(request);if(!f)return fail();
    const grant=f.get('grant_type'),client=f.get('client_id');
    if(!grants.includes(grant))return fail('unsupported_grant_type');
    if(!client||f.has('client_secret')||request.headers.has('Authorization'))return fail('invalid_client');
    if(f.has('resource')&&f.get('resource')!==resource)return fail('invalid_target');
    if(!exactScope(f.get('scope')))return fail('invalid_scope');
    const access='tf_a_'+rand(),refresh='tf_r_'+rand();
    const data={client,origin,access:await hash(access),refresh:await hash(refresh)};
    if(grant==='authorization_code'){
      const v=f.get('code_verifier')||'';
      if(!validID(f.get('code'))||!/^[a-zA-Z0-9._~-]{43,128}$/.test(v))return fail('invalid_grant');
      Object.assign(data,{code:await hash(f.get('code')),redirect:f.get('redirect_uri'),pkce:await hash(v)});
    }else{
      const r=f.get('refresh_token')||'';
      if(!/^tf_r_[A-Za-z0-9_-]{43}$/.test(r))return fail('invalid_grant');
      data.previous=await hash(r);
    }
    if(!(await exchange(env,grant,data)).ok)return fail('invalid_grant');
    return json({token_type:'Bearer',access_token:access,expires_in:3600,refresh_token:refresh,scope});
  }
  return fail('not_found',404);
}
// All mutations of an approval, authorization code and rotating token pair are atomic.
export async function authTransaction(tx,action,d,now=Date.now()){
  const record=await tx.get('link')||{}, {approval,grant,session}=record;
  const ok={ok:true},denied={ok:false};
  switch(action){
    case 'verify':
      return session && session.origin===d.origin && session.scope===scope && session.access===d.token && session.until>now?ok:denied;
    case 'approve':
      record.approval={origin:d.origin,fp:d.fp,until:now+300000};break;
    case 'authorize':
      if(!approval||approval.origin!==d.origin||approval.fp!==d.fp||approval.until<=now)return denied;
      delete record.approval;
      record.grant={client:d.client,origin:d.origin,redirect:d.redirect,pkce:d.pkce,code:d.code,until:now+90000};break;
    case 'authorization_code':
      if(!grant||grant.until<=now||!['origin','client','code','pkce','redirect'].every(k=>grant[k]===d[k]))return denied;
      delete record.grant;
      record.session={origin:d.origin,client:d.client,scope,access:d.access,refresh:d.refresh,until:now+3600000,expires:now+90*86400000};break;
    case 'refresh_token':
      if(!session||session.expires<=now||session.origin!==d.origin||session.client!==d.client||session.refresh!==d.previous)return denied;
      Object.assign(session,{access:d.access,refresh:d.refresh,until:now+3600000,expires:now+90*86400000});break;
    case 'revoke':
      await tx.put('link',{});return ok;
    default:return denied;
  }
  await tx.put('link',record);return ok;
}
