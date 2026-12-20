import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import worker,{PrintQueue} from '../worker.mjs';
import {authTransaction} from '../oauth.mjs';
const origin='https://tenfold.test',resource=origin+'/mcp',redirect_uri='https://chatgpt.com/connector_platform_oauth_redirect';
const random=()=>randomBytes(32).toString('base64url');
const hash=v=>createHash('sha256').update(v).digest('base64url');
function harness(){
  const stores=new Map(),P=random(),R=random();
  const env={PRODUCER_TOKEN:P,RECEIVER_TOKEN:R,PRINT_QUEUE:{idFromName:x=>x,get(id){
    if(!stores.has(id)){
      const data=new Map();let lock=Promise.resolve();
      const storage={get:async k=>structuredClone(data.get(k)),put:async(k,v)=>data.set(k,structuredClone(v)),transaction(fn){
        const t=lock.then(()=>fn(storage));lock=t.catch(()=>{});return t;
      }};
      const obj=new PrintQueue({storage});
      stores.set(id,{data,fetch:(url,opts)=>obj.fetch(new Request(url,opts))});
    }
    return stores.get(id);
  }}};
  const get=(url,opts)=>worker.fetch(new Request(origin+url,opts),env);
  const post=(url,b,token)=>get(url,{method:'POST',headers:{'Content-Type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(b)});
  const rpc=(token,method='tools/list',params={})=>post('/mcp',{jsonrpc:'2.0',id:1,method,params},token);
  const token=b=>get('/oauth/token',{method:'POST',body:new URLSearchParams(b)});
  const issue=async()=>{
    const dcr=await post('/oauth/register',{redirect_uris:[redirect_uri],token_endpoint_auth_method:'none'});
    assert.equal(dcr.status,201);
    const {client_id}=await dcr.json(),code_verifier=random(),state=random();
    const args={client_id,redirect_uri,resource,scope:'tenfold',response_type:'code',state,code_challenge_method:'S256',code_challenge:hash(code_verifier)};
    const url='/oauth/authorize?'+new URLSearchParams(args),r=await get(url);
    assert.equal(r.status,200);
    assert.equal(r.headers.get('referrer-policy'),'strict-origin');
    const cookie=r.headers.get('set-cookie').split(';')[0],html=await r.text(),fingerprint=html.match(/<code>([a-f0-9]{32})<\/code>/)[1];
    assert.ok(![P,R,code_verifier,cookie,state].some(s=>html.includes(s)));
    const consent=(target=url,from=origin)=>get(target,{method:'POST',headers:{cookie,origin:from},body:new URLSearchParams({confirm:fingerprint})});
    const approve=(k=P)=>post('/oauth/admin',{action:'approve',fingerprint},k);
    const link=async()=>{
      assert.equal((await approve()).status,200);
      const result=await consent();assert.equal(result.status,303);
      assert.equal(result.headers.get('referrer-policy'),'no-referrer');
      const u=new URL(result.headers.get('location'));
      assert.equal(u.origin+u.pathname,redirect_uri);assert.equal(u.searchParams.get('iss'),origin);assert.equal(u.searchParams.get('state'),state);
      return {grant_type:'authorization_code',code:u.searchParams.get('code'),client_id,redirect_uri,code_verifier,resource};
    };
    return {consent,approve,url,link,args};
  };
  return {stores,issue,P,R,token,get,post,rpc};
}
test('resource discovery and MCP challenge, no anonymous access',async()=>{
  const {get,post,rpc,P,R}=harness();
  assert.equal((await (await get('/.well-known/oauth-protected-resource/mcp')).json()).resource,resource);
  assert.equal((await (await get('/.well-known/oauth-authorization-server')).json()).issuer,origin);
  const r=await rpc();assert.equal(r.status,401);assert.match(r.headers.get('www-authenticate'),/oauth-protected-resource\/mcp/);
  assert.equal((await rpc(R)).status,401);
  const tools=(await (await rpc(P)).json()).result.tools;
  assert.equal(tools.length,4);assert.deepEqual(tools.filter(t=>t.annotations.readOnlyHint).map(t=>t.name),['list_letters']);
  assert.ok(tools.every(t=>t.securitySchemes[0].type==='oauth2'));
  assert.equal((await post('/oauth/register',{redirect_uris:[redirect_uri+'.invalid']})).status,400);
  assert.equal((await post('/device/oauth/approve',{},R)).status,404);
});
test('approval binds a single browser, redirect, PKCE and resource',async()=>{
  const {issue,get,R}=harness(),a=await issue(),b=await issue();
  assert.equal((await a.approve(R)).status,403);
  assert.equal((await a.consent()).headers.get('location'),null);
  assert.equal((await a.approve()).status,200);
  assert.equal((await b.consent()).headers.get('location'),null);
  assert.equal((await a.consent(a.url,'null')).status,403);
  assert.equal((await a.consent(a.url,'https://other.invalid')).status,403);
  assert.equal((await a.consent(a.url+'&state=changed')).status,400);
  for(const variants of [{resource:'https://other.invalid'},{redirect_uri:'https://other.invalid'},{code_challenge_method:'plain'},{scope:'admin'}])
    assert.equal((await get('/oauth/authorize?'+new URLSearchParams({...a.args,...variants}))).status,400);
  assert.equal((await a.consent()).status,303);
  assert.equal((await a.consent()).headers.get('location'),null);
});
test('code and refresh are single-use; private letter queue stays empty after linking and discovery',async()=>{
  const {issue,post,rpc,token,P,R,stores}=harness(),a=await issue(),grant=await a.link();
  for(const bad of [{code_verifier:random()},{redirect_uri:'https://other.invalid'},{client_id:random()},{resource:'https://other.invalid'}])
    assert.equal((await token({...grant,...bad})).status,400);
  const results=await Promise.all([token(grant),token(grant)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,400]);
  const {access_token:t,refresh_token:r}=await results.find(v=>v.ok).json();
  assert.ok(t && r);assert.equal((await rpc(t)).status,200);
  assert.equal((await post('/device/list',{},t)).status,401);
  assert.equal((await a.approve(t)).status,403);
  assert.equal((await rpc(r)).status,401);
  const init=await rpc(t,'initialize',{protocolVersion:'2025-11-25'});
  assert.equal((await init.json()).result.protocolVersion,'2025-11-25');
  assert.equal((await (await rpc(t,'tools/call',{name:'list_letters',arguments:{}})).json()).result.content[0].text,'[]');
  assert.deepEqual(await (await post('/device/list',{},R)).json(),[]);
  const saved=JSON.stringify(stores.get('tenfold-oauth-v1').data.get('link'));
  for(const key of [t,r,P,R,grant.code,grant.code_verifier])assert.ok(!saved.includes(key));
  const refresh={grant_type:'refresh_token',client_id:grant.client_id,refresh_token:r};
  assert.equal((await token({...refresh,client_id:random()})).status,400);
  const updated=await (await token(refresh)).json();assert.ok(updated.access_token);
  assert.equal((await token(refresh)).status,400);
  assert.equal((await rpc(t)).status,401);
  assert.equal((await rpc(updated.access_token)).status,200);
  assert.equal((await post('/oauth/admin',{action:'revoke'},P)).status,200);
  assert.equal((await rpc(updated.access_token)).status,401);
  assert.equal((await token({...refresh,refresh_token:updated.refresh_token})).status,400);
  assert.equal((await rpc(P)).status,200);
});
test('expired owner approval, code, access and refresh cannot be used',async()=>{
  const tx={get:async()=>({approval:{until:1,origin,fp:'fp'},grant:{until:1,origin},session:{origin,scope:'tenfold',until:1,expires:1}})};
  for(const action of ['authorize','authorization_code','verify','refresh_token'])
    assert.equal((await authTransaction(tx,action,{origin,fp:'fp'},2)).ok,false);
});
