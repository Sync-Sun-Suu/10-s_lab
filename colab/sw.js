const CACHE='pocket-lab-colab-v2';
const files=['./','./colab.png?v=2','./apple-touch-icon.png?v=2','./manifest.webmanifest?v=2','./preview.jpg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(files.map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([caches.delete('pocket-lab-colab-v1'),self.clients.claim()])));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return;
 const url=new URL(r.url);
 const key=r.mode==='navigate'&&['','index.html'].includes(url.pathname.slice(new URL(self.registration.scope).pathname.length))?self.registration.scope:r.url;
 if(!files.some(file=>new URL(file,self.registration.scope).href===key))return;
 e.respondWith((async()=>{
 const cache=await caches.open(CACHE);
 try{
   const result=await fetch(r);
   if(result.ok)await cache.put(key,result.clone());
   return result;
 }catch(err){return await cache.match(key)||Response.error()}
 })());
});
