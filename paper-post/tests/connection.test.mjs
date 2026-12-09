import test from 'node:test';
import assert from 'node:assert/strict';
import {findWriter,services,normalizeUUID} from '../connection.mjs';

test('direct lookup succeeds without broad service enumeration',async()=>{
  const writer={uuid:'ae01'};
  assert.equal(await findWriter({getPrimaryService:async id=>{assert.equal(id,services[0]);return {getCharacteristic:async()=>writer}},getPrimaryServices:()=>{throw Error('unsupported')}}),writer);
});
test('missing first service does not hide the second service',async()=>{
  const writer={uuid:'ae01'};
  assert.equal(await findWriter({getPrimaryService:async id=>{if(id===services[0])throw Error('missing');return {getCharacteristic:async()=>writer}}}),writer);
});
test('unreadable unrelated service and short UUID do not prevent discovery',async()=>{
  const writer={uuid:'AE01'};
  assert.equal(await findWriter({getPrimaryServices:async()=>[{getCharacteristics:async()=>{throw Error('denied')}},{getCharacteristics:async()=>[writer]}]}),writer);
  assert.equal(normalizeUUID('AE01'),'0000ae01-0000-1000-8000-00805f9b34fb');
});
test('no writer rejects instead of claiming ready',async()=>{
  await assert.rejects(findWriter({getPrimaryServices:async()=>[]}),/印刷用/);
});
