/* StarRadio web player + Studio shell. Catalog and version stay network-first and are never treated as a stale app shell. */
const BASE=new URL(self.registration.scope);
const PREFIX='ayer-star-radio-static-'+encodeURIComponent(BASE.pathname)+'-';
const CACHE=PREFIX+'v2-0737ebcac23f';
const SHELL=['./index.html','./player.css?v=web3','./player.js?v=web4','./music.html','./cloud.html','./public.html','./manifest.webmanifest','./favicon.ico','./favicon-16x16.png','./favicon-32x32.png','./apple-touch-icon.png','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./studio/index.html','./studio/studio-app.css','./studio/studio-app.js','./studio/library.html','./studio/publish.html'];
const absolute=p=>new URL(p,BASE).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(absolute))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>(k.startsWith(PREFIX)&&k!==CACHE)||['ayer-star-radio-v0999-art-nav-20261127','ayer-star-radio-static-v2','ayer-star-radio-static-v2-beta2'].includes(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
function offline(){return new Response('当前离线，且该资源尚未缓存。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
async function networkFirst(event,key){
 const cache=await caches.open(CACHE);
 try{const response=await fetch(event.request,{cache:'no-store'});if(response.ok&&response.status===200){await cache.put(key,response.clone()).catch(()=>{})}return response}catch{return await cache.match(key)||offline()}
}
async function catalogNetwork(event,rel){
 const cache=await caches.open(CACHE);
 const key=absolute(rel);
 try{
  const response=await fetch(event.request,{cache:'no-store'});
  if(response.ok&&response.status===200){await cache.put(key,response.clone()).catch(()=>{})}
  return response;
 }catch{
  return await cache.match(key)||offline();
 }
}
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname)||req.headers.has('range'))return;
 const rel=url.pathname.slice(BASE.pathname.length);
 if(/^(music|covers)\//.test(rel)||/\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(rel))return;
 if(rel==='data/tracks.json'||rel==='version.json'){event.respondWith(catalogNetwork(event,rel));return}
 if(req.mode==='navigate'){
  if(!['','index.html','music.html','cloud.html','public.html','studio/','studio/index.html','studio/library.html','studio/publish.html'].includes(rel))return;
  const key=absolute(rel==='studio/'?'studio/index.html':(rel||'index.html'));
  event.respondWith(networkFirst(event,key));return;
 }
 if(/\.(js|css|svg|webmanifest|png|webp|ico)$/i.test(rel))event.respondWith(networkFirst(event,req));
});
