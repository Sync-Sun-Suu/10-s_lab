import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';

test('actual Worker and SQLite queue preserve a letter across restart and do not print it twice',async()=>{
  const root=dirname(dirname(fileURLToPath(import.meta.url)));
  const disk=await mkdtemp(join(tmpdir(),'tenfold-runtime-'));
  // Test-only credentials, generated here; no live accounts or APNs are contacted.
  const producer=crypto.randomUUID()+crypto.randomUUID(),receiver=crypto.randomUUID()+crypto.randomUUID();
  let runtime;
  const start=()=>new Miniflare({...convertV4MiniflareOptions({name:'tenfold-test',modules:['worker.mjs','queue.mjs','push.mjs','setup.mjs','oauth.mjs'].map(file=>({type:'ESModule',path:join(root,file)})),modulesRoot:root,
    compatibilityDate:'2026-12-01',bindings:{PRODUCER_TOKEN:producer,RECEIVER_TOKEN:receiver},
    durableObjects:{PRINT_QUEUE:{className:'PrintQueue',useSQLite:true}}}),resourcePersistencePath:disk});
  const post=(path,body,key)=>runtime.dispatchFetch('https://tenfold.test'+path,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const device=(action,body={})=>post('/device/'+action,body,receiver);
  const tool=async(name,args={})=>{
    const response=await post('/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}},producer);
    assert.equal(response.status,200);
    const value=await response.json();assert(!value.result.isError,value.result.content?.[0]?.text);
    return JSON.parse(value.result.content[0].text);
  };
  try {
    runtime=start();
    assert.equal((await post('/device/claim',{},producer)).status,401);
    assert.equal((await post('/mcp',{},receiver)).status,401);
    const draft={id:'runtime-proof',title:'紙へ',body:'文字から、一枚へ。',signature:'',style:'handletter',fontSize:26,design:'together',paperDate:'2026-12-10'};
    await tool('prepare_letter',draft);
    assert.equal(await (await device('claim')).json(),null);
    const queued=await tool('print_letter',{id:draft.id});
    assert.equal(queued.state,'queued');assert.equal(queued.wake,'unconfigured');
    await runtime.dispose();runtime=start();
    const candidates=await Promise.all(Array.from({length:4},async()=> (await device('claim')).json()));
    assert.equal(candidates.filter(Boolean).length,1);
    const job=candidates.find(Boolean);
    for(const [key,value] of Object.entries(draft))assert.equal(job[key],value);
    assert.equal((await device('begin',{id:job.id,claim:'wrong'})).status,409);
    assert.equal((await device('begin',{id:job.id,claim:job.claim})).status,200);
    assert.equal((await device('finish',{id:job.id,claim:job.claim,result:'sent'})).status,200);
    await runtime.dispose();runtime=start();
    assert.equal((await tool('print_letter',{id:job.id})).state,'sent');
    assert.equal(await (await device('claim')).json(),null);
    const archive=await (await device('list')).json();
    assert.equal(archive[0].state,'sent');assert.equal(archive[0].signature,'');assert.equal(archive[0].body,draft.body);
    assert.equal(archive[0].claim,undefined);
    await tool('prepare_letter',{...draft,id:'unrenderable'});
    await tool('print_letter',{id:'unrenderable'});
    const rejected=await (await device('claim')).json();
    assert.equal((await device('reject',{id:rejected.id,claim:rejected.claim,error:'Too long'})).status,200);
    await tool('prepare_letter',{...draft,id:'after-rejection'});
    await tool('print_letter',{id:'after-rejection'});
    assert.equal((await (await device('claim')).json()).id,'after-rejection');
  } finally {await runtime?.dispose();await rm(disk,{recursive:true,force:true});}
});
