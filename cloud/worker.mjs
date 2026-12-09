const enc=new TextEncoder();
export const hex=buffer=>[...new Uint8Array(buffer)].map(v=>v.toString(16).padStart(2,'0')).join('');
const sha=async value=>hex(await crypto.subtle.digest('SHA-256',typeof value==='string'?enc.encode(value):value));
const json=(value,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const key=(env,p)=>`${env.PREFIX||'sarv/'}${p}`;
const read=async(env,p)=>{const r=await env.BUCKET.get(key(env,p));return r?{data:await r.json(),etag:r.etag}:null};
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
async function signature(env,value){const k=await crypto.subtle.importKey('raw',enc.encode(env.SESSION_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(value))))}
async function cookieRole(request,env,role){
 const raw=(request.headers.get('cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith('sarv_'+role+'='))?.split('=')[1];
 if(!raw)return false;const [expires,sig]=raw.split('.');return Number(expires)>Date.now()&&sig===await signature(env,role+'.'+expires);
}
async function role(request,env){if(await cookieRole(request,env,'edit'))return 'edit';if(await cookieRole(request,env,'view'))return 'view';return ''}
function assets(state){const found=new Set();function visit(v){if(!v||typeof v!=='object')return;if(v.$asset){if(!/^[a-f0-9]{64}$/.test(v.$asset)||typeof v.type!=='string')throw Error('Invalid media reference');found.add(v.$asset)}else for(const c of Object.values(v))visit(c)}visit(state);return found}
function validState(state){
 if(!state||typeof state!=='object'||!Array.isArray(state.tracks)||state.tracks.length<1||state.tracks.some(t=>!t||typeof t!=='object'||Array.isArray(t))||!Array.isArray(state.photos)||state.photos.length>1000)throw Error('Invalid studio data');
 if(typeof state.note!=='string'||state.note.length>12000)throw Error('Invalid letter');
 const text=JSON.stringify(state);if(text.length>2*1024*1024||text.includes('data:audio/')||text.includes('data:image/'))throw Error('Upload media before saving');
 return assets(state);
}
export default {async fetch(request,env){
 try{
  const url=new URL(request.url),p=url.pathname,method=request.method;
  if(p==='/api/health')return json({ok:true,version:'1.0.0'});
  if(p.startsWith('/api/')&&!['GET','HEAD'].includes(method)&&request.headers.get('Origin')!==url.origin)return json({error:'Open your studio link to continue.'},403);
  if(p==='/api/session'&&method==='POST'){
   if(Number(request.headers.get('Content-Length'))>1024)return json({error:'Invalid key'},400);
   const {token}=await request.json();if(typeof token!=='string'||token.length>256)return json({error:'Invalid key'},401);
   const h=await sha(token),r=h===env.EDIT_KEY_HASH?'edit':h===env.VIEW_KEY_HASH?'view':'';
   if(!r)return json({error:'Please use your private studio or gift link.'},401);
   const exp=String(Date.now()+30*86400000),sig=await signature(env,r+'.'+exp);
   return json({role:r},200,{'Set-Cookie':`sarv_${r}=${exp}.${sig}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000`});
  }
  const who=await role(request,env);
  if(p==='/api/session'&&method==='GET')return json({role:who},who?200:401);
  if(p.startsWith('/api/')){
   if(!who)return json({error:'Open your private link to continue.'},401);
   const viewerRead=(p==='/api/gift'||p.startsWith('/api/assets/'))&&method==='GET';
   if(who!=='edit'&&!viewerRead)return json({error:'This gift is read only.'},403);
   if(p==='/api/links'&&method==='GET')return json({edit:url.origin+'/studio#key='+env.EDIT_KEY});
   if(p==='/api/state'&&method==='GET'){
    const current=await read(env,'current.json');return current?json({...current.data,version:current.etag},200,{ETag:current.etag}):json({state:null,revision:null,version:'none'},200,{ETag:'none'});
   }
   if(p==='/api/state'&&method==='PUT'){
    if(Number(request.headers.get('Content-Length'))>2*1024*1024)return json({error:'Studio data is too large'},413);
    const payload=await request.text();if(payload.length>2*1024*1024)return json({error:'Studio data is too large'},413);
    const {state}=JSON.parse(payload),refs=validState(state),expected=request.headers.get('If-Match');
    if(!expected)return json({error:'Reload before saving'},428);
    const current=await env.BUCKET.head(key(env,'current.json'));
    if((current?.etag||'none')!==expected)return json({error:'Another device has saved changes. Your copy is still on this device.'},409);
    for(const id of refs)if(!await env.BUCKET.head(key(env,'assets/'+id)))return json({error:'A file is still uploading. Please retry.'},422);
    const value={state:{...state,gift:false},revision:String(9999999999999-Date.now())+'-'+crypto.randomUUID(),savedAt:new Date().toISOString()};
    const body=JSON.stringify(value);
    // Each version is immutable. Even a racing save cannot destroy either version.
    await env.BUCKET.put(key(env,'revisions/'+value.revision+'.json'),body,{httpMetadata:{contentType:'application/json'}});
    const saved=await env.BUCKET.put(key(env,'current.json'),body,{onlyIf:expected==='none'?{etagDoesNotMatch:'*'}:{etagMatches:expected},httpMetadata:{contentType:'application/json'}});
    if(!saved)return json({error:'Another device saved first. Your work is kept on this device.'},409);
    return json({revision:value.revision,savedAt:value.savedAt,version:saved.etag},200,{ETag:saved.etag});
   }
   if(p==='/api/versions'&&method==='GET'){
    const prefix=key(env,'revisions/'),list=await env.BUCKET.list({prefix,limit:1000});
    return json({versions:list.objects.map(o=>({id:o.key.slice(prefix.length,-5),savedAt:o.uploaded})).sort((a,b)=>new Date(b.savedAt)-new Date(a.savedAt)).slice(0,100),more:list.truncated});
   }
   if(p.startsWith('/api/versions/')&&method==='GET'){
    const id=p.slice(14);if(!/^\d{13}-[\da-f-]{36}$/.test(id))return json({error:'Invalid version'},400);
    const v=await read(env,'revisions/'+id+'.json');return v?json(v.data):json({error:'Version not found'},404);
   }
   if(p==='/api/publish'&&method==='POST'){
    const current=await read(env,'current.json');if(!current)return json({error:'Save your studio first.'},409);
    if(request.headers.get('If-Match')!==current.etag)return json({error:'Save the latest changes before creating the gift.'},409);
    const gift={...current.data,state:{...current.data.state,gift:true}};
    gift.state.previousNote='';gift.state.previousSig='';
    if(gift.state.opening)gift.state.opening={...gift.state.opening,photos:(gift.state.opening.photos||[]).slice(0,7),photoComments:(gift.state.opening.photoComments||[]).slice(0,7)};
    await env.BUCKET.put(key(env,'gift.json'),JSON.stringify(gift),{httpMetadata:{contentType:'application/json'}});
    return json({url:url.origin+'/gift#key='+env.VIEW_KEY,revision:gift.revision});
   }
   if(p==='/api/gift'&&method==='GET'){const v=await read(env,'gift.json');return v?json(v.data):json({error:'This birthday gift is not ready yet.'},404)}
   const asset=/^\/api\/assets\/([a-f0-9]{64})$/.exec(p);
   if(asset){
    const id=asset[1],path=key(env,'assets/'+id);
    if(method==='GET'){
     if(who==='view'){const gift=await read(env,'gift.json');if(!gift||!assets(gift.data.state).has(id))return json({error:'File not found'},404)}
     const item=await env.BUCKET.get(path);if(!item)return json({error:'File not found'},404);
     return new Response(item.body,{headers:{'Content-Type':item.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff'}});
    }
    if(method==='PUT'){
     const type=request.headers.get('Content-Type')||'';
     if(!/^(image\/(jpeg|png|webp|gif|avif)|audio\/[a-z0-9.+-]+|application\/(ogg|octet-stream))$/i.test(type))return json({error:'Use an image or audio file.'},415);
     if(Number(request.headers.get('Content-Length'))>40*1024*1024)return json({error:'Use a file under 40 MB.'},413);
     const bytes=await request.arrayBuffer();if(bytes.byteLength>40*1024*1024)return json({error:'Use a file under 40 MB.'},413);
     if(await sha(bytes)!==id)return json({error:'File transfer incomplete. Please retry.'},400);
     if(!await env.BUCKET.head(path))await env.BUCKET.put(path,bytes,{httpMetadata:{contentType:type}});
     return json({id});
    }
   }
   return json({error:'Not found'},404);
  }
  if(!['GET','HEAD'].includes(method))return new Response('Method not allowed',{status:405});
  if(p==='/')return Response.redirect(url.origin+'/studio',302);
  if(!['/studio','/gift'].includes(p))return new Response('Not found',{status:404});
  const app=await env.BUCKET.get(key(env,'app/index.html'));if(!app)return new Response('Studio is being prepared.',{status:503});
  return new Response(method==='HEAD'?null:app.body,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'}});
 }catch(error){return json({error:'The request could not finish. Please try again.'},500)}
}};
