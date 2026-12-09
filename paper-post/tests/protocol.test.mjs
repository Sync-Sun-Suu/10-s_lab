import {test} from 'node:test';import assert from 'node:assert/strict';
import {crc8,command,lzoLiteral,imageCommands,transmit,WIDTH} from '../x6h.mjs';
import {wrap} from '../letter.mjs';
test('CRC-8 standard check vector and little-endian frame',()=>{
 assert.equal(crc8(new TextEncoder().encode('123456789')),0xf4);
 const payload=Uint8Array.of(64,0),f=command(0xa1,payload);
 assert.deepEqual([...f.slice(0,8)],[81,120,161,0,2,0,64,0]);assert.equal(f[8],crc8(payload));assert.equal(f[9],255);
});
test('all rows, including final row, are packed with leading white padding',()=>{
 for(const height of [1,19,20,21,40]){
  const pixels=new Uint8Array(WIDTH*height);pixels[pixels.length-1]=240;
  const frames=[...imageCommands(pixels)];assert.equal(frames.at(-1)[2],0xa1);
  assert.equal(frames.slice(0,-1).reduce((n,f)=>n+f[6]+f[7]*256,0),(height+1)*WIDTH/2);
  assert.equal(frames.length,Math.ceil((height+1)/20)+1);
 }
 assert.throws(()=>[...imageCommands(new Uint8Array(383))]);assert.throws(()=>[...imageCommands(new Uint8Array(WIDTH*2401))]);
});
test('transport writes bounded chunks once; a failure is never retried',async()=>{
 const pixels=new Uint8Array(WIDTH),writes=[];let progress=0;
 const c={properties:{writeWithoutResponse:true},writeValueWithoutResponse:async b=>writes.push(b)};
 await transmit(c,pixels,{pause:async()=>{},onProgress:p=>progress=p});
 assert(writes.every(b=>b.length<=20));assert.deepEqual(Buffer.concat(writes.map(b=>Buffer.from(b))),Buffer.concat([...imageCommands(pixels)].map(b=>Buffer.from(b))));assert.equal(progress,1);
 let count=0;await assert.rejects(transmit({properties:{write:true},writeValueWithResponse:async()=>{count++;throw Error('Disconnected')}},pixels,{pause:async()=>{}}));assert.equal(count,1);
});
test('cancel stops future packets and does not resend already written bytes',async()=>{
 const abort=new AbortController();let count=0;
 await assert.rejects(transmit({properties:{write:true},writeValueWithResponse:async()=>{count++;abort.abort()}},new Uint8Array(WIDTH),{signal:abort.signal,pause:async()=>{}}),{name:'AbortError'});assert.equal(count,1);
});
test('Japanese and emoji wrapping preserves graphemes and blank lines',()=>{
 const text='あいうえお\n\n家族👨‍👩‍👧‍👦です';const lines=wrap(text,s=>[...new Intl.Segmenter('ja',{granularity:'grapheme'}).segment(s)].length,3);
 assert.deepEqual(lines,['あいう','えお','','家族👨‍👩‍👧‍👦','です']);
});
