import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seal,derive,openPacket} from '../setup.mjs';
import worker from '../worker.mjs';
const get=(path,env={})=>worker.fetch(new Request('https://tenfold.test'+path),env);
const generate=()=>crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveBits']);
const code=async p=>Buffer.from(await crypto.subtle.exportKey('raw',p.publicKey)).toString('base64url');
test('Setup page never embeds credentials and declines missing or stale packets',async()=>{
  const env={RECEIVER_TOKEN:'s'.repeat(48),PRODUCER_TOKEN:'x'.repeat(48)};
  const r=await get('/setup',env);
  assert.equal(r.status,200);
  assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  const page=await r.text();
  for (const key of Object.values(env)) assert.ok(!page.includes(key));
  for(const value of ['','broken',JSON.stringify({until:Date.now()-1})]){
    assert.equal((await get('/setup/packet',{PAIR_PACKET:value})).status,204);
  }
});
test('Only the correct tab can read the envelope and expiry is authenticated',async()=>{
  const a=await generate(), b=await generate(), secret=crypto.randomUUID();
  const packet=await seal(await code(a),secret);
  const r=await get('/setup/packet',{PAIR_PACKET:JSON.stringify(packet)});
  assert.equal(r.headers.get('Cache-Control'),'no-store');
  const p=await r.json();
  assert.ok(!JSON.stringify(p).includes(secret));
  assert.equal(await openPacket(a.privateKey,p,derive),secret);
  await assert.rejects(openPacket(b.privateKey,p,derive));
  await assert.rejects(openPacket(a.privateKey,{...p,until:p.until+1},derive));
  await assert.rejects(openPacket(a.privateKey,{...p,until:1},derive));
  await assert.rejects(seal('invalid',secret));
});
