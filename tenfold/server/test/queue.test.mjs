import {test} from 'node:test';import assert from 'node:assert/strict';
import {transition} from '../queue.mjs';
const letter={id:'first',title:'For Sumie',body:'一枚、届いた。',signature:'10',style:'letter'};
const session=()=>{let s;return (a,i={},time=1000)=>{const r=transition(s,a,i,time);s=r.state;return r.result}};
test('a letter that cannot render is archived as failed and does not block the next letter',()=>{
 const q=session();q('prepare',letter);q('print',{id:'first'});q('claim',{claim:'A'});
 assert.throws(()=>q('reject',{id:'first',claim:'wrong',error:'Too long'}),/match/);
 q('reject',{id:'first',claim:'A',error:'Too long'});
 assert.equal(q('list')[0].state,'failed');assert.equal(q('list')[0].error,'Too long');
 assert.equal(q('print',{id:'first'}).state,'failed');
 q('prepare',{...letter,id:'next'});q('print',{id:'next'});assert.equal(q('claim',{claim:'B'}).id,'next');
 q('begin',{id:'next',claim:'B'});
 assert.throws(()=>q('reject',{id:'next',claim:'B',error:'Too long'}),/unstarted/);
});
test('preparing is not printing; duplicate IDs do not produce duplicate jobs',()=>{const q=session();assert.equal(q('prepare',letter).state,'draft');assert.equal(q('claim',{claim:'A'}),null);q('prepare',letter);q('print',{id:'first'});q('print',{id:'first'});assert.equal(q('list').length,1);assert.throws(()=>q('prepare',{...letter,body:'different'}),/another/)});
test('only one receiver can claim; wrong claims cannot start printing',()=>{const q=session();q('prepare',letter);q('print',{id:'first'});q('claim',{claim:'A'});assert.equal(q('claim',{claim:'B'}),null);assert.throws(()=>q('begin',{id:'first',claim:'B'}),/match/);assert.equal(q('begin',{id:'first',claim:'A'}).state,'sending')});
test('claim expiry can retry before sending; sending expiry cannot retry paper',()=>{const q=session();q('prepare',letter);q('print',{id:'first'});q('claim',{claim:'A'});assert.equal(q('claim',{claim:'B'},62000).claim,'B');q('begin',{id:'first',claim:'B'},62001);assert.equal(q('claim',{claim:'C'},700000),null);assert.equal(q('list',{},700000)[0].state,'uncertain');assert.equal(q('print',{id:'first'},700000).state,'uncertain')});
test('uncertain paper blocks later jobs until explicitly resolved',()=>{const q=session();q('prepare',letter);q('print',{id:'first'});q('claim',{claim:'A'});q('begin',{id:'first',claim:'A'});q('finish',{id:'first',claim:'A',result:'uncertain'});q('prepare',{...letter,id:'next'});q('print',{id:'next'});assert.equal(q('claim',{claim:'B'}),null);q('resolve',{id:'first',result:'cancelled'});assert.equal(q('claim',{claim:'B'}).id,'next')});
test('finish is idempotent; sent is never requeued',()=>{const q=session();q('prepare',letter);q('print',{id:'first'});q('claim',{claim:'A'});q('begin',{id:'first',claim:'A'});q('finish',{id:'first',claim:'A',result:'sent'});assert.equal(q('finish',{id:'first',claim:'A',result:'sent'}).state,'sent');q('print',{id:'first'});assert.equal(q('claim',{claim:'B'}),null)});
test('only valid typography and bounded content enters the queue',()=>{const q=session();for(const change of [{style:'unknown'},{body:'x'.repeat(1501)},{id:'../x'}])assert.throws(()=>q('prepare',{...letter,...change}));});
test('handwriting and size survive printing, serialization and archive recovery',()=>{
 let state;
 const q=(action,input={})=>{const result=transition(state,action,input,1000);state=JSON.parse(JSON.stringify(result.state));return result.result};
 q('prepare',{...letter,style:'scribble',fontSize:30});q('print',{id:letter.id});q('claim',{claim:'A'});q('begin',{id:letter.id,claim:'A'});q('finish',{id:letter.id,claim:'A',result:'sent'});
 const restored=transition(JSON.parse(JSON.stringify(state)),'list',{},2000).result[0];
 assert.equal(restored.body,letter.body);assert.equal(restored.signature,letter.signature);assert.equal(restored.style,'scribble');assert.equal(restored.fontSize,30);assert.equal(restored.state,'sent');assert.equal(restored.claim,undefined);
 assert.throws(()=>q('prepare',{...letter,style:'scribble',fontSize:18}),/another/);
});
test('legacy letters get the regular size; invalid sizes cannot enter the queue',()=>{
 const q=session();assert.equal(q('prepare',letter).fontSize,22);assert.equal(q('prepare',{...letter,fontSize:22}).fontSize,22);
 for(const fontSize of [0,23,22.5,'22',null,100000])assert.throws(()=>q('prepare',{...letter,id:'invalid',fontSize}),/font size/);
 const old={jobs:[{...letter,state:'sent'}]};assert.equal(transition(old,'list',{},1000).result[0].fontSize,22);
});

test('digital type and paper design persist through delivery and archive; legacy is plain',()=>{
 const q=session();q('prepare',{...letter,style:'digital',design:'grid'});q('print',{id:letter.id});
 const job=q('claim',{claim:'A'});assert.equal(job.style,'digital');assert.equal(job.design,'grid');
 q('begin',{id:letter.id,claim:'A'});q('finish',{id:letter.id,claim:'A',result:'sent'});
 assert.equal(q('list')[0].design,'grid');
 assert.throws(()=>q('prepare',{...letter,style:'digital',design:'frame'}),/another/);
 for(const design of ['unknown',null,123])assert.throws(()=>q('prepare',{...letter,id:'invalid',design}),/paper design/);
 assert.equal(transition({jobs:[{...letter,state:'sent'}]},'list',{},1000).result[0].design,'plain');
});

test('dated coffee stationery survives delivery; invalid calendar dates are rejected',()=>{
 const q=session();q('prepare',{...letter,style:'handletter',design:'together',paperDate:'2026-12-10'});q('print',{id:letter.id});
 const job=q('claim',{claim:'C'});assert.equal(job.paperDate,'2026-12-10');assert.equal(job.design,'together');assert.equal(job.style,'handletter');
 q('begin',{id:letter.id,claim:'C'});q('finish',{id:letter.id,claim:'C',result:'sent'});assert.equal(q('list')[0].paperDate,'2026-12-10');
 assert.throws(()=>q('prepare',{...letter,style:'handletter',design:'together',paperDate:'2026-12-11'}),/another/);
 for(const paperDate of ['2026-02-30','2026-13-10','invalid',null,10])assert.throws(()=>q('prepare',{...letter,id:'bad',paperDate}),/paper date/);
 assert.equal(transition({jobs:[{...letter,state:'sent'}]},'list',{},1000).result[0].paperDate,'');
});

test('empty signature survives delivery and archive without a default heart',()=>{
 const q=session();q('prepare',{...letter,signature:''});q('print',{id:letter.id});assert.equal(q('claim',{claim:'S'}).signature,'');
 q('begin',{id:letter.id,claim:'S'});q('finish',{id:letter.id,claim:'S',result:'sent'});assert.equal(q('list')[0].signature,'');
 assert.throws(()=>q('prepare',{...letter,signature:'10'}),/another/);
 for(const signature of [null,undefined,10,'a'.repeat(61)])assert.throws(()=>q('prepare',{...letter,id:'invalid-signature',signature}),/signature/);
});
