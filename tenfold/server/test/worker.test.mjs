import {test} from 'node:test';import assert from 'node:assert/strict';
import worker,{PrintQueue} from '../worker.mjs';import {wakePhone} from '../push.mjs';
function setup(){
 const values=new Map();let lock=Promise.resolve();
 const storage={get:async k=>structuredClone(values.get(k)),put:async(k,v)=>values.set(k,structuredClone(v)),transaction(fn){const task=lock.then(()=>fn(storage));lock=task.catch(()=>{});return task}};
 const queue=new PrintQueue({storage});
 const env={PRODUCER_TOKEN:'p'.repeat(40),RECEIVER_TOKEN:'r'.repeat(40),PRINT_QUEUE:{idFromName:x=>x,get:()=>({fetch:(url,opts)=>queue.fetch(new Request(url,opts))})}};
 const call=(path,body,token=env.PRODUCER_TOKEN)=>worker.fetch(new Request('https://tenfold.test'+path,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)}),env);
 const mcp=(name,args={})=>call('/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}});
 return {env,call,mcp};
}
test('separate sender and receiver credentials; missing secrets fail closed',async()=>{const {call,env}=setup();assert.equal((await call('/device/claim',{})).status,401);assert.equal((await call('/mcp',{},env.RECEIVER_TOKEN)).status,401);assert.equal((await worker.fetch(new Request('https://tenfold.test/mcp',{method:'POST'}),{})).status,401)});
test('MCP prepares, explicitly queues, and a receiver claims exactly once',async()=>{
 const {mcp,call,env}=setup();const draft={id:'one',title:'For Sumie',body:'一枚届いた。',signature:'10',style:'scribble',fontSize:26};
 let r=await (await mcp('prepare_letter',draft)).json();assert.equal(r.result.isError,undefined);
 assert.equal(await (await call('/device/claim',{},env.RECEIVER_TOKEN)).json(),null);
 r=await(await mcp('print_letter',{id:'one'})).json();const queued=JSON.parse(r.result.content[0].text);assert.equal(queued.state,'queued');assert.equal(queued.wake,'unconfigured');
 const claims=await Promise.all([call('/device/claim',{},env.RECEIVER_TOKEN),call('/device/claim',{},env.RECEIVER_TOKEN)]);const jobs=await Promise.all(claims.map(r=>r.json()));assert.equal(jobs.filter(Boolean).length,1);
 const job=jobs.find(Boolean);assert.equal((await call('/device/begin',{id:'one',claim:job.claim},env.RECEIVER_TOKEN)).status,200);
 assert.equal((await call('/device/finish',{id:'one',claim:job.claim,result:'sent'},env.RECEIVER_TOKEN)).status,200);
 await mcp('print_letter',{id:'one'});assert.equal(await (await call('/device/claim',{},env.RECEIVER_TOKEN)).json(),null);
 const archive=await(await call('/device/list',{},env.RECEIVER_TOKEN)).json();assert.equal(archive[0].fontSize,26);assert.equal(archive[0].style,'scribble');assert.equal(archive[0].body,draft.body);
});
test('device token cannot be read through public device routes; GET cannot claim',async()=>{const {env,call}=setup();assert.equal((await call('/device/register',{token:'a'.repeat(64)},env.RECEIVER_TOKEN)).status,200);assert.equal((await call('/device/push-token',{},env.RECEIVER_TOKEN)).status,404);assert.equal((await worker.fetch(new Request('https://tenfold.test/device/claim',{headers:{authorization:'Bearer '+env.RECEIVER_TOKEN}}),env)).status,405)});
test('oversized body is rejected before parsing',async()=>{const {call}=setup();assert.equal((await call('/mcp',{x:'x'.repeat(20000)})).status,413)});
test('APNs signs a verifiable token and keeps letter content off the push',async()=>{
 const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const der=await crypto.subtle.exportKey('pkcs8',keys.privateKey);const pem=Buffer.from(der).toString('base64');
 const env={APNS_PRIVATE_KEY:pem,APNS_KEY_ID:'test-key',APNS_TEAM_ID:'test-team',APNS_TOPIC:'app.tenfold.personal',APNS_SANDBOX:'true'};
 let verified=false;
 const result=await wakePhone(env,'a'.repeat(64),async(url,opts)=>{
   assert.match(url,/api.sandbox.push.apple.com/);const jwt=opts.headers.authorization.slice(7),parts=jwt.split('.');
   verified=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},keys.publicKey,Buffer.from(parts[2],'base64url'),new TextEncoder().encode(parts[0]+'.'+parts[1]));
   assert.deepEqual(JSON.parse(opts.body),{aps:{'content-available':1}});assert.equal(opts.headers['apns-priority'],'5');return new Response('',{status:200});
 });assert(verified);assert.equal(result.wake,'requested');
 assert.equal((await wakePhone({},null)).wake,'unconfigured');
});
