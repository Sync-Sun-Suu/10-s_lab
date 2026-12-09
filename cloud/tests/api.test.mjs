import {test} from 'node:test';import assert from 'node:assert/strict';import worker,{hex} from '../worker.mjs';
const digest=async value=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
class Bucket{
 items=new Map();count=0;
 async get(key){const o=this.items.get(key);return o?{...o,body:o.bytes,json:async()=>JSON.parse(new TextDecoder().decode(o.bytes))}:null}
 async head(key){const v=this.items.get(key);return v?{...v}:null}
 async put(key,value,options={}){const prior=this.items.get(key),c=options.onlyIf;if(c?.etagMatches&&prior?.etag!==c.etagMatches)return null;if(c?.etagDoesNotMatch==='*'&&prior)return null;const bytes=typeof value==='string'?new TextEncoder().encode(value):new Uint8Array(value);const o={key,bytes,etag:String(++this.count),uploaded:new Date(),httpMetadata:options.httpMetadata};this.items.set(key,o);return {...o}}
 async list({prefix}){return {objects:[...this.items.values()].filter(v=>v.key.startsWith(prefix)).sort((a,b)=>a.key.localeCompare(b.key)),truncated:false}}
}
async function fixture(){const env={BUCKET:new Bucket(),EDIT_KEY:'edit-secret',VIEW_KEY:'view-secret',EDIT_KEY_HASH:await digest('edit-secret'),VIEW_KEY_HASH:await digest('view-secret'),SESSION_SECRET:'test-session-secret'};const call=(path,method='GET',data=null,cookie='',headers={})=>worker.fetch(new Request('https://test.local'+path,{method,headers:{Origin:'https://test.local',Cookie:cookie,...headers},body:data===null?null:typeof data==='string'?data:JSON.stringify(data)}),env);const login=async token=>{const r=await call('/api/session','POST',{token});return r.headers.get('set-cookie').split(';')[0]};return {env,call,editor:await login(env.EDIT_KEY),viewer:await login(env.VIEW_KEY)}}
const state=()=>({tracks:Array.from({length:20},()=>({video:'',audio:'',title:''})),photos:[],note:'Happy Birthday',opening:{},cover:{src:'',cap:''}});
test('private access, save conflict, immutable recovery and frozen gift',async()=>{
 const {env,call,editor,viewer}=await fixture();
 assert.equal((await call('/api/state')).status,401);assert.equal((await call('/api/state','GET',null,viewer)).status,403);
 const read=await call('/api/state','GET',null,editor);assert.equal(read.headers.get('etag'),'none');
 const s=state();s.note='First';let r=await call('/api/state','PUT',{state:s},editor,{'If-Match':'none'});assert.equal(r.status,200);const etag=r.headers.get('etag');const v1=await r.json();
 s.note='Second';r=await call('/api/state','PUT',{state:s},editor,{'If-Match':etag});assert.equal(r.status,200);const etag2=r.headers.get('etag');
 s.note='Stale device';assert.equal((await call('/api/state','PUT',{state:s},editor,{'If-Match':etag})).status,409);
 assert.equal((await (await call('/api/state','GET',null,editor)).json()).state.note,'Second');
 assert.equal((await (await call('/api/versions/'+v1.revision,'GET',null,editor)).json()).state.note,'First');
 assert.equal((await call('/api/publish','POST',null,viewer)).status,403);assert.equal((await call('/api/publish','POST',null,editor,{'If-Match':etag2})).status,200);
 s.note='Private next draft';assert.equal((await call('/api/state','PUT',{state:s},editor,{'If-Match':etag2})).status,200);
 const gift=await (await call('/api/gift','GET',null,viewer)).json();assert.equal(gift.state.note,'Second');assert.equal(gift.state.gift,true);
 assert.equal((await call('/api/versions','GET',null,viewer)).status,403);
 assert.equal((await call('/api/state','PUT',{state:state()},editor,{'If-Match':'none',Origin:'https://evil.test'})).status,403);
 assert.equal((await call('/api/state','PUT',{state:{note:'broken'}},editor,{'If-Match':'none'})).status,500);
 assert.ok(env.BUCKET.items.size>=5);
});
test('files are verified and retained; unpublished files stay private',async()=>{
 const {call,editor,viewer}=await fixture();const id=await digest('wave bytes');
 assert.equal((await call('/api/assets/'+id,'PUT','wrong bytes',editor,{'Content-Type':'audio/wav'})).status,400);
 assert.equal((await call('/api/assets/'+id,'PUT','wave bytes',editor,{'Content-Type':'audio/wav'})).status,200);
 assert.equal(await (await call('/api/assets/'+id,'GET',null,editor)).text(),'wave bytes');
 assert.equal((await call('/api/assets/'+id,'GET',null,viewer)).status,404);
 const s=state();s.tracks[0].audio={$asset:id,type:'audio/wav'};const save=await call('/api/state','PUT',{state:s},editor,{'If-Match':'none'});
 assert.equal(save.status,200);await call('/api/publish','POST',null,editor,{'If-Match':save.headers.get('etag')});
 assert.equal(await (await call('/api/assets/'+id,'GET',null,viewer)).text(),'wave bytes');
});
test('gift excludes legacy hidden letter slots while the editor retains them',async()=>{
 const {call,editor,viewer}=await fixture();
 const visible=await digest('visible photo'),hidden=await digest('legacy hidden photo');
 for(const [id,body] of [[visible,'visible photo'],[hidden,'legacy hidden photo']])assert.equal((await call('/api/assets/'+id,'PUT',body,editor,{'Content-Type':'image/png'})).status,200);
 const ref=id=>({$asset:id,type:'image/png'}),s=state();
 s.previousNote='Private earlier letter';s.previousSig='Private signature';
 s.opening={photos:[ref(visible),'','','','','','',ref(hidden),''],photoComments:['Visible note','','','','','','','Hidden legacy note','']};
 const save=await call('/api/state','PUT',{state:s},editor,{'If-Match':'none'});assert.equal(save.status,200);
 assert.equal((await call('/api/publish','POST',null,editor,{'If-Match':(await save.json()).version})).status,200);
 const gift=(await (await call('/api/gift','GET',null,viewer)).json()).state;
 assert.equal(gift.opening.photos.length,7);assert.equal(gift.opening.photoComments.length,7);assert.equal(gift.previousNote,'');assert.equal(gift.previousSig,'');
 assert.equal((await call('/api/assets/'+visible,'GET',null,viewer)).status,200);
 assert.equal((await call('/api/assets/'+hidden,'GET',null,viewer)).status,404);
 const draft=(await (await call('/api/state','GET',null,editor)).json()).state;
 assert.equal(draft.opening.photos.length,9);assert.equal(draft.opening.photoComments[7],'Hidden legacy note');assert.equal(draft.previousNote,'Private earlier letter');
 assert.equal((await call('/api/assets/'+hidden,'GET',null,editor)).status,200);
});

