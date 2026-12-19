// Run after python cloud/build.py. All data, API calls and storage are synthetic.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {test}=require('node:test'),assert=require('node:assert/strict');
const page=fs.readFileSync(path.resolve(__dirname,'../dist/index.html'),'utf8');
function between(a,b){
 const start=page.indexOf(a),end=page.indexOf(b,start);
 assert(start>=0&&end>start,a);return page.slice(start,end);
}
const source=between('const cloudEnabled=', 'const builtinPiano=')+
 between('function changed(){','function albumDecoration')+
 between('async function closeStudio(', 'function makeFile(')+
 between("$('pics').onchange=", "window.addEventListener('beforeunload'")+
 between('function studioTransferText','function decodeStudioTransfer');
function fixture(){
 let state={gift:false,note:'initial',updatedAt:0,photos:[]},version=1,fail=false,hold;
 const db=new Map(),nodes=()=>({classList:{toggle(){}},focus(){}});
 function tab(){
  const dom={},ctx=vm.createContext({
   document:{querySelector:()=>true,body:{style:{}}},location:{hash:'',pathname:'/studio'},
   crypto,structuredClone,Blob,AbortController,URLSearchParams,setTimeout,clearTimeout,
   $:id=>dom[id]??=nodes(),saveStatus:s=>ctx.status=s,tell:s=>ctx.toast=s,
   normalize:s=>s,showCard(){},listPhotos(){},gallery(){},commitLink:()=>true,
   compress:async f=>f.name,changeBusy:v=>ctx.working=v,randomTint:()=>0,
   openDatabase:async()=>({transaction(){
    const tx={objectStore:()=>({
     getAllKeys(){const req={result:[...db.keys()]};queueMicrotask(()=>req.onsuccess());return req},
     delete(k){db.delete(k);queueMicrotask(()=>tx.oncomplete())}
    })};return tx;
   }}),
   getDraft:async k=>structuredClone(db.get(k)),
   putDraft:async o=>{if(ctx.noSpace)throw Error('quota');db.set(o.draftId,structuredClone(o))},
   downloadData:blob=>ctx.download=blob,
   fetch:async(p,opt)=>{
    if(p==='/api/session')return Response.json({});
    assert.equal(p,'/api/state');
    if(opt.method==='PUT'){
     if(fail)throw Error('offline');
     if(hold)await hold;
     if(opt.headers['If-Match']!==String(version))return Response.json({error:'stale'},{status:409});
     state=JSON.parse(opt.body).state;version++;
    }
    return Response.json({state,version:String(version)});
   },
   d:{},ready:true,revision:0,savedRevision:0,dirty:false,working:false,
   saveTimer:0,saving:Promise.resolve(),preview:false,database:null
  });
  vm.runInContext(source,ctx);
  return {ctx,dom,run:s=>vm.runInContext(s,ctx),edit(note){
   ctx.d.note=note;ctx.changed();return ctx.flushSave();
  }};
 }
 return {tab,db,get state(){return state},fail(v){fail=v},hold(v){hold=v}};
}
test('stale and legacy journals cannot hide online state or be cleared by another tab',async()=>{
 const f=fixture(),a=f.tab(),b=f.tab();
 await a.ctx.cloudBoot();await b.ctx.cloudBoot();
 assert(await a.edit('A'));assert.equal(await b.edit('B'),false);
 assert.equal(await b.ctx.closeStudio(),false);assert(!b.dom.studio?.hidden);
 assert(await a.edit('A2'));assert.equal(f.db.size,1);
 f.db.set('sarv-cloud-pending-v1',{state:{note:'legacy'},base:'1'});
 const c=f.tab();await c.ctx.cloudBoot();
 assert.equal(c.ctx.d.note,'A2');assert.equal((await c.ctx.cloudFindCopies()).length,2);
 for(const [key,value] of f.db){
  await c.ctx.cloudDownloadCopy(key);
  assert.equal(JSON.parse(await c.ctx.download.text()).state.note,value.state.note);
 }
 assert.equal(f.state.note,'A2');assert.equal(f.db.size,2);
});
test('offline photo stays downloadable, Done fails, retry saves and clears only this journal',async()=>{
 const f=fixture(),a=f.tab();await a.ctx.cloudBoot();f.fail(true);
 await a.dom.pics.onchange({target:{files:[{name:'photo'}]}});
 assert.match(a.ctx.status,/Not saved online/);assert.doesNotMatch(a.ctx.toast,/Added|Saved 1/);
 assert.equal(await a.ctx.closeStudio(),false);assert.equal(f.state.photos.length,0);
 a.ctx.cloudDownloadCurrent();assert.equal(JSON.parse(await a.ctx.download.text()).state.photos[0].src,'photo');
 assert.equal(f.db.size,1);f.fail(false);assert(await a.ctx.closeStudio());
 assert.equal(f.state.photos.length,1);assert.equal(f.db.size,0);assert(a.dom.studio.hidden);
});
test('newer edits are journaled even during a blocked upload',async()=>{
 const f=fixture(),a=f.tab();await a.ctx.cloudBoot();
 let release;f.hold(new Promise(r=>release=r));
 const old=a.edit('A');await new Promise(r=>setImmediate(r));
 const next=a.edit('B');await a.run('cloudLocal');
 assert.equal([...f.db.values()][0].state.note,'B');release();
 assert.equal(await old,false);assert(await next);assert.equal(f.state.note,'B');assert.equal(f.db.size,0);
});
test('quota plus network failure never reports success',async()=>{
 const f=fixture(),a=f.tab();await a.ctx.cloudBoot();a.ctx.noSpace=true;f.fail(true);
 assert.equal(await a.edit('still here'),false);assert.match(a.ctx.status,/Device backup failed/);
 assert.equal(a.ctx.d.note,'still here');assert(a.ctx.dirty);f.fail(false);
 assert(await a.ctx.flushSave());assert.equal(f.state.note,'still here');
});