test('added songs survive saves, history and gift updates beyond thirty',async()=>{
 const {call,editor,viewer}=await fixture();const s=state();
 let r=await call('/api/state','PUT',{state:s},editor,{'If-Match':'none'});assert.equal(r.status,200);const initial=await r.json();
 s.tracks.push(...Array.from({length:12},(_,i)=>({title:'Added '+(i+21),video:'dQw4w9WgXcQ',audio:'',lyrics:'New lyrics '+i})));
 r=await call('/api/state','PUT',{state:s},editor,{'If-Match':initial.version});assert.equal(r.status,200);const added=await r.json();
 assert.deepEqual((await (await call('/api/state','GET',null,editor)).json()).state.tracks,s.tracks);
 assert.equal((await (await call('/api/versions/'+initial.revision,'GET',null,editor)).json()).state.tracks.length,20);
 assert.equal((await call('/api/state','PUT',{state:state()},editor,{'If-Match':initial.version})).status,409);
 assert.equal((await call('/api/publish','POST',null,editor,{'If-Match':added.version})).status,200);
 s.tracks.push({title:'Later song',audio:'',video:''});
 r=await call('/api/state','PUT',{state:s},editor,{'If-Match':added.version});assert.equal(r.status,200);const later=await r.json();
 assert.equal((await (await call('/api/gift','GET',null,viewer)).json()).state.tracks.length,32);
 await call('/api/publish','POST',null,editor,{'If-Match':later.version});
 assert.equal((await (await call('/api/gift','GET',null,viewer)).json()).state.tracks.length,33);
 for(const tracks of [[],[null],[[]]]){
  const invalid=await call('/api/state','PUT',{state:{...s,tracks}},editor,{'If-Match':later.version});assert.notEqual(invalid.status,200);
 }
 assert.deepEqual((await (await call('/api/state','GET',null,editor)).json()).state.tracks,s.tracks);
});
